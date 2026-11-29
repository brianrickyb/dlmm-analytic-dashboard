import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { usePortfolio } from '../lib/usePortfolio';
import { buildInbox, portfolioHealth, rangeHealth, type InboxItem, type InboxTone } from '../lib/copilot';
import { useDemo } from '../lib/demo';
import { useWalletModal } from '../lib/wallet/WalletModalContext';
import { useAsync } from '../lib/useAsync';
import { fetchPools } from '../lib/api/pools';
import { fetchNews } from '../lib/api/news';
import { formatPercent, formatPrice, formatUsdCompact } from '../lib/format';
import { BRAND } from '../lib/brand';
import { PageHeader } from '../components/ui/PageHeader';
import { StatTile } from '../components/ui/Stat';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button, buttonClasses } from '../components/ui/Button';
import { Skeleton } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/StateViews';
import { WalletIcon } from '../components/ui/icons';
import { BrandMark } from '../components/BrandMark';
import { ComingSoonButton } from '../components/portfolio/ComingSoon';
import { PositionActionButton } from '../components/portfolio/PositionActionButton';
import { cn } from '../components/ui/cn';
import { Onboarding } from '../components/Onboarding';

const TONE_LABEL: Record<InboxTone, string> = { urgent: 'Urgent', attention: 'Attention', healthy: 'Healthy' };
const TONE_COLOR: Record<InboxTone, string> = { urgent: 'var(--red)', attention: 'var(--amber)', healthy: 'var(--green)' };

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function InboxCard({ item, primary, owner, isDemo }: { item: InboxItem; primary: boolean; owner?: string; isDemo: boolean }) {
  const tone = TONE_COLOR[item.tone];
  return (
    <article
      className="relative grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 overflow-hidden rounded-lg border border-line bg-card px-4 py-3.5 shadow-card sm:grid-cols-[72px_1fr_auto]"
      style={{ boxShadow: `inset 2px 0 0 ${tone}` }}
    >
      <div className="flex flex-col items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: tone }}>
        <span className="h-2 w-2 rounded-full" style={{ background: tone, boxShadow: `0 0 0 4px color-mix(in srgb, ${tone} 14%, transparent)` }} />
        {TONE_LABEL[item.tone]}
      </div>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold leading-snug text-fg">{item.title}</p>
        <p className="mt-1 text-xs text-muted">{item.detail}</p>
      </div>
      <div className="col-span-2 flex justify-end sm:col-span-1">
        {item.action === 'rebalance' ? (
          <ComingSoonButton variant={primary ? 'primary' : 'outline'} reason="One-step rebalance (withdraw, swap, re-deposit) isn't built yet.">
            Rebalance
          </ComingSoonButton>
        ) : item.action === 'claim' ? (
          <PositionActionButton action="claim" view={item.view} owner={owner} isDemo={isDemo} />
        ) : (
          <Link to="/positions" className={buttonClasses({ variant: 'outline' })}>
            View
          </Link>
        )}
      </div>
    </article>
  );
}

function MarketPulse() {
  const pools = useAsync(fetchPools, [], { fallbackError: 'Failed to load pools.', cacheKey: 'pools' });
  const news = useAsync((signal) => fetchNews({}, signal), [], { fallbackError: 'Failed to load news.', cacheKey: 'news:all' });

  const sol = pools.data?.find((p) => p.name === 'SOL-USDC');
  const top = pools.data?.reduce((best, p) => (p.stats.feeApr24h > (best?.stats.feeApr24h ?? -1) ? p : best), pools.data[0]);
  const tvl = pools.data?.reduce((s, p) => s + p.stats.tvlUsd, 0);

  return (
    <Card padding="lg" className="h-fit">
      <CardHeader
        title="Market pulse"
        subtitle="Context for your positions"
        actions={
          <Badge variant="good" dot>
            Live
          </Badge>
        }
      />
      {pools.status === 'loading' ? (
        <div className="space-y-3" role="status" aria-label="Loading market data">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : pools.status === 'error' ? (
        <ErrorState title="Couldn't load market data" message={pools.error} onRetry={pools.retry} />
      ) : (
        <>
          <div className="mt-1">
            <p className="text-xs text-muted">SOL price</p>
            <p className="tabular mt-1 text-2xl font-semibold tracking-tight text-fg">{sol ? `$${formatPrice(sol.stats.currentPrice)}` : '—'}</p>
          </div>
          <dl className="mt-4 grid grid-cols-2 border-y border-line py-3 text-xs">
            <div>
              <dt className="text-muted">Tracked TVL</dt>
              <dd className="tabular mt-1 text-sm font-semibold text-fg">{tvl ? formatUsdCompact(tvl) : '—'}</dd>
            </div>
            <div className="border-l border-line pl-3">
              <dt className="text-muted">Top pool by fee APR</dt>
              <dd className="tabular mt-1 truncate text-sm font-semibold text-fg">
                {top ? (
                  <Link to={`/pools/${top.id}`} className="hover:text-accent">
                    {top.name} · {formatPercent(top.stats.feeApr24h, { digits: 1 })}
                  </Link>
                ) : (
                  '—'
                )}
              </dd>
            </div>
          </dl>
        </>
      )}
      <p className="mt-4 mb-2 text-[11px] font-bold uppercase tracking-[0.1em] text-faint">Market context</p>
      {news.status === 'ready' && (news.data ?? []).length > 0 ? (
        <ul className="space-y-2">
          {(news.data ?? []).slice(0, 3).map((post) => (
            <li key={post.id} className="grid grid-cols-[76px_1fr] items-start gap-2">
              <Badge variant={post.sentiment === 'positive' ? 'good' : post.sentiment === 'negative' ? 'critical' : 'neutral'}>{post.sentiment}</Badge>
              <a href={post.url} target="_blank" rel="noopener noreferrer" className="line-clamp-2 text-xs leading-snug text-fg hover:text-accent">
                {post.title}
              </a>
            </li>
          ))}
        </ul>
      ) : news.status === 'loading' ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <p className="text-xs text-muted">Headlines unavailable right now.</p>
      )}
    </Card>
  );
}

