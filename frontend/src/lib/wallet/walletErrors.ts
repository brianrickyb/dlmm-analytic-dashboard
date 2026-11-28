export type WalletErrorKind = 'rejected' | 'not-ready' | 'benign' | 'error';

/**
 * Single place that interprets wallet-adapter errors, so "the user cancelled" is recognized the
 * same way when connecting (WalletProvider onError) and when signing (AddLiquidityForm).
 */
export function classifyWalletError(err: unknown): WalletErrorKind {
  const name = err instanceof Error ? err.name : '';
  const message = err instanceof Error ? err.message : String(err ?? '');
  if (name === 'WalletNotSelectedError') return 'benign'; // autoConnect with nothing chosen yet
  if (name === 'WalletNotReadyError') return 'not-ready';
  if (/reject|declin|denied|cancel/i.test(message) || (name === 'WalletConnectionError' && /user/i.test(message))) return 'rejected';
  return 'error';
}

/** User-facing copy for a wallet failure; null when nothing should be shown. */
export function describeWalletError(err: unknown): { title: string; description?: string } | null {
  switch (classifyWalletError(err)) {
    case 'benign':
      return null;
    case 'rejected':
      return { title: 'Request cancelled', description: 'You declined the request in your wallet.' };
    case 'not-ready':
      return { title: 'Wallet not available', description: 'Install or unlock the wallet extension, then try again.' };
    default: {
      const e = err instanceof Error ? err : null;
      return { title: 'Wallet error', description: e?.message || e?.name || 'The wallet reported an unknown error.' };
    }
  }
}
