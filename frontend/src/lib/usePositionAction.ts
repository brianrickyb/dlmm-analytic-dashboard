import { useEffect, useRef, useState } from 'react';
import { Transaction } from '@solana/web3.js';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { buildClaimFeesTx, buildWithdrawTx, type PositionActionParams } from './api/liquidity';
import { usePositionsRefresh } from './positionsRefresh';
import { useToast } from './toast/ToastContext';
import { base64ToUint8Array, signatureToBase58 } from './solana/encoding';
import { explorerUrl } from './solana/explorer';
import { WALLET_CLUSTER } from './solana/cluster';
import { DEVNET_GENESIS_HASH } from './solana/devnet';
import { classifyWalletError } from './wallet/walletErrors';

export type PositionAction = 'claim' | 'withdraw';

/** Ordered transactions can partially succeed. Never retry them automatically. */
export function usePositionAction(allowed: boolean, owner: string | undefined) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const toast = useToast();
  const { bump } = usePositionsRefresh();
  const [progress, setProgress] = useState('');
  const [message, setMessage] = useState('');
  const [signatures, setSignatures] = useState<string[]>([]);
  const [settled, setSettled] = useState(false);
  const running = useRef(false);
  const mounted = useRef(true);
  const current = useRef({ allowed, owner, wallet, connection });
  current.current = { allowed, owner, wallet, connection };
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  function reset() { if (!running.current) { setMessage(''); setSignatures([]); setSettled(false); } }

  async function run(action: PositionAction, params: PositionActionParams, withdrawal: { bps: number; claimAndClose: boolean }) {
    if (running.current) return;
    running.current = true;
    setMessage(''); setSignatures([]); setProgress('Preparing transaction…');
    const toastId = toast.show({ kind: 'pending', title: 'Preparing transaction', description: 'Checking devnet and building your position action.' });
    let confirmed = 0;
    let total = 0;
    let attempted = false;
    let uncertain = false;
    let signing = false;
    const sent: string[] = [];
    const assertCurrent = () => {
      const now = current.current;
      if (!mounted.current || !now.allowed || WALLET_CLUSTER !== 'devnet' || !now.wallet.connected ||
          now.owner !== params.userPublicKey || now.wallet.publicKey?.toBase58() !== params.userPublicKey || now.connection !== connection) {
        throw new Error('Wallet or portfolio changed. Reopen the action from your current wallet positions.');
      }
    };
    const step = (title: string, index: number) => {
      setProgress(`${title} (${index + 1}/${total})`);
      toast.update(toastId, { kind: 'pending', title, description: `Transaction ${index + 1} of ${total} on Solana devnet.` });
    };
    try {
      assertCurrent();
      if (await connection.getGenesisHash() !== DEVNET_GENESIS_HASH) throw new Error('This action requires a Solana devnet RPC.');
      assertCurrent();
      const built = action === 'claim' ? await buildClaimFeesTx(params) : await buildWithdrawTx({ ...params, ...withdrawal });
      assertCurrent();
      if (!Array.isArray(built.transactions) || built.transactions.length === 0) throw new Error('No transactions were returned. Refresh your position.');
      total = built.transactions.length;
      for (let index = 0; index < total; index++) {
        assertCurrent();
        const transaction = Transaction.from(base64ToUint8Array(built.transactions[index]));
        if (transaction.feePayer?.toBase58() !== params.userPublicKey) throw new Error('Transaction fee payer does not match your wallet.');
        // Each signature may take a while. Renew the unsigned transaction's hash
        // before signing, then confirm against that exact hash and expiry.
        const latest = await connection.getLatestBlockhash('confirmed');
        assertCurrent();
        transaction.recentBlockhash = latest.blockhash;
        const sign = current.current.wallet.signTransaction;
        if (!sign) throw new Error('This wallet does not support signing transactions.');
        step('Approve in your wallet', index);
        signing = true;
        const signed = await sign(transaction);
        signing = false;
        assertCurrent();
        const bytes = signed.serialize();
        step('Sending transaction', index);
        const localSignature = signed.signature ? signatureToBase58(signed.signature) : undefined;
        if (localSignature) { sent.push(localSignature); setSignatures([...sent]); }
        attempted = true; uncertain = true;
        const signature = await connection.sendRawTransaction(bytes, { skipPreflight: false, maxRetries: 3 });
        if (localSignature) sent[sent.length - 1] = signature;
        else sent.push(signature);
        setSignatures([...sent]);
        step('Confirming transaction', index);
        const confirmation = await connection.confirmTransaction({ signature, ...latest }, 'confirmed');
        uncertain = false;
        if (confirmation.value.err) throw new Error('Transaction failed on-chain.');
        confirmed++;
      }
      const title = action === 'claim' ? 'Fees claimed' : 'Liquidity withdrawn';
      setMessage(`${confirmed} of ${total} transactions confirmed on devnet.`);
      setSettled(true);
      toast.update(toastId, { kind: 'success', title, description: `${confirmed} of ${total} transactions confirmed on devnet.`, action: { label: 'View on Solscan', href: explorerUrl('tx', sent[sent.length - 1]) } });
    } catch (error) {
      const rejected = signing && classifyWalletError(error) === 'rejected';
      const title = uncertain ? 'Transaction status unknown' : rejected ? confirmed ? 'Remaining transactions cancelled' : 'Transaction cancelled' : 'Transaction failed';
      const detail = uncertain ? 'A transaction may have landed. Check Solscan and refresh positions before starting another action.'
        : rejected ? confirmed ? 'The remaining transactions were declined. Review your refreshed position before continuing.' : 'Nothing was sent — you declined in your wallet.'
        : error instanceof Error ? error.message : 'The position action failed.';
      const description = `${confirmed > 0 ? `${confirmed} of ${total} transactions confirmed. ` : ''}${detail}`;
      setMessage(description);
      // Repeating a percentage withdrawal after any broadcast could withdraw
      // twice. Force the owner to close and inspect the refreshed position.
      setSettled(attempted);
      toast.update(toastId, { kind: rejected ? 'info' : 'error', title, description,
        ...(sent.length ? { action: { label: 'View on Solscan', href: explorerUrl('tx', sent[sent.length - 1]) } } : {}),
      });
    } finally {
      running.current = false; setProgress('');
      if (attempted) bump();
    }
  }
  return { run, reset, progress, message, signatures, settled, busy: progress !== '' };
}
