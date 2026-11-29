import type { ReactNode } from 'react';
import { buttonClasses, type ButtonSize, type ButtonVariant } from '../ui/Button';
import { cn } from '../ui/cn';

/**
 * A visible-but-inactive action for features that aren't built yet. It says so in the label and to
 * assistive tech, so nobody mistakes it for a broken button or thinks a transaction happened.
 */
export function ComingSoonButton({
  children,
  reason,
  variant = 'outline',
  size = 'md',
  className,
}: {
  children: ReactNode;
  /** Shown on hover/focus and read by screen readers. */
  reason: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled
      title={reason}
      aria-label={`${typeof children === 'string' ? children : ''} — coming soon. ${reason}`}
      className={cn(buttonClasses({ variant, size }), 'gap-2', className)}
    >
      {children}
      <span className="rounded bg-card3 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">Soon</span>
    </button>
  );
}
