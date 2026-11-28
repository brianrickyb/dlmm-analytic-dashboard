import { useWallet } from '@solana/wallet-adapter-react';
import { WalletReadyState } from '@solana/wallet-adapter-base';
import { Button } from './ui/Button';
import { Menu } from './ui/Menu';
import { CopyIcon, ExternalIcon, copyToClipboard } from './web3/Address';
import { explorerUrl, shortenAddress } from '../lib/solana/explorer';
import { WALLET_CLUSTER, clusterLabel } from '../lib/solana/cluster';
import { useWalletModal } from '../lib/wallet/WalletModalContext';
import { useToast } from '../lib/toast/ToastContext';

function WalletGlyph() {
  return (
    <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 7V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2v-2" />
      <path d="M21 11h-5a2 2 0 000 4h5v-4z" />
    </svg>
  );
}

export function WalletConnectButton({ block = true }: { block?: boolean }) {
  const { wallet, connect, disconnect, connecting, connected, publicKey } = useWallet();
  const modal = useWalletModal();
  const toast = useToast();

  async function handleConnect() {
    const ready = wallet && (wallet.readyState === WalletReadyState.Installed || wallet.readyState === WalletReadyState.Loadable);
    if (!ready) {
      modal.open();
      return;
    }
    try {
      await connect();
    } catch {
      // WalletProvider's onError already surfaces the failure as a toast.
    }
  }

  if (connected && publicKey) {
    const address = publicKey.toBase58();
    return (
      <Menu
        placement="top"
        triggerLabel={`Wallet ${shortenAddress(address)} — open wallet menu`}
        triggerClassName="flex w-full items-center gap-2.5 rounded-md border border-line bg-card px-2.5 py-2 text-left transition-colors hover:border-line2 hover:bg-card2"
        trigger={
          <>
            {wallet?.adapter.icon ? (
              <img src={wallet.adapter.icon} alt="" width={22} height={22} className="h-[22px] w-[22px] flex-shrink-0 rounded" />
            ) : (
              <span className="flex h-[22px] w-[22px] items-center justify-center rounded bg-accent-subtle text-accent">
                <WalletGlyph />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block text-2xs text-muted">{wallet?.adapter.name ?? 'Wallet'}</span>
              <span className="tabular block truncate text-xs font-medium text-fg">{shortenAddress(address)}</span>
            </span>
            <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="flex-shrink-0 text-muted" aria-hidden="true">
              <path d="m7 15 5-5 5 5" />
            </svg>
          </>
        }
        header={
          <div className="flex items-center justify-between text-2xs">
            <span className="text-muted">Connected</span>
            <span className="flex items-center gap-1.5 font-mono text-fg">
              <span className="h-1.5 w-1.5 rounded-full bg-warn" aria-hidden="true" />
              {clusterLabel(WALLET_CLUSTER)}
            </span>
          </div>
        }
        items={[
          {
            key: 'copy',
            label: 'Copy address',
            icon: <CopyIcon copied={false} />,
            onSelect: () => {
              void copyToClipboard(address).then((ok) =>
                toast.show(ok ? { kind: 'success', title: 'Address copied', description: shortenAddress(address, 6) } : { kind: 'error', title: 'Could not copy', description: 'Your browser blocked clipboard access.' }),
              );
            },
          },
          { key: 'explorer', label: 'View on Solscan', icon: <ExternalIcon />, href: explorerUrl('address', address) },
          {
            key: 'change',
            label: 'Change wallet',
            icon: <WalletGlyph />,
            onSelect: () => {
              void disconnect().finally(() => modal.open());
            },
          },
          {
            key: 'disconnect',
            label: 'Disconnect',
            danger: true,
            icon: (
              <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
              </svg>
            ),
            onSelect: () => {
              void disconnect().then(() => toast.show({ kind: 'info', title: 'Wallet disconnected' }));
            },
          },
        ]}
      />
    );
  }

  return (
    <Button variant="primary" block={block} loading={connecting} onClick={handleConnect} icon={<WalletGlyph />}>
      {connecting ? 'Connecting…' : 'Connect wallet'}
    </Button>
  );
}
