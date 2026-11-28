import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from './cn';
import { EmptyState } from './StateViews';
import { SM_UP, useMediaQuery } from '../../lib/useMediaQuery';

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
    <svg width={8} height={10} viewBox="0 0 8 10" aria-hidden="true" className="shrink-0">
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

  // Render exactly one layout: the card list on narrow screens (when provided), the grid otherwise.
  const wide = useMediaQuery(SM_UP);
  const showCards = Boolean(mobileRow) && !wide;

  const gridTemplateColumns = useMemo(() => columns.map((c) => c.width ?? '1fr').join(' '), [columns]);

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
    'relative grid items-center gap-3 border-b border-line px-4 py-3 text-sm last:border-b-0 transition-colors hover:bg-card2 ' +
    // Keyboard focus lands on the row's link; highlight the whole row while it has it.
    'has-[a:focus-visible]:bg-card2 has-[a:focus-visible]:outline has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-accent';

  /**
   * A link that covers its whole positioned ancestor (the "stretched link" pattern). Rows stay
   * real `role="row"` elements — an <a role="row"> is invalid ARIA — while still being
   * clickable anywhere and reachable with one Tab stop.
   */
  function rowLink(row: T, children: ReactNode, stretchClass: string) {
    const href = rowHref?.(row);
    const to = rowTo?.(row);
    const props = { 'aria-label': rowLabel?.(row), className: cn(stretchClass, 'focus-visible:outline-none') };
    if (to) return <Link to={to} {...props}>{children}</Link>;
    if (href) return <a href={href} target="_blank" rel="noopener noreferrer" {...props}>{children}</a>;
    return children;
  }

  function accentStyle(row: T): CSSProperties | undefined {
    const accent = rowAccent?.(row);
    return accent ? { boxShadow: `inset 2px 0 0 0 ${accent}` } : undefined;
  }

  const linked = Boolean(rowHref || rowTo);

  return (
    <div className={cn('overflow-hidden rounded-lg border border-line bg-card shadow-card', className)}>
      {showCards && mobileRow ? (
        <div className="divide-y divide-line" role="list" aria-label={label}>
          {sorted.map((row) => (
            // A list item may contain an ordinary link, so cards link directly (no stretching needed).
            <div key={rowKey(row)} role="listitem" data-testid="data-card" style={accentStyle(row)}>
              {linked ? rowLink(row, mobileRow(row), 'block px-4 py-3 transition-colors hover:bg-card2 focus-visible:bg-card2') : <div className="px-4 py-3">{mobileRow(row)}</div>}
            </div>
          ))}
        </div>
      ) : (
      <div className="overflow-x-auto">
        <div role="table" aria-label={label} style={{ minWidth }}>
          <div role="rowgroup">
            <div
              role="row"
              className="grid items-center gap-3 border-b border-line bg-surface px-4 py-2.5"
              style={{ gridTemplateColumns }}
            >
              {columns.map((col) => {
                const sortable = Boolean(col.sortValue);
                const activeDir = sort?.key === col.key ? sort.dir : null;
                const headerClass = cn(
                  'flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wider text-muted',
                  col.align === 'right' && 'justify-end text-right',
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
            {sorted.map((row) => (
              <div
                key={rowKey(row)}
                role="row"
                data-testid="data-row"
                className={cn(rowClass, linked && 'cursor-pointer')}
                style={{ gridTemplateColumns, ...accentStyle(row) }}
              >
                {columns.map((col, i) => (
                  <div key={col.key} role="cell" className={cn('min-w-0', col.align === 'right' && 'text-right')}>
                    {/* The first cell carries the row's link, stretched over the whole row. */}
                    {i === 0 && linked ? rowLink(row, col.render(row), 'before:absolute before:inset-0') : col.render(row)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
