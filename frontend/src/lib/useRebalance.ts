import { useEffect, useRef, useState } from 'react';
import { Transaction } from '@solana/web3.js';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { buildAddLiquidityTx, buildWithdrawTx, type PositionActionParams } from './api/liquidity';
import { usePositionsRefresh } from './positionsRefresh';
import { useToast } from './toast/ToastContext';
import { useSettings } from './settings';
import { base64ToUint8Array, signatureToBase58 } from './solana/encoding';
import { explorerUrl } from './solana/explorer';
import { WALLET_CLUSTER } from './solana/cluster';
import { DEVNET_GENESIS_HASH } from './solana/devnet';
import { classifyWalletError } from './wallet/walletErrors';
import { depositAmount, type RebalancePlan, type RebalanceTarget } from './rebalance';

/**
 * Where a rebalance stopped. Each outcome tells the owner what is true on-chain:
 * - `none`: nothing was broadcast, safe to try again.
 * - `withdrawn`: old position closed, tokens are in the wallet, the deposit didn't land — the
 *   deposit alone can be retried (it can't withdraw twice).
 * - `review`: something may have landed mid-way; no retry is offered.
 * - `done`: both steps confirmed.
 */
export type RebalanceOutcome = 'idle' | 'none' | 'withdrawn' | 'review' | 'done';

interface Latest { blockhash: string; lastValidBlockHeight: number }

class StepError extends Error {
  readonly uncertain: boolean;
  readonly rejected: boolean;
  constructor(message: string, uncertain: boolean, rejected: boolean) {
    super(message);
    this.uncertain = uncertain;
    this.rejected = rejected;
  }
}

