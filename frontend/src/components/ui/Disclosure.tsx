import type { ReactNode } from 'react';
import { cn } from './cn';

/** Native <details> styled as an expandable card — keyboard and screen-reader support for free. */
export function Disclosure({ summary, children, defaultOpen = false, className }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean; className?: string }) {
  return (
    <details open={defaultOpen} className={cn('group rounded-lg border border-line bg-card text-sm shadow-card', className)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 py-3.5 font-semibold text-fg transition-colors hover:bg-card2 [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="flex-shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="space-y-2 border-t border-line px-4 py-4 leading-relaxed text-muted">{children}</div>
    </details>
  );
}