export function CopilotPage() {
  const portfolio = usePortfolio();
  const demo = useDemo();
  const walletModal = useWalletModal();
  const inbox = useMemo(() => buildInbox(portfolio.views), [portfolio.views]);

  if (portfolio.source === 'none') {
    return (
      <div className="page-enter py-10">
        <Onboarding />
        <h1 className="sr-only">{BRAND.name} Copilot</h1>
        <EmptyState
          icon={<BrandMark size={28} className="border-0 bg-transparent" />}
          title="Connect a wallet to get your action inbox"
          description={`${BRAND.name} reads your public positions and turns them into a clear, prioritized list. You always approve transactions yourself.`}
          action={
            <>
              <Button variant="primary" icon={<WalletIcon />} onClick={walletModal.open}>
                Connect wallet
              </Button>
              <Button variant="outline" onClick={demo.enable}>
                Try with demo data
              </Button>
              <Link to="/pools" className={buttonClasses({ variant: 'outline' })}>
                Explore pools
              </Link>
            </>
          }
        />
      </div>
    );
  }

  const views = portfolio.views;
  const inRange = views.filter((v) => rangeHealth(v.position).inRange).length;
  const attention = inbox.filter((i) => i.tone !== 'healthy').length;
  const health = portfolioHealth(views);

  return (
    <div className="page-enter space-y-6">
      <Onboarding />
      <PageHeader
        eyebrow={new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        title={greeting()}
        description={
          views.length === 0
            ? 'No open positions yet.'
            : attention > 0
              ? `Here's what needs your attention across ${views.length} position${views.length === 1 ? '' : 's'}.`
              : `All ${views.length} position${views.length === 1 ? ' is' : 's are'} in good shape.`
        }
      />

      {portfolio.status === 'loading' ? (
        <div className="space-y-3" role="status" aria-label="Loading your positions">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-21 rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      ) : portfolio.status === 'error' ? (
        <ErrorState title="Couldn't load your positions" message={portfolio.error} onRetry={portfolio.retry} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Open positions" value={String(views.length)} />
            <StatTile label="In range" value={`${inRange} / ${views.length}`} hint={views.length - inRange > 0 ? `${views.length - inRange} out of range` : 'all earning fees'} />
            <StatTile label="Needs attention" value={String(attention)} accent={attention > 0 ? 'var(--amber)' : undefined} />
            <StatTile variant="hero" label="Portfolio health" value={health === null ? '—' : `${health}/100`} hint="value-weighted range health" />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
            <section aria-labelledby="inbox-heading">
              <div className="mb-3 flex items-end justify-between gap-2">
                <div>
                  <h2 id="inbox-heading" className="text-lg font-semibold tracking-tight text-fg">
                    Needs attention
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">Ordered by urgency</p>
                </div>
              </div>
              {views.length === 0 ? (
                <EmptyState
                  compact
                  title="Nothing to do yet"
                  description="Open a position from a pool and Binwise will start watching it."
                  action={
                    <Link to="/pools" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
                      Find a pool
                    </Link>
                  }
                />
              ) : (
                <div className="space-y-2">
                  {inbox.map((item, i) => (
                    <InboxCard key={`${portfolio.owner}:${item.id}`} item={item} primary={i === 0 && item.tone === 'urgent'} owner={portfolio.owner} isDemo={portfolio.source === 'demo'} />
                  ))}
                </div>
              )}
            </section>
            <MarketPulse />
          </div>
          <p className={cn('text-xs text-faint')}>
            Range health measures where the price sits inside your range (100 = centred, 50 = at an edge, under 40 = out of range).
          </p>
        </>
      )}
    </div>
  );
}
