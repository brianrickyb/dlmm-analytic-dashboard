import type { ReactNode } from 'react';
import { DATA_CLUSTER, WALLET_CLUSTER, clusterLabel, type Cluster } from '../../lib/solana/cluster';
import { cn } from '../ui/cn';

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
 * Wraps any transaction-building UI with a clear notice when the wallet is not on mainnet, so
 * "this pool" (mainnet data) and "this transaction" (devnet) can't be confused.
 */
export function DevnetGuard({ children, title = 'Test network' }: { children: ReactNode; title?: string }) {
  if (WALLET_CLUSTER === 'mainnet-beta') return <>{children}</>;
  const name = clusterLabel(WALLET_CLUSTER);
  return (
    <div className="overflow-hidden rounded-lg border border-warn/30">
      <div className="flex items-start gap-2.5 bg-warn-subtle px-4 py-3 text-xs">
        <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="mt-px flex-shrink-0 text-warn" aria-hidden="true">
          <path d="M10.3 3.9 1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0zM12 9v4M12 17h.01" />
        </svg>
        <p className="text-fg">
          <span className="font-semibold">{title}: transactions here run on Solana {name}.</span>{' '}
          <span className="text-muted">
            They use {name} tokens with no real value and a {name} pool address — not the mainnet pool shown above. Switch your wallet to {name} before signing.
          </span>
        </p>
      </div>
      {children}
    </div>
  );
}
