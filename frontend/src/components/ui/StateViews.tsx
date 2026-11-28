import type { ReactNode } from 'react';
import { Button } from './Button';
import { cn } from './cn';
import { AlertIcon, WarningIcon } from './icons';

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
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-danger-subtle text-danger">
        <AlertIcon />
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

/** Inline notice: a warning or caution with a bold lead-in. `size="sm"` for banners inside cards. */
export function Callout({ title, children, size = 'md', className }: { title: ReactNode; children?: ReactNode; size?: 'sm' | 'md'; className?: string }) {
  const sm = size === 'sm';
  return (
    <div role="note" className={cn('flex gap-2.5 border-warn/30 bg-warn-subtle', sm ? 'px-4 py-3 text-xs' : 'rounded-lg border p-4 text-sm', className)}>
      <WarningIcon size={sm ? 16 : 18} className="mt-px shrink-0 text-warn" />
      <div>
        <p className="font-semibold text-fg">{title}</p>
        {children ? <div className={cn('text-muted', !sm && 'mt-1')}>{children}</div> : null}
      </div>
    </div>
  );
}

/** Form-level error message (for errors that belong to the whole form, not one field). */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-md bg-danger-subtle px-3 py-2 text-xs text-danger">
      {children}
    </p>
  );
}
