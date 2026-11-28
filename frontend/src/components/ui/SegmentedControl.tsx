import type { ReactNode } from 'react';
import { cn } from './cn';

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
}

// Exported so link-based tab bars (e.g. market pairs, which are routes) share the exact look.
// eslint-disable-next-line react-refresh/only-export-components
export const segmentGroupClass = 'inline-flex max-w-full gap-0.5 overflow-x-auto rounded-md border border-line bg-surface p-0.5';

// eslint-disable-next-line react-refresh/only-export-components
export function segmentItemClass(active: boolean, size: 'sm' | 'md' = 'md') {
  return cn(
    'whitespace-nowrap rounded-[5px] font-medium transition-colors',
    size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-xs',
    active ? 'bg-accent-subtle text-accent shadow-[inset_0_0_0_1px_var(--green-glow)]' : 'text-muted hover:bg-card2 hover:text-fg',
  );
}

/**
 * A row of mutually-exclusive toggle buttons (sort keys, tabs, filters). Each button exposes
 * aria-pressed; give the group an `label` so screen readers announce what is being chosen.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'md',
  className,
}: {
  options: SegmentOption<T>[];
  /** undefined → no option highlighted (e.g. the table is sorted by a column not offered here). */
  value: T | undefined;
  onChange: (value: T) => void;
  label: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn(segmentGroupClass, className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={segmentItemClass(active, size)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
