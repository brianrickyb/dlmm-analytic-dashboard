import { useMemo, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import type { PositionView } from '../../lib/copilot';
import { useDemo } from '../../lib/demo';
import { useAsync } from '../../lib/useAsync';
import { fetchRebalancePlan } from '../../lib/api/liquidity';
import { fetchPoolPrices } from '../../lib/api/pools';
import { dailyVolatility, type Preset } from '../../lib/rangePlanner';
import { binPrice, depositAmount, MAX_BINS_PER_SIDE, rebalanceTarget, toUiAmount, type RebalancePlan } from '../../lib/rebalance';
import { useRebalance } from '../../lib/useRebalance';
import { formatPrice, formatTokenAmount } from '../../lib/format';
import { explorerUrl } from '../../lib/solana/explorer';
import { Button, type ButtonVariant } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { SegmentedControl } from '../ui/SegmentedControl';
import { ErrorState } from '../ui/StateViews';
import { Skeleton } from '../ui/Skeleton';
import { DevnetGuard } from '../web3/Network';
import { ComingSoonButton } from './ComingSoon';
import { PriceRangeBar } from './PriceRangeBar';

const PRESETS: { value: Preset; label: string }[] = [
  { value: 'narrow', label: 'Narrow' },
  { value: 'recommended', label: 'Recommended' },
  { value: 'wide', label: 'Wide' },
];

export function RebalanceButton({ view, owner, isDemo, variant = 'outline' }: { view: PositionView; owner?: string; isDemo: boolean; variant?: ButtonVariant }) {
  const demo = useDemo();
  const wallet = useWallet();
  const [open, setOpen] = useState(false);
  const allowed = !isDemo && !demo.enabled && Boolean(owner && wallet.connected && wallet.publicKey?.toBase58() === owner);
  const flow = useRebalance(allowed, owner);

  if (isDemo || demo.enabled) {
    return <ComingSoonButton variant={variant} reason="Demo positions are sample data. Connect a wallet with a devnet position to rebalance.">Rebalance</ComingSoonButton>;
  }

  const close = () => { if (!flow.busy) { setOpen(false); flow.finish(); } };
  return <>
    <Button variant={variant} disabled={!allowed || flow.busy} onClick={() => { flow.reset(); setOpen(true); }}>Rebalance</Button>
    <Modal open={open} onClose={close} title="Rebalance" description={view.label}>
      <DevnetGuard title="Devnet only">
        {open && owner ? <RebalanceBody view={view} owner={owner} allowed={allowed} flow={flow} onDone={close} /> : null}
      </DevnetGuard>
    </Modal>
  </>;
}

function RebalanceBody({ view, owner, allowed, flow, onDone }: { view: PositionView; owner: string; allowed: boolean; flow: ReturnType<typeof useRebalance>; onDone: () => void }) {
  const { position } = view;
  const params = { poolAddress: position.poolAddress, positionAddress: position.positionAddress, userPublicKey: owner };
  // Fetched once per dialog: after the withdrawal the old position is gone, and a deposit retry
  // must use the amounts quoted before it.
  const plan = useAsync((signal) => fetchRebalancePlan(params, signal), [position.positionAddress, owner], { fallbackError: 'Could not prepare the rebalance.' });
  // Devnet pools have no price history; a 404 here just means fixed-width presets.
  const prices = useAsync((signal) => fetchPoolPrices(position.poolAddress, 90, signal), [position.poolAddress]);
  const vol = prices.status === 'ready' && prices.data ? dailyVolatility(prices.data.map((p) => ({ date: p.date, close: p.close }))) : null;
  const [preset, setPreset] = useState<Preset>('recommended');

  if (plan.status === 'loading' || prices.status === 'loading') {
    return <div className="space-y-3 p-3" aria-busy="true"><Skeleton className="h-8 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-10 w-full" /></div>;
  }
  if (plan.status === 'error' || !plan.data) {
    return <div className="p-3"><ErrorState message={plan.error ?? 'Could not prepare the rebalance.'} onRetry={plan.retry} /></div>;
  }
  return <PlanView view={view} plan={plan.data} vol={vol} preset={preset} setPreset={setPreset} allowed={allowed} flow={flow} params={params} onDone={onDone} />;
}

function PlanView({ view, plan, vol, preset, setPreset, allowed, flow, params, onDone }: {
  view: PositionView; plan: RebalancePlan; vol: number | null; preset: Preset; setPreset: (p: Preset) => void;
  allowed: boolean; flow: ReturnType<typeof useRebalance>; params: { poolAddress: string; positionAddress: string; userPublicKey: string }; onDone: () => void;
}) {
  const { position } = view;
  const target = useMemo(() => rebalanceTarget(plan, preset, vol), [plan, preset, vol]);
  const locked = flow.busy || flow.outcome === 'withdrawn' || flow.outcome === 'review' || flow.outcome === 'done';
  const x = toUiAmount(depositAmount(plan.amountX), plan.decimalsX);
  const y = toUiAmount(depositAmount(plan.amountY), plan.decimalsY);
  const lo = binPrice(target.minBinId, plan);
  const hi = binPrice(target.maxBinId, plan);
  const now = binPrice(target.activeBinId, plan);
  const bins = target.maxBinId - target.minBinId + 1;

  return (
    <div className="space-y-4 p-3">
      <fieldset disabled={locked} className="space-y-3">
        <legend className="mb-2 text-sm text-fg">New range width</legend>
        <SegmentedControl label="Range preset" value={preset} options={PRESETS} onChange={setPreset} />
        <p className="text-xs text-muted">
          {target.source === 'volatility'
            ? `Width from this pool's 30-day volatility, as in the Range Planner.${target.capped ? ` Capped at ${MAX_BINS_PER_SIDE} bins a side — the most one transaction can open.` : ''}`
            : 'This pool has no price history (devnet pools never do), so presets use fixed widths of 3, 6 or 12 bins a side.'}
        </p>
      </fieldset>

      <div className="space-y-4 rounded-lg border border-line bg-card2 p-3">
        <div>
          <p className="mb-5 text-xs text-muted">Current range</p>
          <PriceRangeBar lower={position.lowerPrice} upper={position.upperPrice} current={position.currentPrice} />
        </div>
        <div>
          <p className="mb-5 text-xs text-muted">New range · {bins} bins · <span className="tabular">{formatPrice(lo)} – {formatPrice(hi)}</span></p>
          <PriceRangeBar lower={lo} upper={hi} current={now} />
        </div>
      </div>

      {target.shape !== 'centred' ? (
        <p className="text-xs text-warn">
          {target.shape === 'above'
            ? 'This position holds only token X. Without a swap, DLMM can only place token X at or above the current price, so the new range starts at the current price.'
            : 'This position holds only token Y. Without a swap, DLMM can only place token Y at or below the current price, so the new range ends at the current price.'}
        </p>
      ) : null}

      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-muted">Re-deposit token X</dt><dd aria-label="Token X re-deposit" className="tabular text-fg">{formatTokenAmount(x)}</dd></div>
        <div><dt className="text-muted">Re-deposit token Y</dt><dd aria-label="Token Y re-deposit" className="tabular text-fg">{formatTokenAmount(y)}</dd></div>
      </dl>

      <ol className="list-decimal space-y-1 pl-5 text-xs text-muted">
        <li>Withdraw 100%, claim fees and close the old position.</li>
        <li>Open a new position in the new range with the same tokens — no swap.</li>
      </ol>
      <p className="text-xs text-muted">
        Each transaction needs your approval and a devnet SOL fee. Claimed fees stay in your wallet and aren't re-deposited, and a 0.1% margin is kept for rounding. If step 2 doesn't happen, your tokens stay in your wallet and you can retry it.
      </p>

      {!allowed ? <p role="alert" className="text-sm text-danger">Wallet or portfolio changed. Close this dialog and refresh your positions.</p> : null}
      {flow.message ? <p role="status" className="text-sm text-fg">{flow.message}</p> : null}
      {flow.signatures.length ? (
        <ul className="space-y-1 text-xs text-accent">
          {flow.signatures.map((signature, index) => (
            <li key={`${signature}:${index}`}><a href={explorerUrl('tx', signature)} target="_blank" rel="noopener noreferrer">Transaction {index + 1} on Solscan ↗</a></li>
          ))}
        </ul>
      ) : null}

      {flow.outcome === 'withdrawn' ? (
        <Button block loading={flow.busy} disabled={!allowed} onClick={() => void flow.retryDeposit(params, plan, target)}>{flow.busy ? flow.progress : 'Retry deposit'}</Button>
      ) : flow.outcome === 'review' || flow.outcome === 'done' ? (
        <Button block variant="outline" onClick={onDone}>Close and review positions</Button>
      ) : (
        <Button block loading={flow.busy} disabled={!allowed} onClick={() => void flow.run(params, plan, target)}>{flow.busy ? flow.progress : 'Confirm rebalance'}</Button>
      )}
    </div>
  );
}
