import type { ReactNode } from 'react';
import { DATA_CLUSTER, WALLET_CLUSTER, clusterLabel, type Cluster } from '../../lib/solana/cluster';
import { cn } from '../ui/cn';
import { Callout } from '../ui/StateViews';

function dotClass(cluster: Cluster) {
  return cluster === 'mainnet-beta' ? 'bg-accent' : 'bg-warn';
}

/**
 * Two-line network indicator. The app reads pool data from mainnet but signs transactions on the
 * wallet's cluster (devnet by default) — showing both stops users assuming their mainnet
 * positions or funds are involved.
 */
export function NetworkBadge({ className }: { className?: string }) {
  const rows: { label: string; cluster: Cluster; live?: boolean }[] = [
    { label: 'Data', cluster: DATA_CLUSTER, live: true },
    { label: 'Wallet', cluster: WALLET_CLUSTER },
  ];
  return (
    <div className={cn('rounded-md border border-line bg-bg/60 px-2.5 py-2', className)} aria-label="Network status">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-2 py-0.5 text-2xs">
          <span className="text-muted">{r.label}</span>
          <span className="flex items-center gap-1.5 font-mono font-medium text-fg">
            <span
              className={cn('inline-block h-1.5 w-1.5 rounded-full', dotClass(r.cluster))}
              style={r.live ? { animation: 'pulse-dot 2s infinite' } : undefined}
              aria-hidden="true"
            />
            {clusterLabel(r.cluster)}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Transaction UIs are devnet-only, even when configuration points at another cluster.
 */
export function DevnetGuard({ children, title = 'Test network' }: { children: ReactNode; title?: string }) {
  if (WALLET_CLUSTER !== 'devnet') return <Callout size="sm" title="Transactions are available on devnet only.">Configure a devnet RPC and switch your wallet to devnet before continuing.</Callout>;
  const name = clusterLabel(WALLET_CLUSTER);
  return (
    <div className="overflow-hidden rounded-lg border border-warn/30">
      <Callout size="sm" title={`${title}: transactions here run on Solana ${name}.`}>
        They use {name} tokens with no real value and a {name} pool address. Market data elsewhere in Binwise is from mainnet. Switch your wallet to {name} before signing.
      </Callout>
      {children}
    </div>
  );
}
