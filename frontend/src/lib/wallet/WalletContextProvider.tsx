import { useCallback, type ReactNode } from 'react';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import type { WalletError } from '@solana/wallet-adapter-base';
import { SOLANA_RPC_URL } from '../solana/cluster';
import { useToast } from '../toast/ToastContext';
import { WalletModalProvider } from './WalletModalContext';
import { describeWalletError } from './walletErrors';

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
