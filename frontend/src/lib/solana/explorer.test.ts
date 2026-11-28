import { describe, expect, it } from 'vitest';
import { clusterFromRpcUrl } from './cluster';
import { explorerUrl, shortenAddress } from './explorer';

describe('explorerUrl', () => {
  it('omits the cluster param on mainnet', () => {
    expect(explorerUrl('tx', 'abc', 'mainnet-beta')).toBe('https://solscan.io/tx/abc');
  });

  it('maps address targets to /account and adds the cluster', () => {
    expect(explorerUrl('address', 'Pool111', 'devnet')).toBe('https://solscan.io/account/Pool111?cluster=devnet');
  });

  it('supports token pages', () => {
    expect(explorerUrl('token', 'Mint111', 'mainnet-beta')).toBe('https://solscan.io/token/Mint111');
  });
});

describe('clusterFromRpcUrl', () => {
  it('detects common clusters from the hostname', () => {
    expect(clusterFromRpcUrl('https://api.devnet.solana.com')).toBe('devnet');
    expect(clusterFromRpcUrl('https://devnet.helius-rpc.com/?api-key=x')).toBe('devnet');
    expect(clusterFromRpcUrl('https://api.mainnet-beta.solana.com')).toBe('mainnet-beta');
    expect(clusterFromRpcUrl('http://127.0.0.1:8899')).toBe('localnet');
  });
});

describe('shortenAddress', () => {
  it('keeps both ends', () => {
    expect(shortenAddress('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU')).toBe('7xKX…gAsU');
  });
  it('leaves short strings alone', () => {
    expect(shortenAddress('abc')).toBe('abc');
  });
});
