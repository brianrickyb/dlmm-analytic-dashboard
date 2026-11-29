import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SettingsProvider, sanitize, useSettings } from './settings';

const wrapper = ({ children }: { children: ReactNode }) => <SettingsProvider>{children}</SettingsProvider>;

beforeEach(() => localStorage.clear());

describe('sanitize', () => {
  it('clamps slippage to the range the backend accepts', () => {
    expect(sanitize({ ...DEFAULT_SETTINGS, slippageBps: 0 }).slippageBps).toBe(1);
    expect(sanitize({ ...DEFAULT_SETTINGS, slippageBps: 99_999 }).slippageBps).toBe(2000);
    expect(sanitize({ ...DEFAULT_SETTINGS, slippageBps: Number.NaN }).slippageBps).toBe(100);
  });

  it('rejects a negative deposit', () => {
    expect(sanitize({ ...DEFAULT_SETTINGS, plannerDepositUsd: -5 }).plannerDepositUsd).toBe(1000);
  });
});

describe('SettingsProvider', () => {
  it('persists updates and restores them on the next mount', () => {
    const first = renderHook(() => useSettings(), { wrapper });
    act(() => first.result.current.update({ slippageBps: 50 }));
    expect(first.result.current.settings.slippageBps).toBe(50);
    first.unmount();

    const second = renderHook(() => useSettings(), { wrapper });
    expect(second.result.current.settings.slippageBps).toBe(50);
  });

  it('ignores corrupt storage instead of crashing', () => {
    localStorage.setItem('binwise-settings-v1', '{not json');
    const { result } = renderHook(() => useSettings(), { wrapper });
    expect(result.current.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('resetAll clears every binwise-* key and restores defaults', () => {
    localStorage.setItem('binwise-theme', 'light');
    localStorage.setItem('unrelated', 'keep');
    const { result } = renderHook(() => useSettings(), { wrapper });
    act(() => result.current.update({ slippageBps: 300 }));
    act(() => result.current.resetAll());
    expect(result.current.settings).toEqual(DEFAULT_SETTINGS);
    expect(localStorage.getItem('binwise-theme')).toBeNull();
    expect(localStorage.getItem('unrelated')).toBe('keep');
  });
});
