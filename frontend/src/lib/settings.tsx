import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

/**
 * User preferences, kept in this browser only (no account needed — Binwise is wallet-first).
 * Every setting here is wired to real behaviour; nothing is decorative.
 */
export interface Settings {
  /** Max slippage sent with liquidity transactions, in basis points (100 = 1%). */
  slippageBps: number;
  /** Starting deposit (USD) for the Range Planner's fee estimate. */
  plannerDepositUsd: number;
  /** Whether the first-visit welcome guide has been completed or dismissed. */
  onboardingDone: boolean;
}

// eslint-disable-next-line react-refresh/only-export-components
export const DEFAULT_SETTINGS: Settings = { slippageBps: 100, plannerDepositUsd: 1000, onboardingDone: false };
// eslint-disable-next-line react-refresh/only-export-components
export const SLIPPAGE_LIMITS = { min: 1, max: 2000 } as const; // matches the backend's validation

const STORAGE_KEY = 'binwise-settings-v1';

function load(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return sanitize({ ...DEFAULT_SETTINGS, ...parsed });
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Clamp values read from storage so a hand-edited or stale entry can't break a transaction. */
// eslint-disable-next-line react-refresh/only-export-components
export function sanitize(s: Settings): Settings {
  const slippage = Math.round(Number(s.slippageBps));
  const deposit = Number(s.plannerDepositUsd);
  return {
    slippageBps: Number.isFinite(slippage) ? Math.min(SLIPPAGE_LIMITS.max, Math.max(SLIPPAGE_LIMITS.min, slippage)) : DEFAULT_SETTINGS.slippageBps,
    plannerDepositUsd: Number.isFinite(deposit) && deposit >= 0 ? deposit : DEFAULT_SETTINGS.plannerDepositUsd,
    onboardingDone: Boolean(s.onboardingDone),
  };
}

interface SettingsApi {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  /** Forget every Binwise preference stored in this browser. */
  resetAll: () => void;
}

const SettingsContext = createContext<SettingsApi | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);

  const persist = useCallback((next: Settings) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // storage disabled — preferences last for this visit only
    }
  }, []);

  const update = useCallback(
    (patch: Partial<Settings>) =>
      setSettings((prev) => {
        const next = sanitize({ ...prev, ...patch });
        persist(next);
        return next;
      }),
    [persist],
  );

  const resetAll = useCallback(() => {
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith('binwise-')) localStorage.removeItem(key);
      for (const key of Object.keys(sessionStorage)) if (key.startsWith('binwise-')) sessionStorage.removeItem(key);
    } catch {
      // ignore
    }
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const api = useMemo(() => ({ settings, update, resetAll }), [settings, update, resetAll]);
  return <SettingsContext.Provider value={api}>{children}</SettingsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSettings(): SettingsApi {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
