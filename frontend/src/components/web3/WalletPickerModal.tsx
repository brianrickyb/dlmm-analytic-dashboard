import { useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletReadyState } from '@solana/wallet-adapter-base';
import { Modal } from '../ui/Modal';
import { WALLET_CLUSTER, clusterLabel } from '../../lib/solana/cluster';
import { BRAND } from '../../lib/brand';

function isReady(state: WalletReadyState) {
  return state === WalletReadyState.Installed || state === WalletReadyState.Loadable;
}

// Shown when Wallet Standard detects nothing — the two most common Solana wallets.
const SUGGESTED = [
  { name: 'Phantom', url: 'https://phantom.app/download' },
  { name: 'Solflare', url: 'https://solflare.com/download' },
];

export function WalletPickerModal({ onClose }: { onClose: () => void }) {
  const { wallets, select, connected } = useWallet();

  // Once a selection connects (autoConnect picks it up), the picker has done its job.
  useEffect(() => {
    if (connected) onClose();
  }, [connected, onClose]);

  const installed = wallets.filter((w) => isReady(w.readyState));
  const others = wallets.filter((w) => !isReady(w.readyState));

  return (
    <Modal
      open
      onClose={onClose}
      title="Connect a wallet"
      description={`Read-only until you sign. Transactions in ${BRAND.name} run on Solana ${clusterLabel(WALLET_CLUSTER)}.`}
    >
      {installed.length > 0 ? (
        <ul className="space-y-1.5" aria-label="Detected wallets">
          {installed.map((w) => (
            <li key={w.adapter.name}>
              <button
                type="button"
                onClick={() => {
                  // Selecting a wallet whose extension isn't installed would make the adapter
                  // redirect the whole tab to its install page — only ready wallets reach here.
                  // WalletProvider's autoConnect performs the connect once selected.
                  select(w.adapter.name);
                }}
                className="flex w-full items-center gap-3 rounded-md border border-line bg-surface px-3 py-2.5 text-left text-sm font-medium text-fg transition-colors hover:border-accent hover:bg-card2"
              >
                {w.adapter.icon ? <img src={w.adapter.icon} alt="" width={24} height={24} className="h-6 w-6 rounded" /> : null}
                <span className="flex-1">{w.adapter.name}</span>
                <span className="text-2xs font-semibold uppercase tracking-wide text-accent">Detected</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-md border border-dashed border-line2 p-4 text-sm text-muted">
          No Solana wallet extension detected in this browser. Install one, then reload this page.
        </div>
      )}

      {(others.length > 0 || installed.length === 0) && (
        <div className="mt-4">
          <p className="mb-2 text-2xs font-semibold uppercase tracking-wider text-muted">{installed.length ? 'More wallets' : 'Get a wallet'}</p>
          <ul className="space-y-1">
            {(others.length
              ? others.map((w): { name: string; url: string; icon?: string } => ({ name: w.adapter.name, url: w.adapter.url, icon: w.adapter.icon }))
              : SUGGESTED
            ).map((w: { name: string; url: string; icon?: string }) => (
              <li key={w.name}>
                <a
                  href={w.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted transition-colors hover:bg-card2 hover:text-fg"
                >
                  {w.icon ? <img src={w.icon} alt="" width={20} height={20} className="h-5 w-5 rounded opacity-80" /> : null}
                  <span className="flex-1">{w.name}</span>
                  <span className="text-xs">Install ↗</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
