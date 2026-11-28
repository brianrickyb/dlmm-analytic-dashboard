import { useState, type FormEvent } from 'react';
import { PublicKey, Transaction } from '@solana/web3.js';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { buildAddLiquidityTx } from '../lib/api/liquidity';
import { usePositionsRefresh } from '../lib/positionsRefresh';
import { useToast } from '../lib/toast/ToastContext';
import { useWalletModal } from '../lib/wallet/WalletModalContext';
import { explorerUrl, shortenAddress } from '../lib/solana/explorer';
import { WALLET_CLUSTER, clusterLabel } from '../lib/solana/cluster';
import { Button } from './ui/Button';
import { Field, Input } from './ui/Input';
import { cn } from './ui/cn';

type FlowState = 'idle' | 'building' | 'awaiting-signature' | 'submitting' | 'confirming' | 'success' | 'error';

const NETWORK = clusterLabel(WALLET_CLUSTER);

// What each in-flight step means to a person, not to the code.
const STEP_COPY: Record<Exclude<FlowState, 'idle' | 'success' | 'error'>, { button: string; toast: string; detail: string }> = {
  building: { button: 'Preparing transaction…', toast: 'Preparing transaction', detail: 'Building the add-liquidity instruction.' },
  'awaiting-signature': { button: 'Approve in your wallet…', toast: 'Waiting for your signature', detail: 'Review and approve the transaction in your wallet.' },
  submitting: { button: 'Sending…', toast: 'Sending transaction', detail: `Broadcasting to Solana ${NETWORK}.` },
  confirming: { button: `Confirming on ${NETWORK}…`, toast: `Confirming on ${NETWORK}`, detail: 'Usually takes a few seconds.' },
};

const STEPS: FlowState[] = ['building', 'awaiting-signature', 'submitting', 'confirming'];

// `Buffer` is a Node.js global, not available in the browser without a
// polyfill. Transaction.from() accepts a Uint8Array just as well, so decode
// the base64 payload without depending on Buffer at all.
function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function isValidPublicKey(value: string): boolean {
  try {
    new PublicKey(value);
    return true;
  } catch {
    return false;
  }
}

// Wallets reject with a variety of messages; recognize a user cancel so it isn't shown as a failure.
function isUserRejection(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /reject|declin|denied|cancel/i.test(msg);
}

interface FormErrors {
  pool?: string;
  amounts?: string;
  bins?: string;
}

function validate(pool: string, amountX: string, amountY: string, minBin: string, maxBin: string): FormErrors {
  const errors: FormErrors = {};
  if (!pool.trim()) errors.pool = 'Enter a pool address.';
  else if (!isValidPublicKey(pool.trim())) errors.pool = 'That is not a valid Solana address.';
  const x = Number(amountX || 0);
  const y = Number(amountY || 0);
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0) errors.amounts = 'Amounts must be whole numbers of base units.';
  else if (x === 0 && y === 0) errors.amounts = 'Deposit at least one of the two tokens.';
  if (minBin === '' || maxBin === '') errors.bins = 'Enter both bin IDs.';
  else if (!Number.isInteger(Number(minBin)) || !Number.isInteger(Number(maxBin))) errors.bins = 'Bin IDs must be integers.';
  else if (Number(minBin) > Number(maxBin)) errors.bins = 'Min bin must be less than or equal to max bin.';
  return errors;
}

