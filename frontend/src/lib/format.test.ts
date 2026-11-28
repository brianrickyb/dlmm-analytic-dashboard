import { describe, expect, it } from 'vitest';
import { formatAge, formatDate, formatPercent, formatPrice, formatTokenAmount, formatTurnover, formatUsdCompact, timeAgo } from './format';

describe('formatUsdCompact', () => {
  it('uses K / M / B / T tiers', () => {
    expect(formatUsdCompact(950)).toBe('$950.00');
    expect(formatUsdCompact(12_300)).toBe('$12.3K');
    expect(formatUsdCompact(412_300_000)).toBe('$412.30M');
    expect(formatUsdCompact(2_500_000_000)).toBe('$2.50B');
    expect(formatUsdCompact(1.2e12)).toBe('$1.20T');
  });

  it('puts the sign before the currency symbol', () => {
    expect(formatUsdCompact(-5)).toBe('-$5.00');
    expect(formatUsdCompact(-12_300)).toBe('-$12.3K');
  });

  it('promotes to the next tier instead of printing 1000.0K', () => {
    expect(formatUsdCompact(999_960)).toBe('$1.00M');
    expect(formatUsdCompact(999.999)).toBe('$1.0K');
  });

  it('renders a dash for non-finite input', () => {
    expect(formatUsdCompact(Number.NaN)).toBe('—');
  });
});

describe('formatPercent', () => {
  it('rounds to the requested digits', () => {
    expect(formatPercent(12.3456)).toBe('12.35%');
    expect(formatPercent(0.012345, { digits: 4 })).toBe('0.0123%');
  });

  it('signs positive values only when asked', () => {
    expect(formatPercent(3.2, { signed: true })).toBe('+3.20%');
    expect(formatPercent(-3.2, { signed: true })).toBe('-3.20%');
    expect(formatPercent(0, { signed: true })).toBe('0.00%');
  });

  it('never shows negative zero', () => {
    expect(formatPercent(-0.0001)).toBe('0.00%');
  });
});

describe('formatPrice', () => {
  it('avoids scientific notation for ordinary small prices', () => {
    expect(formatPrice(0.000512)).toBe('0.000512');
    expect(formatPrice(1234.567)).toBe('1,234.57');
  });
});

describe('formatTokenAmount', () => {
  it('formats large and small quantities readably', () => {
    expect(formatTokenAmount(1234.56789)).toBe('1,234.5679');
    expect(formatTokenAmount(2_500_000)).toBe('2.50M');
    expect(formatTokenAmount(0.004213)).toBe('0.004213');
  });
});

describe('relative time', () => {
  const now = Date.parse('2026-11-28T12:00:00Z');
  it('timeAgo', () => {
    expect(timeAgo('2026-11-28T11:59:30Z', now)).toBe('just now');
    expect(timeAgo('2026-11-28T11:15:00Z', now)).toBe('45m ago');
    expect(timeAgo('2026-11-26T12:00:00Z', now)).toBe('2d ago');
  });
  it('formatAge', () => {
    expect(formatAge('2026-11-28T11:30:00Z', now)).toBe('<1h old');
    expect(formatAge('2026-11-28T07:00:00Z', now)).toBe('5h old');
  });
});

describe('formatDate', () => {
  it('stays on the same UTC day for date-only values', () => {
    expect(formatDate('2026-01-01T00:00:00Z')).toBe('Jan 1');
    expect(formatDate('2026-01-01T00:00:00Z', { year: true })).toBe('Jan 1, 2026');
  });
});

describe('formatTurnover', () => {
  it('divides volume by TVL and guards zero TVL', () => {
    expect(formatTurnover(50, 100)).toBe('0.50×');
    expect(formatTurnover(50, 0)).toBe('—');
  });
});
