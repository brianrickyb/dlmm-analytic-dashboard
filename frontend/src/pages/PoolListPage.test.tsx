import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PoolListPage } from './PoolListPage';
import type { PoolWithStats } from '../types/pool';

const api = vi.hoisted(() => ({ fetchPools: vi.fn(), searchPools: vi.fn() }));
vi.mock('../lib/api/pools', () => api);
vi.mock('../lib/solana/tokenLogos', () => ({ useTokenLogo: () => undefined }));

const tok = (symbol: string) => ({ mintAddress: `${symbol}-mint`, symbol, name: symbol, decimals: 6 });
function pool(id: string, x: string, y: string, tvl: number): PoolWithStats {
  return { id, poolAddress: id, name: `${x}-${y}`, tokenX: tok(x), tokenY: tok(y), binStep: 10, baseFeeBps: 10, isActive: true,
    stats: { poolId: id, snapshotAt: '', tvlUsd: tvl, volume24hUsd: 1000, fees24hUsd: 10, feeApr24h: 5, currentPrice: 1 } };
}
const curated = [pool('p1', 'SOL', 'USDC', 900), pool('p2', 'JUP', 'SOL', 500), pool('p3', 'JUP', 'USDC', 300)];

function renderPage() {
  return render(<MemoryRouter><PoolListPage /></MemoryRouter>);
}
const table = () => screen.getByRole('table', { name: 'Meteora DLMM pools' });

beforeEach(() => {
  vi.resetAllMocks();
  api.fetchPools.mockResolvedValue(curated);
  api.searchPools.mockResolvedValue([pool('p2', 'JUP', 'SOL', 500), pool('tail', 'JUP', 'BONK', 20)]);
});

describe('PoolListPage', () => {
  it('filters by a coin category built from the pools', async () => {
    renderPage();
    const chips = within(await screen.findByRole('group', { name: 'Filter by coin' }));
    fireEvent.click(chips.getByRole('button', { name: /JUP/ }));
    expect(chips.getByRole('button', { name: /JUP/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(table()).queryByText('SOL-USDC')).toBeNull();
    expect(within(table()).getByText('JUP-SOL')).toBeInTheDocument();
    expect(screen.getByText('2 of 3 pools')).toBeInTheDocument();
    fireEvent.click(chips.getByRole('button', { name: 'All coins' }));
    expect(within(table()).getByText('SOL-USDC')).toBeInTheDocument();
  });

  it('searches Meteora for pools outside the list, without repeating curated ones', async () => {
    renderPage();
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Search pools' }), { target: { value: 'jup' } });
    const more = await screen.findByRole('table', { name: /Other Meteora pools/ }, { timeout: 2000 });
    expect(api.searchPools).toHaveBeenCalledWith('jup', expect.anything());
    expect(within(more).getByText('JUP-BONK')).toBeInTheDocument();
    expect(within(more).queryByText('JUP-SOL')).toBeNull();
    expect(screen.getByText('Below the quality bar')).toBeInTheDocument();
  });

  it('does not search Meteora for a one-character query', async () => {
    renderPage();
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Search pools' }), { target: { value: 'j' } });
    await new Promise((r) => setTimeout(r, 500));
    expect(api.searchPools).not.toHaveBeenCalled();
    expect(screen.queryByText('More pools on Meteora')).toBeNull();
  });
});