export function AddLiquidityForm() {
  const { connection } = useConnection();
  const { publicKey, signTransaction, connected } = useWallet();
  const { bump } = usePositionsRefresh();
  const toast = useToast();
  const walletModal = useWalletModal();

  // This form only ever builds transactions against SOLANA_RPC_URL (devnet).
  // The Pools page shows real Meteora pools, but those are mainnet
  // addresses — never valid targets here. The two are intentionally
  // decoupled: this field is manual/editable rather than pre-filled from
  // whichever pool the user is viewing, since auto-filling a real-looking
  // mainnet address would silently fail instead of the current honest
  // "type in a devnet pool address" affordance.
  const [poolAddressInput, setPoolAddressInput] = useState('');
  const [amountX, setAmountX] = useState('');
  const [amountY, setAmountY] = useState('');
  const [minBinId, setMinBinId] = useState('');
  const [maxBinId, setMaxBinId] = useState('');
  const [state, setState] = useState<FlowState>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const errors = validate(poolAddressInput, amountX, amountY, minBinId, maxBinId);
  const hasErrors = Object.keys(errors).length > 0;
  const showErrors = touched ? errors : {};

  async function runFlow() {
    if (!publicKey || !signTransaction) {
      walletModal.open();
      return;
    }

    setErrorMessage(null);
    setSignature(null);
    const toastId = toast.show({ kind: 'pending', title: STEP_COPY.building.toast, description: STEP_COPY.building.detail });
    const step = (s: keyof typeof STEP_COPY) => {
      setState(s);
      toast.update(toastId, { kind: 'pending', title: STEP_COPY[s].toast, description: STEP_COPY[s].detail });
    };

    try {
      step('building');
      const built = await buildAddLiquidityTx({
        poolAddress: poolAddressInput.trim(),
        amountX,
        amountY,
        minBinId: Number(minBinId),
        maxBinId: Number(maxBinId),
        userPublicKey: publicKey.toBase58(),
      });

      const tx = Transaction.from(base64ToUint8Array(built.transaction));

      step('awaiting-signature');
      const signedTx = await signTransaction(tx);

      step('submitting');
      const rawTx = signedTx.serialize();
      const sig = await connection.sendRawTransaction(rawTx, { skipPreflight: false, maxRetries: 3 });
      setSignature(sig);

      step('confirming');
      const confirmation = await connection.confirmTransaction(
        { signature: sig, blockhash: built.blockhash, lastValidBlockHeight: built.lastValidBlockHeight },
        'confirmed',
      );
      if (confirmation.value.err) {
        throw new Error('Transaction failed on-chain.');
      }

      // No backend call needed to record this — the new position now exists
      // on-chain and MyPositionsPage reads directly from the DLMM program via
      // getAllLbPairPositionsByUser. bump() just triggers its refetch.
      setState('success');
      toast.update(toastId, {
        kind: 'success',
        title: 'Liquidity added',
        description: `Confirmed on ${NETWORK} · ${shortenAddress(sig, 6)}`,
        action: { label: 'View on Solscan', href: explorerUrl('tx', sig) },
      });
      bump();
    } catch (err) {
      if (isUserRejection(err)) {
        setState('idle');
        toast.update(toastId, { kind: 'info', title: 'Transaction cancelled', description: 'Nothing was sent — you declined in your wallet.' });
        return;
      }
      const message = err instanceof Error ? err.message : 'Add liquidity failed.';
      setErrorMessage(message);
      setState('error');
      toast.update(toastId, { kind: 'error', title: 'Add liquidity failed', description: message });
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (hasErrors) return;
    await runFlow();
  }

  const busy = STEPS.includes(state);
  const currentStep = STEPS.indexOf(state);

  return (
    <div className="space-y-4 bg-card p-4 sm:p-5">
      <div>
        <h2 className="text-base font-semibold text-fg">Add liquidity</h2>
        <p className="mt-1 text-xs text-muted">Deposit into a {NETWORK} DLMM pool across a bin range. Amounts are in each token&apos;s smallest unit.</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={`Pool address (${NETWORK})`} error={showErrors.pool} hint="Paste the LB pair address of a pool on this network." className="sm:col-span-2">
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              mono
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. 3ZQ…Lb9x"
              value={poolAddressInput}
              onChange={(e) => setPoolAddressInput(e.target.value)}
            />
          )}
        </Field>
        <Field label="Token X amount" error={showErrors.amounts} hint="Base units — e.g. 1 SOL = 1,000,000,000.">
          {({ id, describedBy, invalid }) => (
            <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} type="number" inputMode="numeric" min="0" step="1" mono placeholder="0" suffix="units" value={amountX} onChange={(e) => setAmountX(e.target.value)} />
          )}
        </Field>
        <Field label="Token Y amount">
          {({ id }) => (
            <Input id={id} type="number" inputMode="numeric" min="0" step="1" mono placeholder="0" suffix="units" value={amountY} onChange={(e) => setAmountY(e.target.value)} aria-invalid={Boolean(showErrors.amounts)} />
          )}
        </Field>
        <Field label="Min bin ID" error={showErrors.bins}>
          {({ id, describedBy, invalid }) => (
            <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} type="number" inputMode="numeric" step="1" mono placeholder="-10" value={minBinId} onChange={(e) => setMinBinId(e.target.value)} />
          )}
        </Field>
        <Field label="Max bin ID" hint="Bins around the active bin set your price range.">
          {({ id, describedBy }) => (
            <Input id={id} aria-describedby={describedBy} aria-invalid={Boolean(showErrors.bins)} type="number" inputMode="numeric" step="1" mono placeholder="10" value={maxBinId} onChange={(e) => setMaxBinId(e.target.value)} />
          )}
        </Field>

        <div className="space-y-3 sm:col-span-2">
          {busy ? (
            <ol className="flex items-center gap-1.5" aria-label="Transaction progress">
              {STEPS.map((s, i) => (
                <li
                  key={s}
                  className={cn('h-1 flex-1 rounded-full transition-colors', i < currentStep ? 'bg-accent' : i === currentStep ? 'skeleton bg-accent/60' : 'bg-line2')}
                  aria-current={i === currentStep ? 'step' : undefined}
                >
                  <span className="sr-only">{STEP_COPY[s as keyof typeof STEP_COPY].toast}</span>
                </li>
              ))}
            </ol>
          ) : null}
          {connected ? (
            <Button type="submit" variant="primary" size="lg" block loading={busy}>
              {busy ? STEP_COPY[state as keyof typeof STEP_COPY].button : state === 'error' ? 'Try again' : 'Add liquidity'}
            </Button>
          ) : (
            <Button variant="primary" size="lg" block onClick={walletModal.open}>
              Connect wallet to continue
            </Button>
          )}
        </div>
      </form>

      {state === 'error' && errorMessage ? (
        <p role="alert" className="rounded-md bg-danger-subtle px-3 py-2 text-xs text-danger">
          {errorMessage}
        </p>
      ) : null}

      {state === 'success' && signature ? (
        <p className="flex flex-wrap items-center gap-2 rounded-md bg-accent-subtle px-3 py-2 text-xs text-accent">
          <span className="font-semibold">Confirmed.</span>
          <a href={explorerUrl('tx', signature)} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
            View transaction on Solscan ↗
          </a>
        </p>
      ) : null}
    </div>
  );
}
