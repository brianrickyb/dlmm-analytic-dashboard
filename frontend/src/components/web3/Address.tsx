import type { Cluster } from '../../lib/solana/cluster';
import { explorerUrl, shortenAddress } from '../../lib/solana/explorer';
import { useCopy } from '../../lib/clipboard';
import { CheckIcon, CopyIcon, ExternalIcon } from '../ui/icons';
import { cn } from '../ui/cn';

/**
 * A Solana address chip: truncated mono text (full value in the title), copy button with
 * feedback, and a Solscan link. Never prints a full 44-char key that would overflow.
 */
export function Address({ address, label, cluster, className }: { address: string; label?: string; cluster?: Cluster; className?: string }) {
  const { copied, copy } = useCopy();
  const noun = label ? `${label.toLowerCase()} address` : 'address';
  return (
    <span className={cn('inline-flex max-w-full items-center gap-0.5 rounded-md border border-line bg-surface py-0.5 pl-2 pr-0.5 text-xs', className)}>
      {label ? <span className="mr-1 text-muted">{label}</span> : null}
      <span className="tabular truncate text-fg" title={address}>
        {shortenAddress(address)}
      </span>
      <button
        type="button"
        onClick={() => void copy(address)}
        aria-label={copied ? `Copied ${noun}` : `Copy ${noun}`}
        title={copied ? 'Copied!' : 'Copy'}
        className={cn('ml-1 flex h-6 w-6 items-center justify-center rounded transition-colors hover:bg-card2', copied ? 'text-accent' : 'text-muted hover:text-fg')}
      >
        {copied ? <CheckIcon size={12} /> : <CopyIcon />}
      </button>
      <a
        href={explorerUrl('address', address, cluster)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`View ${noun} on Solscan`}
        title="View on Solscan"
        className="flex h-6 w-6 items-center justify-center rounded text-muted transition-colors hover:bg-card2 hover:text-fg"
      >
        <ExternalIcon />
      </a>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Copied to clipboard' : ''}
      </span>
    </span>
  );
}
