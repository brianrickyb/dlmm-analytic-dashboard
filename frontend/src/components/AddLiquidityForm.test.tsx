import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AddLiquidityForm } from './AddLiquidityForm';
import { ToastProvider } from '../lib/toast/ToastContext';
import { Toaster } from './ui/Toaster';
import { PositionsRefreshProvider } from '../lib/positionsRefresh';
import { WalletModalProvider } from '../lib/wallet/WalletModalContext';
import { SettingsProvider } from '../lib/settings';
import { MemoryRouter } from 'react-router-dom';

const wallet = vi.hoisted(() => ({
  connected: true,
  publicKey: { toBase58: () => 'Wa11etPubKey1111111111111111111111111111111' } as unknown,
  signTransaction: vi.fn(),
}));
const connection = vi.hoisted(() => ({
  sendRawTransaction: vi.fn(),
  confirmTransaction: vi.fn(),
}));
const api = vi.hoisted(() => ({ buildAddLiquidityTx: vi.fn() }));

vi.mock('@solana/wallet-adapter-react', () => ({
  useWallet: () => ({ ...wallet, wallets: [], select: vi.fn() }),
  useConnection: () => ({ connection }),
}));
vi.mock('../lib/api/liquidity', () => api);
vi.mock('@solana/web3.js', async (importOriginal) => {
  const real = await importOriginal<typeof import('@solana/web3.js')>();
  // The built tx is opaque to the form — it only hands it to the wallet and serializes the result.
  return { ...real, Transaction: { from: vi.fn(() => ({ kind: 'unsigned-tx' })) } };
});

const VALID_POOL = '11111111111111111111111111111111';

function renderForm() {
  return render(
    <MemoryRouter>
    <SettingsProvider>
    <ToastProvider>
      <PositionsRefreshProvider>
        <WalletModalProvider>
          <AddLiquidityForm />
        </WalletModalProvider>
      </PositionsRefreshProvider>
      <Toaster />
    </ToastProvider>
    </SettingsProvider>
    </MemoryRouter>,
  );
}

function fillValid() {
  fireEvent.change(screen.getByLabelText(/Pool address/), { target: { value: VALID_POOL } });
  fireEvent.change(screen.getByLabelText('Token X amount'), { target: { value: '1000' } });
  fireEvent.change(screen.getByLabelText('Token Y amount'), { target: { value: '2000' } });
  fireEvent.change(screen.getByLabelText('Min bin ID'), { target: { value: '-5' } });
  fireEvent.change(screen.getByLabelText('Max bin ID'), { target: { value: '5' } });
}

beforeEach(() => {
  wallet.connected = true;
  wallet.signTransaction.mockReset();
  connection.sendRawTransaction.mockReset();
  connection.confirmTransaction.mockReset();
  api.buildAddLiquidityTx.mockReset();
  api.buildAddLiquidityTx.mockResolvedValue({ transaction: btoa('tx'), blockhash: 'bh', lastValidBlockHeight: 1 });
});

describe('AddLiquidityForm', () => {
  it('validates before building anything', () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Add liquidity' }));
    expect(screen.getByText('Enter a pool address.')).toBeInTheDocument();
    expect(screen.getByText('Deposit at least one of the two tokens.')).toBeInTheDocument();
    expect(screen.getByText('Enter both bin IDs.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Pool address/), { target: { value: 'not-a-key' } });
    expect(screen.getByText('That is not a valid Solana address.')).toBeInTheDocument();
    expect(api.buildAddLiquidityTx).not.toHaveBeenCalled();
  });

  it('rejects an inverted bin range', () => {
    renderForm();
    fillValid();
    fireEvent.change(screen.getByLabelText('Min bin ID'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add liquidity' }));
    expect(screen.getByText('Min bin must be less than or equal to max bin.')).toBeInTheDocument();
    expect(api.buildAddLiquidityTx).not.toHaveBeenCalled();
  });

  it('runs build → sign → send → confirm and ends on a success toast linking the tx', async () => {
    wallet.signTransaction.mockResolvedValue({ serialize: () => new Uint8Array([1, 2, 3]) });
    connection.sendRawTransaction.mockResolvedValue('5igNaTure');
    connection.confirmTransaction.mockResolvedValue({ value: { err: null } });

    renderForm();
    fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Add liquidity' }));

    expect(await screen.findByText('Liquidity added')).toBeInTheDocument();
    // Max slippage comes from Settings (default 1% = 100 bps) and is sent with the build request.
    expect(api.buildAddLiquidityTx).toHaveBeenCalledWith(expect.objectContaining({ poolAddress: VALID_POOL, minBinId: -5, maxBinId: 5, slippageBps: 100 }));
    expect(connection.confirmTransaction).toHaveBeenCalledWith({ signature: '5igNaTure', blockhash: 'bh', lastValidBlockHeight: 1 }, 'confirmed');
    for (const link of screen.getAllByRole('link', { name: /Solscan/ })) {
      expect(link.getAttribute('href')).toContain('/tx/5igNaTure');
    }
  });

  it('treats a wallet rejection as a cancel, not a failure', async () => {
    wallet.signTransaction.mockRejectedValue(new Error('User rejected the request.'));
    renderForm();
    fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Add liquidity' }));

    expect(await screen.findByText('Transaction cancelled')).toBeInTheDocument();
    expect(connection.sendRawTransaction).not.toHaveBeenCalled();
    expect(screen.queryByText('Add liquidity failed')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add liquidity' })).toBeEnabled();
  });

  it('surfaces an on-chain failure with a retry', async () => {
    wallet.signTransaction.mockResolvedValue({ serialize: () => new Uint8Array([1]) });
    connection.sendRawTransaction.mockResolvedValue('sig');
    connection.confirmTransaction.mockResolvedValue({ value: { err: { InstructionError: [0, 'Custom'] } } });

    renderForm();
    fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Add liquidity' }));

    expect(await screen.findByText('Add liquidity failed')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled());
  });

  it('asks for a wallet when none is connected', () => {
    wallet.connected = false;
    renderForm();
    expect(screen.getByRole('button', { name: 'Connect wallet to continue' })).toBeInTheDocument();
  });
});
