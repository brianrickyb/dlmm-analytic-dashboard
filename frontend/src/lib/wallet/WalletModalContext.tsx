import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { WalletPickerModal } from '../../components/web3/WalletPickerModal';

interface WalletModalApi {
  open: () => void;
  close: () => void;
  isOpen: boolean;
}

const WalletModalContext = createContext<WalletModalApi | null>(null);

/** Hosts the single wallet picker so any page (sidebar, Positions empty state …) can open it. */
export function WalletModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const value = useMemo(() => ({ open, close, isOpen }), [open, close, isOpen]);
  return (
    <WalletModalContext.Provider value={value}>
      {children}
      <WalletPickerModal open={isOpen} onClose={close} />
    </WalletModalContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWalletModal(): WalletModalApi {
  return useContext(WalletModalContext) ?? { open: () => {}, close: () => {}, isOpen: false };
}
