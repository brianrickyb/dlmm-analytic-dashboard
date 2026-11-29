import { useMemo } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { fetchPositions } from './api/positions';
import { usePositionsRefresh } from './positionsRefresh';
import { useAsync, type AsyncStatus } from './useAsync';
import { DEMO_POSITIONS, useDemo } from './demo';
import { viewFromWallet, type PositionView } from './copilot';
import type { Position } from '../types/liquidity';

export type PortfolioSource = 'demo' | 'wallet' | 'none';

export interface Portfolio {
  source: PortfolioSource;
  status: AsyncStatus;
  views: PositionView[];
  error?: string;
  retry: () => void;
  owner?: string;
}

/**
 * The positions every portfolio screen (Copilot, Positions) works from: demo data when demo mode
 * is on, otherwise the connected wallet's on-chain positions, otherwise nothing.
 */
export function usePortfolio(): Portfolio {
  const demo = useDemo();
  const { connected, publicKey } = useWallet();
  const { version } = usePositionsRefresh();
  const owner = connected ? publicKey?.toBase58() : undefined;

  const wallet = useAsync(
    (signal) => (owner && !demo.enabled ? fetchPositions(owner, signal) : Promise.resolve([] as Position[])),
    [owner, version, demo.enabled],
    { fallbackError: 'Failed to load positions.' },
  );
  const walletViews = useMemo(() => (wallet.data ?? []).map(viewFromWallet), [wallet.data]);

  if (demo.enabled) return { source: 'demo', status: 'ready', views: DEMO_POSITIONS, retry: () => {} };
  if (!owner) return { source: 'none', status: 'ready', views: [], retry: () => {} };
  return { source: 'wallet', status: wallet.status, views: walletViews, error: wallet.error, retry: wallet.retry, owner };
}
