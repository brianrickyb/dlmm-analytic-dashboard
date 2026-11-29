import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchPositionCostBasis } from '../lib/api/positions';
import { computePositionPnl } from '../lib/positionPnl';
import { formatPercent, formatPrice, formatTokenAmount } from '../lib/format';
import { usePortfolio } from '../lib/usePortfolio';
import { rangeHealth, type PositionView } from '../lib/copilot';
import { useDemo } from '../lib/demo';
import { useWalletModal } from '../lib/wallet/WalletModalContext';
import { WALLET_CLUSTER, clusterLabel } from '../lib/solana/cluster';
import { BRAND } from '../lib/brand';
import type { PositionCostBasis } from '../types/liquidity';
import { PageHeader } from '../components/ui/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button, buttonClasses } from '../components/ui/Button';
import { StatRow, StatTile } from '../components/ui/Stat';
import { Skeleton } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/StateViews';
import { WalletIcon } from '../components/ui/icons';
import { Address } from '../components/web3/Address';
import { HealthRing, TIER_LABEL } from '../components/portfolio/HealthRing';
import { PriceRangeBar } from '../components/portfolio/PriceRangeBar';
import { ComingSoonButton } from '../components/portfolio/ComingSoon';
import { PositionActionButton } from '../components/portfolio/PositionActionButton';
import { cn } from '../components/ui/cn';

type PnlState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'error'; message: string }
  | { status: 'ready'; costBasis: PositionCostBasis };

const NETWORK = clusterLabel(WALLET_CLUSTER);

