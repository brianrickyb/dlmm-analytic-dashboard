import { useEffect, useRef, useState } from 'react';
import type { Cluster } from '../../lib/solana/cluster';
import { explorerUrl, shortenAddress, type ExplorerTarget } from '../../lib/solana/explorer';
import { cn } from '../ui/cn';

/** Copy text to the clipboard; resolves false when the browser refuses (insecure context, denied). */
// eslint-disable-next-line react-refresh/only-export-components
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Hook: copy + a transient "copied" flag for UI feedback. */
// eslint-disable-next-line react-refresh/only-export-components
export function useCopy(resetMs = 1600) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy(text: string) {
    const ok = await copyToClipboard(text);
    if (!ok) return false;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), resetMs);
    return true;
  }
  return { copied, copy };
}

export function CopyIcon({ copied }: { copied: boolean }) {
  return copied ? (
    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  ) : (
    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1" />
    </svg>
  );
}

export function ExternalIcon() {
  return (
    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3h7v7M21 3l-9 9M19 14v5a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h5" />
    </svg>
  );
}

/**
 * A Solana address chip: truncated mono text (full value in the title), copy button with
 * feedback, and an optional explorer link. Never prints a full 44-char key that would overflow.
 */
export function Address({
  address,
  label,
  cluster,
  type = 'address',
  explorer = true,
  chars = 4,
  className,
}: {
  address: string;
  /** Prefix shown before the address, e.g. "Pool". */
  label?: string;
  cluster?: Cluster;
  type?: ExplorerTarget;
  explorer?: boolean;
  chars?: number;
  className?: string;
}) {
  const { copied, copy } = useCopy();
  const noun = type === 'tx' ? 'transaction signature' : label ? `${label.toLowerCase()} address` : 'address';
  return (
    <span className={cn('inline-flex max-w-full items-center gap-0.5 rounded-md border border-line bg-surface py-0.5 pl-2 pr-0.5 text-xs', className)}>
      {label ? <span className="mr-1 text-muted">{label}</span> : null}
      <span className="tabular truncate text-fg" title={address}>
        {shortenAddress(address, chars)}
      </span>
      <button
        type="button"
        onClick={() => void copy(address)}
        aria-label={copied ? `Copied ${noun}` : `Copy ${noun}`}
        title={copied ? 'Copied!' : 'Copy'}
        className={cn('ml-1 flex h-6 w-6 items-center justify-center rounded transition-colors hover:bg-card2', copied ? 'text-accent' : 'text-muted hover:text-fg')}
      >
        <CopyIcon copied={copied} />
      </button>
      {explorer ? (
        <a
          href={explorerUrl(type, address, cluster)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`View ${noun} on Solscan`}
          title="View on Solscan"
          className="flex h-6 w-6 items-center justify-center rounded text-muted transition-colors hover:bg-card2 hover:text-fg"
        >
          <ExternalIcon />
        </a>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {copied ? 'Copied to clipboard' : ''}
      </span>
    </span>
  );
}
