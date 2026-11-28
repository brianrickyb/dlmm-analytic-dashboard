import type { ReactNode } from 'react';
import { cn } from './cn';
import { ChevronDownIcon } from './icons';

/** Native <details> styled as an expandable card — keyboard and screen-reader support for free. */
export function Disclosure({ summary, children, defaultOpen = false, className }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean; className?: string }) {
  return (
    <details open={defaultOpen} className={cn('group rounded-lg border border-line bg-card text-sm shadow-card', className)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 py-3.5 font-semibold text-fg transition-colors hover:bg-card2 [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <ChevronDownIcon className="shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-2 border-t border-line px-4 py-4 leading-relaxed text-muted">{children}</div>
    </details>
  );
}
