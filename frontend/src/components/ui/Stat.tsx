import type { ReactNode } from 'react';
import { cn } from './cn';

/**
 * Headline metric tile. `hero` gets the accent wash for the single most important number on a
 * page; `delta` renders a signed change line beneath the value.
 */
export function StatTile({
  label,
  value,
  accent,
  variant = 'default',
  hint,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  /** CSS color for the value, e.g. 'var(--green)'. */
  accent?: string;
  variant?: 'default' | 'hero';
  /** Secondary line under the value (delta, unit, context). */
  hint?: ReactNode;
  className?: string;
}) {
  const hero = variant === 'hero';
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg border p-4',
        hero ? 'border-accent/25 bg-accent-subtle' : 'border-line bg-card shadow-card',
        className,
      )}
    >
      {hero ? (
        <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-accent-glow blur-2xl" />
      ) : null}
      <div className="relative text-xs font-medium text-muted">{label}</div>
      <div
        className="tabular relative mt-2 truncate text-[22px] font-semibold leading-tight tracking-tight sm:text-2xl"
        style={{ color: accent ?? (hero ? 'var(--green)' : 'var(--text)') }}
      >
        {value}
      </div>
      {hint ? <div className="relative mt-1 text-xs text-muted">{hint}</div> : null}
    </div>
  );
}

/** Compact label/value pair for dense result grids (calculator output, position metrics). */
export function StatRow({ label, value, accent, className }: { label: ReactNode; value: ReactNode; accent?: string; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className="text-xs text-muted">{label}</div>
      <div className="tabular mt-1 truncate text-base font-semibold" style={{ color: accent ?? 'var(--text)' }}>
        {value}
      </div>
    </div>
  );
}
