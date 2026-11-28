import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { DataTable, sortRows, type Column } from './DataTable';

interface Row {
  id: string;
  name: string;
  value: number;
}

const rows: Row[] = [
  { id: 'a', name: 'Alpha', value: 10 },
  { id: 'b', name: 'Beta', value: 30 },
  { id: 'c', name: 'Gamma', value: 20 },
];

const columns: Column<Row>[] = [
  { key: 'name', header: 'Name', render: (r) => r.name },
  { key: 'value', header: 'Value', align: 'right', sortValue: (r) => r.value, render: (r) => String(r.value) },
];

function rowNames() {
  return screen.getAllByTestId('data-row').map((row) => within(row).getByText(/Alpha|Beta|Gamma/).textContent);
}

function renderTable(props: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) {
  return render(
    <MemoryRouter>
      <DataTable label="Test" columns={columns} rows={rows} rowKey={(r) => r.id} {...props} />
    </MemoryRouter>,
  );
}

describe('sortRows', () => {
  it('sorts by value in either direction and keeps ties stable', () => {
    const tied = [...rows, { id: 'd', name: 'Delta', value: 20 }];
    expect(sortRows(tied, (r) => r.value, 'desc').map((r) => r.id)).toEqual(['b', 'c', 'd', 'a']);
    expect(sortRows(tied, (r) => r.value, 'asc').map((r) => r.id)).toEqual(['a', 'c', 'd', 'b']);
  });

  it('pushes non-finite values to the bottom of a descending sort', () => {
    const withNaN = [...rows, { id: 'n', name: 'NaN', value: Number.NaN }];
    expect(sortRows(withNaN, (r) => r.value, 'desc').at(-1)?.id).toBe('n');
  });
});

describe('DataTable', () => {
  it('renders one row per item', () => {
    renderTable();
    expect(screen.getAllByTestId('data-row')).toHaveLength(3);
  });

  it('shows the empty message when there are no rows', () => {
    renderTable({ rows: [], empty: 'Nothing here' });
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('applies a default sort and reflects it in aria-sort', () => {
    renderTable({ defaultSort: { key: 'value', dir: 'desc' } });
    expect(rowNames()).toEqual(['Beta', 'Gamma', 'Alpha']);
    expect(screen.getByRole('columnheader', { name: /Value/ })).toHaveAttribute('aria-sort', 'descending');
  });

  it('sorts descending on first click, ascending on the second', () => {
    renderTable();
    const header = screen.getByRole('button', { name: /Value/ });
    fireEvent.click(header);
    expect(rowNames()).toEqual(['Beta', 'Gamma', 'Alpha']);
    fireEvent.click(header);
    expect(rowNames()).toEqual(['Alpha', 'Gamma', 'Beta']);
  });

  it('keeps rows as role="row" and puts the link inside, covering the row', () => {
    renderTable({ rowTo: (r) => `/x/${r.id}`, rowLabel: (r) => `Open ${r.name}` });
    const link = screen.getByRole('link', { name: 'Open Alpha' });
    expect(link).toHaveAttribute('href', '/x/a');
    expect(link.closest('[role="row"]')).not.toBeNull();
    expect(link.tagName).toBe('A');
    // One link per row (a single Tab stop), never an <a role="row">.
    expect(screen.getAllByRole('link')).toHaveLength(3);
    expect(document.querySelector('a[role="row"]')).toBeNull();
  });
});
