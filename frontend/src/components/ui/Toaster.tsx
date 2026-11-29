import { useToast, useToastList, type ToastKind } from '../../lib/toast/ToastContext';
import { Spinner } from './Button';
import { cn } from './cn';
import { AlertIcon, CheckIcon, CloseIcon, InfoIcon } from './icons';

const ICON_CLASS: Record<ToastKind, string> = {
  info: 'text-series-blue',
  success: 'text-accent',
  error: 'text-danger',
  pending: 'text-accent',
};

function ToastIcon({ kind }: { kind: ToastKind }) {
  if (kind === 'pending') return <Spinner className="h-4 w-4" />;
  if (kind === 'success') return <CheckIcon />;
  if (kind === 'error') return <AlertIcon />;
  return <InfoIcon />;
}

/**
 * Renders the toast stack bottom-right. Two live regions so errors interrupt (assertive) while
 * progress / confirmations are announced politely.
 */
export function Toaster() {
  const toasts = useToastList();
  const { dismiss } = useToast();
  const polite = toasts.filter((t) => t.kind !== 'error');
  const assertive = toasts.filter((t) => t.kind === 'error');

  function renderList(list: typeof toasts) {
    return list.map((t) => (
      <div
        key={t.id}
        className={cn(
          'toast-enter pointer-events-auto flex w-full items-start gap-3 rounded-lg border bg-card p-3.5 shadow-pop',
          t.kind === 'error' ? 'border-danger/40' : 'border-line2',
        )}
      >
        <span className={cn('mt-0.5 shrink-0', ICON_CLASS[t.kind])}>
          <ToastIcon kind={t.kind} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-fg">{t.title}</p>
          {t.description ? <p className="mt-0.5 break-words text-xs text-muted">{t.description}</p> : null}
          {t.action ? (
            <a href={t.action.href} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-block text-xs font-semibold text-accent hover:underline">
              {t.action.label} ↗
            </a>
          ) : null}
        </div>
        {t.kind !== 'pending' ? (
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            aria-label="Dismiss notification"
            className="-mr-1 -mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted hover:bg-card2 hover:text-fg"
          >
            <CloseIcon />
          </button>
        ) : null}
      </div>
    ));
  }

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(var(--tabbar-h)+0.75rem)] z-50 flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-90">
      <div aria-live="polite" role="status" className="flex w-full flex-col gap-2">
        {renderList(polite)}
      </div>
      <div aria-live="assertive" role="alert" className="flex w-full flex-col gap-2">
        {renderList(assertive)}
      </div>
    </div>
  );
}
