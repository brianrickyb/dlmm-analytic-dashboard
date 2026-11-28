import type { ReactNode } from 'react';
import { Button } from './Button';
import { cn } from './cn';

/** Inline error panel with an optional Retry — the single pattern for failed fetches. */
export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message?: ReactNode;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn('flex flex-col items-start gap-3 rounded-lg border border-danger/30 bg-danger-subtle p-4 sm:flex-row sm:items-center', className)}
    >
      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-danger-subtle text-danger" aria-hidden="true">
        <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5M12 16h.01" />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-fg">{title}</p>
        {message ? <p className="mt-0.5 text-xs text-muted">{message}</p> : null}
      </div>
      {onRetry ? (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}

/** Centered empty / not-yet state with an optional call to action. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-lg border border-dashed border-line2 text-center',
        compact ? 'gap-2 p-5' : 'gap-3 px-6 py-12',
        className,
      )}
    >
      {icon ? (
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-subtle text-accent" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <div className="max-w-sm">
        <p className={cn('font-semibold text-fg', compact ? 'text-sm' : 'text-base')}>{title}</p>
        {description ? <div className="mt-1 text-sm text-muted">{description}</div> : null}
      </div>
      {action ? <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}
