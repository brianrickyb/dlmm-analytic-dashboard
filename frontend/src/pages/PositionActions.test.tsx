import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { PublicKey } from '@solana/web3.js';
import { MyPositionsPage } from './MyPositionsPage';
import { CopilotPage } from './CopilotPage';
import { DemoProvider, DEMO_POSITIONS } from '../lib/demo';
import { SettingsProvider } from '../lib/settings';
import { ToastProvider } from '../lib/toast/ToastContext';
import { PositionsRefreshProvider } from '../lib/positionsRefresh';

const state = vi.hoisted(() => ({ demo: false }));
const owner = '7v91N7iZ9mNicL8WfG6cgSCKyRXydQjLh6UYBWwm6y1Q';
vi.mock('../lib/usePortfolio', () => ({ usePortfolio: () => ({ source: state.demo ? 'demo' : 'wallet', owner: state.demo ? undefined : owner, status: 'ready', views: [DEMO_POSITIONS[2]], retry: vi.fn() }) }));
vi.mock('../lib/wallet/WalletModalContext', () => ({ useWalletModal: () => ({ open: vi.fn() }) }));
vi.mock('@solana/wallet-adapter-react', () => ({ useWallet: () => ({ connected: true, publicKey: new PublicKey(owner), signTransaction: vi.fn() }), useConnection: () => ({ connection: {} }) }));
vi.mock('../lib/api/pools', () => ({ fetchPools: async () => [] }));
vi.mock('../lib/api/news', () => ({ fetchNews: async () => [] }));

beforeEach(() => {
  state.demo = false; sessionStorage.clear(); localStorage.clear();
  localStorage.setItem('binwise-settings-v1', JSON.stringify({ onboardingDone: true }));
});

describe.each([['Positions', MyPositionsPage], ['Copilot', CopilotPage]] as const)('%s position actions', (_name, Page) => {
  it('opens the real claim confirmation for a wallet position', async () => {
    render(<MemoryRouter><DemoProvider><SettingsProvider><ToastProvider><PositionsRefreshProvider><Page /></PositionsRefreshProvider></ToastProvider></SettingsProvider></DemoProvider></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Claim fees' }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm claim' })).toBeEnabled();
    expect(within(screen.getByRole('dialog')).getByText(/38.4 USDC/)).toBeInTheDocument();
  });
  it('keeps sample position claims disabled', async () => {
    state.demo = true;
    render(<MemoryRouter><DemoProvider><SettingsProvider><ToastProvider><PositionsRefreshProvider><Page /></PositionsRefreshProvider></ToastProvider></SettingsProvider></DemoProvider></MemoryRouter>);
    expect(await screen.findByRole('button', { name: /Claim fees/ })).toBeDisabled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
