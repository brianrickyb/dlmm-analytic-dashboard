export type Cluster = 'mainnet-beta' | 'devnet' | 'testnet' | 'localnet';

/** RPC the wallet connection (and every transaction this app builds) uses. Devnet by default. */
export const SOLANA_RPC_URL = (import.meta.env.VITE_SOLANA_RPC_URL as string | undefined) ?? 'https://api.devnet.solana.com';

/**
 * Best-effort cluster detection from an RPC URL. Third-party RPCs (Helius, Triton …) usually
 * carry the cluster in their hostname; anything unrecognized is assumed mainnet, since that is
 * what a custom paid RPC almost always points at. VITE_SOLANA_CLUSTER overrides detection.
 */
export function clusterFromRpcUrl(url: string): Cluster {
  const override = import.meta.env.VITE_SOLANA_CLUSTER as string | undefined;
  if (override === 'mainnet-beta' || override === 'devnet' || override === 'testnet' || override === 'localnet') return override;
  const lower = url.toLowerCase();
  if (lower.includes('localhost') || lower.includes('127.0.0.1')) return 'localnet';
  if (lower.includes('devnet')) return 'devnet';
  if (lower.includes('testnet')) return 'testnet';
  return 'mainnet-beta';
}

/** Cluster the connected wallet transacts on. */
export const WALLET_CLUSTER: Cluster = clusterFromRpcUrl(SOLANA_RPC_URL);

/** Pool / market data is always read from mainnet (Meteora's public API). */
export const DATA_CLUSTER: Cluster = 'mainnet-beta';

export function clusterLabel(cluster: Cluster): string {
  return cluster === 'mainnet-beta' ? 'Mainnet' : cluster === 'localnet' ? 'Localnet' : cluster[0].toUpperCase() + cluster.slice(1);
}
