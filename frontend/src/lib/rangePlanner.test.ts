import { describe, expect, it } from 'vitest';
import {
  closesInRange,
  dailyVolatility,
  estimateDailyFees,
  expectedMove,
  ilAtMove,
  presetRange,
  priceHistogram,
  stayInRangeProbability,
  type PricePoint,
} from './rangePlanner';

const series = (closes: number[]): PricePoint[] => closes.map((close, i) => ({ date: `2026-01-${String(i + 1).padStart(2, '0')}`, close }));

describe('volatility', () => {
  it('is zero for a flat series and positive for a moving one', () => {
    expect(dailyVolatility(series(Array(31).fill(100)))).toBe(0);
    const zigzag = series(Array.from({ length: 31 }, (_, i) => (i % 2 ? 102 : 98)));
    expect(dailyVolatility(zigzag)).toBeGreaterThan(0.03);
  });

  it('scales with the square root of time', () => {
    expect(expectedMove(0.02, 4)).toBeCloseTo(0.04);
  });
});

describe('presetRange', () => {
  it('is symmetric in log space and widens from narrow to wide', () => {
    const narrow = presetRange(100, 0.02, 'narrow');
    const wide = presetRange(100, 0.02, 'wide');
    expect(narrow.lower * narrow.upper).toBeCloseTo(100 * 100);
    expect(wide.upper - wide.lower).toBeGreaterThan(narrow.upper - narrow.lower);
  });

  it('keeps a minimum width for near-zero volatility', () => {
    const r = presetRange(1, 0, 'recommended');
    expect(r.upper).toBeGreaterThan(1.004);
  });
});

describe('stayInRangeProbability', () => {
  it('is 1 for a flat history and lower for a band narrower than typical moves', () => {
    const flat = series(Array(40).fill(100));
    expect(stayInRangeProbability(flat, 100, 95, 105)).toBe(1);
    const zigzag = series(Array.from({ length: 40 }, (_, i) => (i % 2 ? 106 : 100)));
    expect(stayInRangeProbability(zigzag, 100, 97, 103)).toBe(0);
  });

  it('returns null without enough history', () => {
    expect(stayInRangeProbability(series([1, 2, 3]), 3, 2, 4)).toBeNull();
  });
});

describe('closesInRange', () => {
  it('counts recent closes inside the range', () => {
    expect(closesInRange(series([90, 100, 110, 120]), 95, 115, 30)).toEqual({ inRange: 2, total: 4 });
  });
});

describe('ilAtMove', () => {
  it('is ~0 for no move and negative for a move either way', () => {
    expect(ilAtMove(100, 80, 125, 0)).toBeCloseTo(0, 6);
    expect(ilAtMove(100, 80, 125, 20)).toBeLessThan(0);
    expect(ilAtMove(100, 80, 125, -20)).toBeLessThan(0);
  });
});

describe('estimateDailyFees', () => {
  it('is the pool-average share of last-24h fees', () => {
    expect(estimateDailyFees(1000, 99_000, 500)).toBeCloseTo(5);
    expect(estimateDailyFees(0, 1, 1)).toBe(0);
  });
});

describe('priceHistogram', () => {
  it('buckets closes into equal price bins', () => {
    expect(priceHistogram(series([1, 1.1, 9.9, 10]), 0, 10, 2)).toEqual([2, 2]);
  });
});
