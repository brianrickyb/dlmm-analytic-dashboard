import { useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { Link } from 'react-router-dom';
import { fetchPositions, fetchPositionCostBasis } from '../lib/api/positions';
import { usePositionsRefresh } from '../lib/positionsRefresh';
import { computePositionPnl } from '../lib/positionPnl';
import { formatPercent, formatPrice, formatTokenAmount } from '../lib/format';
import { useAsync } from '../lib/useAsync';
import { useWalletModal } from '../lib/wallet/WalletModalContext';
import { WALLET_CLUSTER, clusterLabel } from '../lib/solana/cluster';
import type { Position, PositionCostBasis } from '../types/liquidity';
import { PageHeader } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button, buttonClasses } from '../components/ui/Button';
import { StatRow, StatTile } from '../components/ui/Stat';
import { Skeleton } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/StateViews';
import { Address } from '../components/web3/Address';
import { cn } from '../components/ui/cn';

type PnlState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'error'; message: string }
  | { status: 'ready'; costBasis: PositionCostBasis };

const NETWORK = clusterLabel(WALLET_CLUSTER);

function inRange(p: Position) {
  return p.activeBinId >= p.lowerBinId && p.activeBinId <= p.upperBinId;
}

const WalletIcon = (
  <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 7V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2v-2" />
    <path d="M21 11h-5a2 2 0 000 4h5v-4z" />
  </svg>
);