export function useRebalance(allowed: boolean, owner: string | undefined) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const toast = useToast();
  const { settings } = useSettings();
  const { bump } = usePositionsRefresh();
  const [progress, setProgress] = useState('');
  const [message, setMessage] = useState('');
  const [signatures, setSignatures] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<RebalanceOutcome>('idle');
  const running = useRef(false);
  // Refreshing removes the closed position's card — and this dialog with it — so wait until the
  // owner closes the dialog, otherwise a deposit retry would be lost.
  const needsRefresh = useRef(false);
  const mounted = useRef(true);
  const current = useRef({ allowed, owner, wallet, connection });
  current.current = { allowed, owner, wallet, connection };
  const bumpRef = useRef(bump);
  bumpRef.current = bump;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; if (needsRefresh.current) bumpRef.current(); };
  }, []);

  function finish() { if (!running.current && needsRefresh.current) { needsRefresh.current = false; bump(); } }

  function reset() { if (!running.current) { setMessage(''); setSignatures([]); setOutcome('idle'); } }

  async function execute(params: PositionActionParams, plan: RebalancePlan, target: RebalanceTarget, depositOnly: boolean) {
    if (running.current) return;
    running.current = true;
    setMessage(''); setProgress('Preparing rebalance…');
    if (!depositOnly) setSignatures([]);
    const toastId = toast.show({ kind: 'pending', title: 'Preparing rebalance', description: 'Checking devnet and building the withdrawal.' });
    const sent: string[] = depositOnly ? [...signatures] : [];
    let withdrawn = depositOnly;
    let broadcast = false;

    const assertCurrent = () => {
      const now = current.current;
      if (!mounted.current || !now.allowed || WALLET_CLUSTER !== 'devnet' || !now.wallet.connected ||
          now.owner !== params.userPublicKey || now.wallet.publicKey?.toBase58() !== params.userPublicKey || now.connection !== connection) {
        throw new StepError('Wallet or portfolio changed. Reopen the action from your current wallet positions.', false, false);
      }
    };
    const status = (text: string, detail: string) => {
      setProgress(text);
      toast.update(toastId, { kind: 'pending', title: text, description: detail });
    };

    /** Sign, send and confirm one transaction. `latest` null means refresh the blockhash first. */
    const sendOne = async (encoded: string, latest: Latest | null, label: string) => {
      assertCurrent();
      const transaction = Transaction.from(base64ToUint8Array(encoded));
      if (transaction.feePayer?.toBase58() !== params.userPublicKey) throw new StepError('Transaction fee payer does not match your wallet.', false, false);
      let hash = latest;
      if (!hash) {
        hash = await connection.getLatestBlockhash('confirmed');
        assertCurrent();
        transaction.recentBlockhash = hash.blockhash;
      }
      const sign = current.current.wallet.signTransaction;
      if (!sign) throw new StepError('This wallet does not support signing transactions.', false, false);
      status('Approve in your wallet', label);
      let signed: Transaction;
      try { signed = await sign(transaction); }
      catch (error) {
        const rejected = classifyWalletError(error) === 'rejected';
        throw new StepError(rejected ? 'You declined in your wallet.' : error instanceof Error ? error.message : 'Signing failed.', false, rejected);
      }
      assertCurrent();
      const local = signed.signature ? signatureToBase58(signed.signature) : undefined;
      if (local) { sent.push(local); setSignatures([...sent]); }
      broadcast = true;
      status('Sending transaction', label);
      let signature: string;
      try {
        signature = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: false, maxRetries: 3 });
        if (local) sent[sent.length - 1] = signature; else sent.push(signature);
        setSignatures([...sent]);
        status('Confirming transaction', label);
        const confirmation = await connection.confirmTransaction({ signature, ...hash }, 'confirmed');
        if (confirmation.value.err) throw new StepError('Transaction failed on-chain.', false, false);
      } catch (error) {
        if (error instanceof StepError) throw error;
        throw new StepError('A transaction may have landed. Check Solscan and refresh positions before starting another action.', true, false);
      }
    };

    try {
      assertCurrent();
      if (await connection.getGenesisHash() !== DEVNET_GENESIS_HASH) throw new StepError('This action requires a Solana devnet RPC.', false, false);

      if (!depositOnly) {
        const built = await buildWithdrawTx({ ...params, bps: 10000, claimAndClose: true });
        if (!Array.isArray(built.transactions) || built.transactions.length === 0) throw new StepError('No withdrawal transactions were returned. Refresh your position.', false, false);
        const total = built.transactions.length;
        for (let index = 0; index < total; index++) {
          await sendOne(built.transactions[index], null, `Step 1 · withdraw and close (${index + 1}/${total})`);
        }
        withdrawn = true;
      }

      assertCurrent();
      status('Preparing new position', 'Building the deposit for your new range.');
      const deposit = await buildAddLiquidityTx({
        poolAddress: params.poolAddress,
        userPublicKey: params.userPublicKey,
        amountX: depositAmount(plan.amountX),
        amountY: depositAmount(plan.amountY),
        minBinId: target.minBinId,
        maxBinId: target.maxBinId,
        slippageBps: settings.slippageBps,
      });
      // The server already signed as the new position account, so the blockhash can't change.
      await sendOne(deposit.transaction, { blockhash: deposit.blockhash, lastValidBlockHeight: deposit.lastValidBlockHeight }, 'Step 2 · open new position (1/1)');

      setOutcome('done');
      setMessage('Rebalanced: the old position is closed and the new range is open on devnet.');
      toast.update(toastId, { kind: 'success', title: 'Position rebalanced', description: 'Old position closed, new range opened on devnet.', action: { label: 'View on Solscan', href: explorerUrl('tx', sent[sent.length - 1]) } });
    } catch (error) {
      const step = error instanceof StepError ? error : new StepError(error instanceof Error ? error.message : 'The rebalance failed.', false, false);
      let next: RebalanceOutcome;
      let title: string;
      let description: string;
      if (step.uncertain) {
        next = 'review'; title = 'Transaction status unknown'; description = step.message;
      } else if (withdrawn) {
        next = 'withdrawn'; title = 'New position not opened';
        description = `Your old position is closed and its tokens are in your wallet. ${step.rejected ? 'You declined the deposit.' : step.message} You can retry the deposit.`;
      } else if (broadcast) {
        next = 'review'; title = 'Withdrawal stopped part-way';
        description = `${step.message} Part of the withdrawal may have completed. Review your refreshed position before continuing.`;
      } else {
        next = 'none'; title = step.rejected ? 'Rebalance cancelled' : 'Rebalance failed';
        description = step.rejected ? 'Nothing was sent — you declined in your wallet.' : step.message;
      }
      setOutcome(next);
      setMessage(description);
      toast.update(toastId, { kind: step.rejected && next === 'none' ? 'info' : 'error', title, description,
        ...(sent.length ? { action: { label: 'View on Solscan', href: explorerUrl('tx', sent[sent.length - 1]) } } : {}),
      });
    } finally {
      running.current = false; setProgress('');
      if (broadcast) needsRefresh.current = true;
    }
  }

  return {
    run: (params: PositionActionParams, plan: RebalancePlan, target: RebalanceTarget) => execute(params, plan, target, false),
    retryDeposit: (params: PositionActionParams, plan: RebalancePlan, target: RebalanceTarget) => execute(params, plan, target, true),
    reset, finish, progress, message, signatures, outcome, busy: progress !== '',
  };
}
