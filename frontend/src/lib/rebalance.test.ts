import { describe, expect, it } from 'vitest';
import { binPrice, depositAmount, MAX_BINS_PER_SIDE, rebalanceTarget, type RebalancePlan } from './rebalance';

const plan: RebalancePlan = { activeBinId: 100, binStep: 25, decimalsX: 9, decimalsY: 6, lowerBinId: 10, upperBinId: 30, amountX: '5000000000', amountY: '20000000' };

describe('binPrice', () => {
  it('matches the backend bin price formula', () => {
    expect(binPrice(0, plan)).toBeCloseTo(1000);
    expect(binPrice(1, plan)).toBeCloseTo(1000 * 1.0025);
  });
});

describe('rebalanceTarget', () => {
  it('centres both-sided liquidity on the active bin with fixed widths when there is no history', () => {
    expect(rebalanceTarget(plan, 'narrow', null)).toMatchObject({ minBinId: 97, maxBinId: 103, shape: 'centred', source: 'bins' });
    expect(rebalanceTarget(plan, 'wide', null)).toMatchObject({ minBinId: 88, maxBinId: 112 });
  });

  it('converts a sigma preset into bins and caps it at the one-transaction limit', () => {
    // 2% daily vol → 1.5σ7 ≈ 7.9% half width → ln(1.079)/ln(1.0025) ≈ 31 bins, capped.
    const target = rebalanceTarget(plan, 'recommended', 0.02);
    expect(target.source).toBe('volatility');
    expect(target.maxBinId - target.activeBinId).toBe(MAX_BINS_PER_SIDE);
    expect(target.capped).toBe(true);
    // A tiny vol still gets at least one bin a side.
    expect(rebalanceTarget(plan, 'narrow', 0.0001).maxBinId).toBeGreaterThan(plan.activeBinId);
  });

  it('places single-token liquidity on the side the pool can accept it', () => {
    const onlyX = rebalanceTarget({ ...plan, amountY: '0' }, 'narrow', null);
    expect(onlyX).toMatchObject({ minBinId: 100, maxBinId: 106, shape: 'above' });
    const onlyY = rebalanceTarget({ ...plan, amountX: '0' }, 'narrow', null);
    expect(onlyY).toMatchObject({ minBinId: 94, maxBinId: 100, shape: 'below' });
  });

  it('never spans more than the 26 bins one position transaction allows', () => {
    for (const vol of [null, 0.5]) {
      for (const amounts of [{}, { amountY: '0' }, { amountX: '0' }]) {
        const t = rebalanceTarget({ ...plan, ...amounts }, 'wide', vol);
        expect(t.maxBinId - t.minBinId).toBeLessThanOrEqual(25);
      }
    }
  });
});

describe('depositAmount', () => {
  it('keeps a 0.1% + 1 unit margin for withdrawal rounding', () => {
    expect(depositAmount('1000000')).toBe('998999');
    expect(depositAmount('5')).toBe('4');
    expect(depositAmount('0')).toBe('0');
  });
});
