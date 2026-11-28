import { WALLET_CLUSTER, type Cluster } from './cluster';

export type ExplorerTarget = 'tx' | 'address' | 'token';

/** Solscan URL for a transaction, account, or token on the given cluster. */
export function explorerUrl(type: ExplorerTarget, id: string, cluster: Cluster = WALLET_CLUSTER): string {
  const path = type === 'tx' ? 'tx' : type === 'token' ? 'token' : 'account';
  const base = `https://solscan.io/${path}/${encodeURIComponent(id)}`;
  if (cluster === 'mainnet-beta') return base;
  // Solscan has no localnet view — custom cluster links are the closest it gets.
  if (cluster === 'localnet') return `${base}?cluster=custom&customUrl=${encodeURIComponent('http://localhost:8899')}`;
  return `${base}?cluster=${cluster}`;
}

/** `7xKX…9fGh`. */
export function shortenAddress(address: string, chars = 4): string {
  if (address.length <= chars * 2 + 1) return address;
  return `${address.slice(0, chars)}…${address.slice(-chars)}`;
}
