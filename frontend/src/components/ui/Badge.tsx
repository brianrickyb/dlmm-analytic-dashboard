import type { ReactNode } from 'react';
import { cn } from './cn';

export type BadgeVariant = 'accent' | 'good' | 'critical' | 'warning' | 'neutral' | 'info';

const VARIANT: Record<BadgeVariant, string> = {
  accent: 'bg-accent-subtle text-accent',
  good: 'bg-accent-subtle text-accent',
  critical: 'bg-danger-subtle text-danger',
  warning: 'bg-warn-subtle text-warn',
  neutral: 'bg-card2 text-muted',
  info: 'bg-[color-mix(in_srgb,var(--series-blue)_12%,transparent)] text-series-blue',
};

export function Badge({
  variant = 'accent',
  dot = false,
  className,
  children,
}: {
  variant?: BadgeVariant;
  /** Leading status dot. */
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-[5px] px-1.5 py-0.5 font-mono text-2xs font-semibold uppercase tracking-wide',
        VARIANT[variant],
        className,
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}
