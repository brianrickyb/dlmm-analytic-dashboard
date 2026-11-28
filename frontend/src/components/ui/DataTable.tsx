import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from './cn';
import { EmptyState } from './StateViews';

export type SortDir = 'asc' | 'desc';
export interface SortState {
  key: string;
  dir: SortDir;
}

export interface Column<T> {
  key: string;
  header: ReactNode;
  align?: 'left' | 'right';
  /** Grid track width, e.g. '1.5fr' or '96px'. Defaults to '1fr'. */
  width?: string;
  /** Hide this column below the `sm` breakpoint (only used when no mobileRow is given). */
  hideOnMobile?: boolean;
  /** Providing sortValue makes the column sortable. */
  sortValue?: (row: T) => number;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Accessible name for the table. */
  label: string;
  /** Shown when rows is empty. A string becomes a compact EmptyState. */
  empty?: ReactNode;
  /** External link per row (opens a new tab), e.g. a block explorer. */
  rowHref?: (row: T) => string | undefined;
  /** In-app route per row. */
  rowTo?: (row: T) => string | undefined;
  /** Accessible label for a linked row, e.g. "View SOL-USDC pool". */
  rowLabel?: (row: T) => string;
  /** Per-row accent (highlighting top-long pairs, etc.). */
  rowAccent?: (row: T) => string | undefined;
  /** Uncontrolled initial sort. */
  defaultSort?: SortState;
  /** Controlled sort — pair with onSortChange. */
  sort?: SortState | null;
  onSortChange?: (sort: SortState) => void;
  /** Optional card layout for narrow screens; when set, the grid only shows from `sm` up. */
  mobileRow?: (row: T) => ReactNode;
  /** Minimum width before horizontal scroll kicks in (grid layout). */
  minWidth?: number;
  className?: string;
}

/** Pure sort helper, exported for unit tests. Stable for equal values. */
// eslint-disable-next-line react-refresh/only-export-components
export function sortRows<T>(rows: T[], sortValue: ((row: T) => number) | undefined, dir: SortDir): T[] {
  if (!sortValue) return rows;
  return rows
    .map((row, i) => ({ row, i, v: sortValue(row) }))
    .sort((a, b) => {
      const av = Number.isFinite(a.v) ? a.v : -Infinity;
      const bv = Number.isFinite(b.v) ? b.v : -Infinity;
      const diff = dir === 'asc' ? av - bv : bv - av;
      return diff !== 0 ? diff : a.i - b.i;
    })
    .map((x) => x.row);
}

function SortIcon({ dir }: { dir: SortDir | null }) {
  return (
    <svg width={8} height={10} viewBox="0 0 8 10" aria-hidden="true" className="flex-shrink-0">
      <path d="M4 0 8 4H0z" fill="currentColor" opacity={dir === 'asc' ? 1 : 0.3} />
      <path d="M4 10 0 6h8z" fill="currentColor" opacity={dir === 'desc' ? 1 : 0.3} />
    </svg>
  );
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  label,
  empty,
  rowHref,
  rowTo,
  rowLabel,
  rowAccent,
  defaultSort,
  sort: controlledSort,
  onSortChange,
  mobileRow,
  minWidth = 560,
  className,
}: DataTableProps<T>) {
  const [internalSort, setInternalSort] = useState<SortState | null>(defaultSort ?? null);
  const sort = controlledSort !== undefined ? controlledSort : internalSort;

  const gridTemplateColumns = columns.map((c) => c.width ?? '1fr').join(' ');

  const sorted = useMemo(() => {
    if (!sort) return rows;
    return sortRows(rows, columns.find((c) => c.key === sort.key)?.sortValue, sort.dir);
  }, [rows, columns, sort]);

  function toggleSort(key: string) {
    const next: SortState = sort?.key === key ? { key, dir: sort.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' };
    if (controlledSort === undefined) setInternalSort(next);
    onSortChange?.(next);
  }

  if (rows.length === 0) {
    return typeof empty === 'string' || empty === undefined ? <EmptyState compact title={empty ?? 'No data available.'} /> : <>{empty}</>;
  }

  const rowClass =
    'grid items-center gap-3 border-b border-line px-4 py-3 text-sm last:border-b-0 transition-colors hover:bg-card2 focus-visible:bg-card2 focus-visible:outline-offset-[-2px]';

  function renderRowShell(row: T, children: ReactNode, extraClass: string, style?: CSSProperties, role: string | undefined = 'row') {
    const href = rowHref?.(row);
    const to = rowTo?.(row);
    const accent = rowAccent?.(row);
    const accentStyle: CSSProperties = accent ? { boxShadow: `inset 2px 0 0 0 ${accent}` } : {};
    const common = {
      'data-testid': role === 'row' ? 'data-row' : 'data-card',
      role,
      className: cn(extraClass, (href || to) && 'cursor-pointer'),
      style: { ...style, ...accentStyle },
      'aria-label': rowLabel?.(row),
    };
    if (to) {
      return (
        <Link key={rowKey(row)} to={to} {...common}>
          {children}
        </Link>
      );
    }
    if (href) {
      return (
        <a key={rowKey(row)} href={href} target="_blank" rel="noopener noreferrer" {...common}>
          {children}
        </a>
      );
    }
    return (
      <div key={rowKey(row)} {...common}>
        {children}
      </div>
    );
  }

  return (
    <div className={cn('overflow-hidden rounded-lg border border-line bg-card shadow-card', className)}>
      {mobileRow ? (
        <div className="divide-y divide-line sm:hidden" role="list" aria-label={label}>
          {sorted.map((row) => (
            <div key={rowKey(row)} role="listitem">
              {renderRowShell(row, mobileRow(row), 'block px-4 py-3 transition-colors hover:bg-card2', undefined, undefined)}
            </div>
          ))}
        </div>
      ) : null}
      <div className={cn('overflow-x-auto', mobileRow && 'hidden sm:block')}>
        <div role="table" aria-label={label} style={{ minWidth }}>
          <div role="rowgroup">
            <div
              role="row"
              className="sticky top-0 z-[1] grid items-center gap-3 border-b border-line bg-surface px-4 py-2.5"
              style={{ gridTemplateColumns }}
            >
              {columns.map((col) => {
                const sortable = Boolean(col.sortValue);
                const activeDir = sort?.key === col.key ? sort.dir : null;
                const headerClass = cn(
                  'flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-muted',
                  col.align === 'right' && 'justify-end text-right',
                  col.hideOnMobile && !mobileRow && 'max-sm:hidden',
                );
                return (
                  <div
                    key={col.key}
                    role="columnheader"
                    aria-sort={activeDir ? (activeDir === 'asc' ? 'ascending' : 'descending') : sortable ? 'none' : undefined}
                    className={headerClass}
                  >
                    {sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={cn(
                          'inline-flex items-center gap-1.5 uppercase tracking-wider transition-colors hover:text-fg',
                          activeDir && 'text-fg',
                          col.align === 'right' && 'flex-row-reverse',
                        )}
                      >
                        <span>{col.header}</span>
                        <SortIcon dir={activeDir} />
                      </button>
                    ) : (
                      col.header
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <div role="rowgroup">
            {sorted.map((row) =>
              renderRowShell(
                row,
                columns.map((col) => (
                  <div
                    key={col.key}
                    role="cell"
                    className={cn('min-w-0', col.align === 'right' && 'text-right', col.hideOnMobile && !mobileRow && 'max-sm:hidden')}
                  >
                    {col.render(row)}
                  </div>
                )),
                rowClass,
                { gridTemplateColumns },
              ),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
