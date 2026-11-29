import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { PositionView } from './copilot';

/**
 * Demo mode: lets a visitor without devnet positions see Copilot and Positions working, using
 * clearly-labelled sample data. It never touches a wallet and is always announced by a banner.
 */
const STORAGE_KEY = 'binwise-demo';

const pos = (
  id: string,
  label: string,
  range: [number, number],
  current: number,
  value: number,
  fees: number,
): PositionView => ({
  label,
  quoteSymbol: 'USDC',
  position: {
    poolAddress: `Demo${id}Pool1111111111111111111111111111`.slice(0, 44),
    positionAddress: `Demo${id}Position11111111111111111111111111`.slice(0, 44),
    lowerBinId: -60,
    upperBinId: 60,
    activeBinId: 0,
    lowerPrice: range[0],
    upperPrice: range[1],
    currentPrice: current,
    liquidity: { xAmount: 0, yAmount: 0, valueInQuote: value },
    fees: { xAmount: 0, yAmount: 0, valueInQuote: fees },
    unclaimedFees: { xAmount: 0, yAmount: 0, valueInQuote: fees },
  },
});

/** Sample portfolio: one out of range, one drifting toward an edge, one healthy with fees to claim. */
// eslint-disable-next-line react-refresh/only-export-components
export const DEMO_POSITIONS: PositionView[] = [
  pos('A', 'SOL-USDC', [76.4, 89.8], 71.9, 1942.3, 6.1),
  pos('B', 'JUP-USDC', [0.302, 0.418], 0.405, 1310.55, 4.2),
  pos('C', 'BONK-USDC', [0.0000081, 0.0000127], 0.0000104, 2760.9, 38.4),
];

interface DemoApi {
  enabled: boolean;
  enable: () => void;
  disable: () => void;
}

const DemoContext = createContext<DemoApi | null>(null);

function readInitial(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function DemoProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(readInitial);
  const set = useCallback((on: boolean) => {
    setEnabled(on);
    try {
      if (on) sessionStorage.setItem(STORAGE_KEY, '1');
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage disabled — still works for this page view
    }
  }, []);
  const api = useMemo(() => ({ enabled, enable: () => set(true), disable: () => set(false) }), [enabled, set]);
  return <DemoContext.Provider value={api}>{children}</DemoContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDemo(): DemoApi {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error('useDemo must be used within DemoProvider');
  return ctx;
}
