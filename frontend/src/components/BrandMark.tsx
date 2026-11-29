import { BRAND } from '../lib/brand';
import { cn } from './ui/cn';

// Bar heights of the mark: a tiny liquidity-by-bin histogram (the "bin" in Binwise).
const BARS = [9, 18, 13, 21, 8];

/** The Binwise logo mark — five bars of a liquidity histogram on a soft accent tile. */
export function BrandMark({ size = 34, className }: { size?: number; className?: string }) {
  const scale = size / 34;
  return (
    <span
      aria-hidden="true"
      className={cn('flex shrink-0 items-center justify-center rounded-[10px] border border-accent/35 bg-accent-subtle', className)}
      style={{ width: size, height: size, gap: 2 * scale }}
    >
      {BARS.map((h, i) => (
        <i key={i} className="block rounded-[1px] bg-accent" style={{ width: 3 * scale, height: h * scale }} />
      ))}
    </span>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <BrandMark />
      {!compact ? (
        <span className="min-w-0">
          <span className="block text-[19px] font-bold leading-tight tracking-[-0.04em] text-fg">{BRAND.name}</span>
          <span className="mt-0.5 block text-xs leading-snug text-muted">{BRAND.tagline}</span>
        </span>
      ) : (
        <span className="text-[15px] font-bold tracking-[-0.03em] text-fg">{BRAND.name}</span>
      )}
    </span>
  );
}
