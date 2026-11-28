import { describe, expect, it } from 'vitest';
import { classifyWalletError, describeWalletError } from './walletErrors';

function named(name: string, message: string) {
  const e = new Error(message);
  e.name = name;
  return e;
}

describe('classifyWalletError', () => {
  it('treats user cancels the same however the wallet words them', () => {
    expect(classifyWalletError(new Error('User rejected the request.'))).toBe('rejected');
    expect(classifyWalletError(new Error('Transaction cancelled'))).toBe('rejected');
    expect(classifyWalletError(named('WalletConnectionError', 'User closed popup'))).toBe('rejected');
  });

  it('recognizes benign and not-ready errors', () => {
    expect(classifyWalletError(named('WalletNotSelectedError', ''))).toBe('benign');
    expect(classifyWalletError(named('WalletNotReadyError', ''))).toBe('not-ready');
    expect(describeWalletError(named('WalletNotSelectedError', ''))).toBeNull();
  });

  it('falls back to the raw message for anything else', () => {
    expect(describeWalletError(new Error('RPC down'))).toEqual({ title: 'Wallet error', description: 'RPC down' });
  });
});
