import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { WalletPickerModal } from '../../components/web3/WalletPickerModal';

interface WalletModalApi {
  open: () => void;
  close: () => void;
}

const WalletModalContext = createContext<WalletModalApi | null>(null);

/** Hosts the single wallet picker so any page (sidebar, Positions empty state …) can open it. */
export function WalletModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  // Stable API object: opening/closing the picker must not re-render every component that can open it.
  const api = useMemo<WalletModalApi>(() => ({ open: () => setIsOpen(true), close: () => setIsOpen(false) }), []);
  return (
    <WalletModalContext.Provider value={api}>
      {children}
      {/* Mounted only while open, so it isn't subscribed to wallet-adapter updates the rest of the time. */}
      {isOpen ? <WalletPickerModal onClose={api.close} /> : null}
    </WalletModalContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWalletModal(): WalletModalApi {
  const ctx = useContext(WalletModalContext);
  if (!ctx) throw new Error('useWalletModal must be used within WalletModalProvider');
  return ctx;
}