export function MyPositionsPage() {
  const { connected, publicKey } = useWallet();
  const { version } = usePositionsRefresh();
  const walletModal = useWalletModal();
  const owner = publicKey?.toBase58();

  const positions = useAsync(() => (owner ? fetchPositions(owner) : Promise.resolve([] as Position[])), [owner, version], 'Failed to load positions.');

  const header = (
    <PageHeader
      title="My positions"
      description={`Your Meteora DLMM positions on Solana ${NETWORK}, read directly from the chain. Values are in each pool's quote token.`}
      actions={connected && owner ? <Address address={owner} label="Wallet" /> : null}
    />
  );

  if (!connected || !owner) {
    return (
      <div className="page-enter space-y-6">
        {header}
        <EmptyState
          icon={WalletIcon}
          title="Connect a wallet to see your positions"
          description="Meridian only reads your public address — nothing is signed until you add liquidity."
          action={
            <Button variant="primary" onClick={walletModal.open}>
              Connect wallet
            </Button>
          }
        />
      </div>
    );
  }

  const list = positions.data ?? [];
  const inRangeCount = list.filter(inRange).length;

  return (
    <div className="page-enter space-y-6">
      {header}

      {positions.status === 'loading' ? (
        <div className="space-y-3" role="status" aria-label="Loading positions">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-44 w-full rounded-lg" />
          ))}
        </div>
      ) : positions.status === 'error' ? (
        <ErrorState title="Couldn't load your positions" message={positions.error} onRetry={positions.retry} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={WalletIcon}
          title="No positions yet"
          description={`This wallet has no DLMM positions on ${NETWORK}. Open a pool and add liquidity to create one.`}
          action={
            <Link to="/" className={buttonClasses({ variant: 'primary' })}>
              Browse pools
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile variant="hero" label="Open positions" value={String(list.length)} />
            <StatTile label="In range" value={`${inRangeCount} / ${list.length}`} accent={inRangeCount === list.length ? 'var(--green)' : 'var(--amber)'} hint="earning fees now" />
            <StatTile
              className="col-span-2 sm:col-span-1"
              label="Out of range"
              value={String(list.length - inRangeCount)}
              accent={list.length - inRangeCount > 0 ? 'var(--red)' : undefined}
              hint="consider rebalancing"
            />
          </div>
          <ul className="space-y-3">
            {list.map((position) => (
              <PositionCard key={position.positionAddress} position={position} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** Visual bin range: the shaded band is the position, the marker is the active (trading) bin. */
function BinRangeBar({ position }: { position: Position }) {
  const { lowerBinId, upperBinId, activeBinId } = position;
  const width = Math.max(1, upperBinId - lowerBinId);
  // Pad the track so an out-of-range active bin still lands on-screen.
  const pad = Math.max(width * 0.5, Math.abs(activeBinId - (activeBinId < lowerBinId ? lowerBinId : upperBinId)) * 1.2, 2);
  const min = Math.min(lowerBinId, activeBinId) - pad;
  const max = Math.max(upperBinId, activeBinId) + pad;
  const pct = (v: number) => ((v - min) / (max - min)) * 100;
  const ok = inRange(position);

  return (
    <div>
      <div className="relative h-8" role="img" aria-label={`Range bins ${lowerBinId} to ${upperBinId}; active bin ${activeBinId} is ${ok ? 'inside' : 'outside'} the range`}>
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line" />
        <div
          className={cn('absolute top-1/2 h-2.5 -translate-y-1/2 rounded-sm', ok ? 'bg-accent/35 ring-1 ring-accent/60' : 'bg-muted/25 ring-1 ring-muted/40')}
          style={{ left: `${pct(lowerBinId)}%`, width: `${pct(upperBinId) - pct(lowerBinId)}%` }}
        />
        <div className="absolute top-0 bottom-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${pct(activeBinId)}%` }}>
          <span className={cn('h-full w-0.5 rounded-full', ok ? 'bg-accent' : 'bg-danger')} />
        </div>
      </div>
      <div className="tabular mt-1 flex justify-between text-2xs text-muted">
        <span>
          {formatPrice(position.lowerPrice)} <span className="opacity-70">· bin {lowerBinId}</span>
        </span>
        <span className={ok ? 'text-accent' : 'text-danger'}>now {formatPrice(position.currentPrice)}</span>
        <span>
          {formatPrice(position.upperPrice)} <span className="opacity-70">· bin {upperBinId}</span>
        </span>
      </div>
    </div>
  );
}

function PositionCard({ position }: { position: Position }) {
  const [pnl, setPnl] = useState<PnlState>({ status: 'idle' });
  const ok = inRange(position);

  function handleShowPnl() {
    setPnl({ status: 'loading' });
    fetchPositionCostBasis(position.positionAddress, position.poolAddress)
      .then((res) => {
        if (res.available && res.costBasis) {
          setPnl({ status: 'ready', costBasis: res.costBasis });
        } else {
          setPnl({ status: 'unavailable' });
        }
      })
      .catch((err: unknown) => {
        setPnl({ status: 'error', message: err instanceof Error ? err.message : 'Failed to load P&L.' });
      });
  }

  const computedPnl = pnl.status === 'ready' ? computePositionPnl(position, pnl.costBasis) : null;

  return (
    <li>
      <Card padding="lg" className={cn(!ok && 'border-danger/30')}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-fg">DLMM position</h2>
              <Badge variant={ok ? 'good' : 'critical'} dot>
                {ok ? 'In range' : 'Out of range'}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <Address address={position.poolAddress} label="Pool" />
              <Address address={position.positionAddress} label="Position" />
            </div>
          </div>
          {!ok ? (
            <p className="max-w-xs text-xs text-muted">
              Price has left your range — this position isn&apos;t earning fees until it returns or you rebalance.
            </p>
          ) : null}
        </div>

        <div className="mt-5">
          <BinRangeBar position={position} />
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatRow label="Liquidity value" value={`${formatTokenAmount(position.liquidity.valueInQuote)} quote`} accent="var(--green)" />
          <StatRow label="Unclaimed fees" value={`${formatTokenAmount(position.fees.valueInQuote)} quote`} accent="var(--green)" />
          <StatRow label="Token X" value={formatTokenAmount(position.liquidity.xAmount)} />
          <StatRow label="Token Y" value={formatTokenAmount(position.liquidity.yAmount)} />
        </div>

        <div className="mt-5 border-t border-line pt-4">
          {pnl.status === 'idle' || pnl.status === 'loading' ? (
            <Button size="sm" variant="outline" loading={pnl.status === 'loading'} onClick={handleShowPnl}>
              {pnl.status === 'loading' ? 'Resolving entry price…' : 'Show P&L'}
            </Button>
          ) : pnl.status === 'unavailable' ? (
            <p className="text-xs text-muted">P&amp;L unavailable — the entry price for this position couldn&apos;t be resolved from its deposit transaction.</p>
          ) : pnl.status === 'error' ? (
            <ErrorState title="Couldn't load P&L" message={pnl.message} onRetry={handleShowPnl} />
          ) : computedPnl ? (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <StatRow label="Entry price" value={formatPrice(pnl.costBasis.entryPrice)} />
                <StatRow label="Entry date" value={pnl.costBasis.entryDate} />
                <StatRow label="Impermanent loss" value={formatPercent(computedPnl.impermanentLossPct)} accent="var(--red)" />
                <StatRow
                  label="Net yield"
                  value={`${formatTokenAmount(computedPnl.netYieldQuote)} (${formatPercent(computedPnl.netYieldPct, { signed: true })})`}
                  accent={computedPnl.netYieldQuote >= 0 ? 'var(--green)' : 'var(--red)'}
                />
              </div>
              <p className="mt-3 text-xs text-muted">
                Based on this position&apos;s initial deposit only — if liquidity was added again later, actual cost basis may differ.
              </p>
            </>
          ) : null}
        </div>
      </Card>
    </li>
  );
}
