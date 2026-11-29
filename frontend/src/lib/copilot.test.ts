import { describe, expect, it } from 'vitest';
import { buildInbox, portfolioHealth, rangeHealth, type PositionView } from './copilot';
import type { Position } from '../types/liquidity';

function pos(over: Partial<Position> & { label?: string } = {}): PositionView {
  const { label = 'SOL-USDC', ...rest } = over;
  const position: Position = {
    poolAddress: 'Pool1111111111111111111111111111111111111111',
    positionAddress: `Pos${Math.random().toString(36).slice(2)}`,
    lowerBinId: -10,
    upperBinId: 10,
    activeBinId: 0,
    lowerPrice: 90,
    upperPrice: 110,
    currentPrice: 100,
    liquidity: { xAmount: 1, yAmount: 100, valueInQuote: 1000 },
    fees: { xAmount: 0, yAmount: 1, valueInQuote: 1 },
    unclaimedFees: { xAmount: 0, yAmount: 1, valueInQuote: 1 },
    ...rest,
  };
  return { position, label };
}

describe('rangeHealth', () => {
  it('is 100 when centred, 50 at an edge, and below 40 once out of range', () => {
    expect(rangeHealth({ lowerPrice: 90, upperPrice: 110, currentPrice: 100 })).toMatchObject({ score: 100, tier: 'strong', inRange: true });
    expect(rangeHealth({ lowerPrice: 90, upperPrice: 110, currentPrice: 110 }).score).toBe(50);
    const out = rangeHealth({ lowerPrice: 90, upperPrice: 110, currentPrice: 115 });
    expect(out.inRange).toBe(false);
    expect(out.score).toBe(30);
    expect(out.tier).toBe('action');
  });

  it('bottoms out at 0 a full range-width away and handles a degenerate range', () => {
    expect(rangeHealth({ lowerPrice: 90, upperPrice: 110, currentPrice: 140 }).score).toBe(0);
    expect(rangeHealth({ lowerPrice: 100, upperPrice: 100, currentPrice: 100 }).score).toBe(0);
  });
});

describe('portfolioHealth', () => {
  it('weights by position value', () => {
    const healthy = pos({ liquidity: { xAmount: 0, yAmount: 0, valueInQuote: 3000 } });
    const out = pos({ currentPrice: 140, liquidity: { xAmount: 0, yAmount: 0, valueInQuote: 1000 } });
    expect(portfolioHealth([healthy, out])).toBe(75); // (100·3000 + 0·1000) / 4000
    expect(portfolioHealth([])).toBeNull();
  });
});

describe('buildInbox', () => {
  it('puts out-of-range first, then attention, then healthy', () => {
    const items = buildInbox([pos({ label: 'OK' }), pos({ label: 'OUT', currentPrice: 120 }), pos({ label: 'EDGE', currentPrice: 108 })]);
    expect(items.map((i) => `${i.tone}:${i.view.label}`)).toEqual(['urgent:OUT', 'attention:EDGE', 'healthy:OK']);
    expect(items[0].action).toBe('rebalance');
    expect(items[0].detail).toContain('above your range');
  });

  it('nudges about unclaimed fees once they reach 1% of the position', () => {
    const items = buildInbox([pos({ unclaimedFees: { xAmount: 0, yAmount: 0, valueInQuote: 15 } })]);
    expect(items.some((i) => i.action === 'claim')).toBe(true);
  });
});