export function MyPositionsPage() {
  const portfolio = usePortfolio();
  const demo = useDemo();
  const walletModal = useWalletModal();

  const header = (
    <PageHeader
      eyebrow="Portfolio"
      title="Your positions"
      description="Range health combines where the price sits in your range with how close it is to an edge."
      actions={portfolio.owner ? <Address address={portfolio.owner} label="Wallet" /> : null}
    />
  );

  if (portfolio.source === 'none') {
    return (
      <div className="page-enter space-y-6">
        {header}
        <EmptyState
          icon={<WalletIcon size={20} />}
          title="Connect a wallet to see your positions"
          description={`${BRAND.name} only reads your public address — transactions require your approval in your wallet.`}
          action={
            <>
              <Button variant="primary" onClick={walletModal.open}>
                Connect wallet
              </Button>
              <Button variant="outline" onClick={demo.enable}>
                Try with demo data
              </Button>
            </>
          }
        />
      </div>
    );
  }

  const views = portfolio.views;
  const inRange = views.filter((v) => rangeHealth(v.position).inRange).length;
  const allSameQuote = views.length > 0 && views.every((v) => v.quoteSymbol && v.quoteSymbol === views[0].quoteSymbol);
  const unclaimed = views.reduce((s, v) => s + v.position.unclaimedFees.valueInQuote, 0);

  return (
    <div className="page-enter space-y-6">
      {header}

      {portfolio.status === 'loading' ? (
        <div className="space-y-3" role="status" aria-label="Loading positions">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-52 w-full rounded-lg" />
          ))}
        </div>
      ) : portfolio.status === 'error' ? (
        <ErrorState title="Couldn't load your positions" message={portfolio.error} onRetry={portfolio.retry} />
      ) : views.length === 0 ? (
        <EmptyState
          icon={<WalletIcon size={20} />}
          title="No positions yet"
          description={`This wallet has no DLMM positions on ${NETWORK}. Open a pool and add liquidity to create one.`}
          action={
            <Link to="/pools" className={buttonClasses({ variant: 'primary' })}>
              Browse pools
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Open positions" value={String(views.length)} />
            <StatTile label="In range" value={String(inRange)} accent={inRange === views.length ? 'var(--green)' : undefined} />
            <StatTile label="Out of range" value={String(views.length - inRange)} accent={views.length - inRange > 0 ? 'var(--red)' : undefined} />
            <StatTile
              variant="hero"
              label="Unclaimed fees"
              value={allSameQuote ? `${formatTokenAmount(unclaimed)} ${views[0].quoteSymbol}` : '—'}
              hint={allSameQuote ? undefined : "positions are in different quote tokens — see each card"}
            />
          </div>
          <ul className="space-y-3">
            {views.map((view) => (
              <PositionCard key={`${portfolio.owner}:${view.position.positionAddress}`} view={view} isDemo={portfolio.source === 'demo'} owner={portfolio.owner} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function PositionCard({ view, isDemo, owner }: { view: PositionView; isDemo: boolean; owner?: string }) {
  const { position } = view;
  const [pnl, setPnl] = useState<PnlState>({ status: 'idle' });
  const health = rangeHealth(position);
  const unit = view.quoteSymbol ?? 'quote';

  function handleShowPnl() {
    setPnl({ status: 'loading' });
    fetchPositionCostBasis(position.positionAddress, position.poolAddress)
      .then((res) => setPnl(res.available && res.costBasis ? { status: 'ready', costBasis: res.costBasis } : { status: 'unavailable' }))
      .catch((err: unknown) => setPnl({ status: 'error', message: err instanceof Error ? err.message : 'Failed to load P&L.' }));
  }

  const computedPnl = pnl.status === 'ready' ? computePositionPnl(position, pnl.costBasis) : null;

  return (
    <li>
      <Card padding="lg" className={cn(!health.inRange && 'border-danger/40 shadow-[inset_3px_0_0_var(--red)]')}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-fg">{view.label}</h2>
              <Badge variant={health.inRange ? 'good' : 'critical'} dot>
                {health.inRange ? 'In range' : 'Out of range'}
              </Badge>
              {isDemo ? <Badge variant="info">Sample</Badge> : null}
            </div>
            {isDemo ? (
              <p className="text-xs text-muted">DLMM position · demo data</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Address address={position.poolAddress} label="Pool" />
                <Address address={position.positionAddress} label="Position" />
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs text-muted">Range health</p>
              <p className="text-xs font-semibold text-fg">{TIER_LABEL[health.tier]}</p>
            </div>
            <HealthRing score={health.score} tier={health.tier} />
          </div>
        </div>

        <div className="mt-3">
          <p className="flex justify-between text-xs text-muted">
            <span>Your range</span>
            <span className="tabular text-fg">
              {formatPrice(position.lowerPrice)} – {formatPrice(position.upperPrice)}
            </span>
          </p>
          <PriceRangeBar lower={position.lowerPrice} upper={position.upperPrice} current={position.currentPrice} />
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 border-y border-line py-4 sm:grid-cols-4">
          <StatRow label="Liquidity value" value={`${formatTokenAmount(position.liquidity.valueInQuote)} ${unit}`} />
          <StatRow label="Unclaimed fees" value={`${formatTokenAmount(position.unclaimedFees.valueInQuote)} ${unit}`} accent="var(--green)" />
          <StatRow label="Token X" value={isDemo ? '—' : formatTokenAmount(position.liquidity.xAmount)} />
          <StatRow label="Token Y" value={isDemo ? '—' : formatTokenAmount(position.liquidity.yAmount)} />
        </div>

        {computedPnl && pnl.status === 'ready' ? (
          <div className="mt-4">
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
            <p className="mt-3 text-xs text-muted">Based on this position&apos;s initial deposit only — if liquidity was added again later, actual cost basis may differ.</p>
          </div>
        ) : pnl.status === 'unavailable' ? (
          <p className="mt-4 text-xs text-muted">P&amp;L unavailable — the entry price couldn&apos;t be resolved from the deposit transaction.</p>
        ) : pnl.status === 'error' ? (
          <div className="mt-4">
            <ErrorState title="Couldn't load P&L" message={pnl.message} onRetry={handleShowPnl} />
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <ComingSoonButton variant={health.inRange ? 'outline' : 'primary'} reason="One-step rebalance (withdraw, swap, re-deposit) isn't built yet.">
            Rebalance
          </ComingSoonButton>
          <PositionActionButton action="claim" view={view} owner={owner} isDemo={isDemo} />
          {!isDemo && (pnl.status === 'idle' || pnl.status === 'loading') ? (
            <Button variant="outline" loading={pnl.status === 'loading'} onClick={handleShowPnl}>
              {pnl.status === 'loading' ? 'Resolving entry price…' : 'Show P&L'}
            </Button>
          ) : null}
          <span className="ml-auto flex gap-2">
            <PositionActionButton action="withdraw" view={view} owner={owner} isDemo={isDemo} />
            <ComingSoonButton variant="ghost" reason="Hedging with perpetual futures isn't built yet.">
              Hedge
            </ComingSoonButton>
          </span>
        </div>
      </Card>
    </li>
  );
}
