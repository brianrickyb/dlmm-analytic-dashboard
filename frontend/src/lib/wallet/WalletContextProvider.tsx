import { useCallback, type ReactNode } from 'react';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import type { WalletError } from '@solana/wallet-adapter-base';
import { SOLANA_RPC_URL } from '../solana/cluster';
import { useToast } from '../toast/ToastContext';
import { WalletModalProvider } from './WalletModalContext';

// Wallet adapters throw terse, technical errors; map the common ones to something actionable.
function describeWalletError(error: WalletError): { title: string; description?: string } | null {
  const name = error.name ?? '';
  const message = error.message ?? '';
  if (/rejected|declined|denied/i.test(message) || (name === 'WalletConnectionError' && /user/i.test(message))) {
    return { title: 'Request cancelled', description: 'You declined the request in your wallet.' };
  }
  if (name === 'WalletNotReadyError') return { title: 'Wallet not available', description: 'Install or unlock the wallet extension, then try again.' };
  if (name === 'WalletNotSelectedError') return null; // benign: autoConnect with nothing chosen yet
  return { title: 'Wallet error', description: message || name || 'The wallet reported an unknown error.' };
}

// No explicit adapter list: Phantom and Solflare both implement the Wallet
// Standard, which wallet-adapter-react detects natively. Importing adapter
// classes from '@solana/wallet-adapter-wallets' instead would drag the whole
// wallets meta-package into the eager bundle (~hundreds of kB) for zero gain.
export function WalletContextProvider({ children }: { children: ReactNode }) {
  const { show } = useToast();
  const onError = useCallback(
    (error: WalletError) => {
      const described = describeWalletError(error);
      if (described) show({ kind: 'error', ...described });
    },
    [show],
  );

  return (
    <ConnectionProvider endpoint={SOLANA_RPC_URL}>
      {/* wallets=[] still auto-detects installed Wallet-Standard wallets */}
      <WalletProvider wallets={[]} autoConnect onError={onError}>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
