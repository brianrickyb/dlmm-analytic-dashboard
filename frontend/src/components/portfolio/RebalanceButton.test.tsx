/// <reference types="node" />
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Buffer } from 'node:buffer';
import { PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import { RebalanceButton } from './RebalanceButton';
import { ToastProvider } from '../../lib/toast/ToastContext';
import { Toaster } from '../ui/Toaster';
import { PositionsRefreshProvider, usePositionsRefresh } from '../../lib/positionsRefresh';
import { DemoProvider } from '../../lib/demo';
import { SettingsProvider } from '../../lib/settings';
import type { PositionView } from '../../lib/copilot';

const wallet = vi.hoisted(() => ({ connected: true, publicKey: null as PublicKey | null, signTransaction: vi.fn() }));
const connection = vi.hoisted(() => ({ getGenesisHash: vi.fn(), getLatestBlockhash: vi.fn(), sendRawTransaction: vi.fn(), confirmTransaction: vi.fn() }));
const api = vi.hoisted(() => ({ fetchRebalancePlan: vi.fn(), buildWithdrawTx: vi.fn(), buildAddLiquidityTx: vi.fn(), buildClaimFeesTx: vi.fn() }));
const pools = vi.hoisted(() => ({ fetchPoolPrices: vi.fn() }));
vi.mock('@solana/wallet-adapter-react', () => ({ useWallet: () => wallet, useConnection: () => ({ connection }) }));
vi.mock('../../lib/api/liquidity', () => api);
vi.mock('../../lib/api/pools', () => pools);
vi.mock('../../lib/solana/cluster', async (original) => ({ ...await original<object>(), WALLET_CLUSTER: 'devnet' }));

const owner = '7v91N7iZ9mNicL8WfG6cgSCKyRXydQjLh6UYBWwm6y1Q';
const view: PositionView = {
  label: 'Test pool', quoteSymbol: 'USDC',
  position: { poolAddress: '11111111111111111111111111111111', positionAddress: '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1', lowerBinId: 10, upperBinId: 30, activeBinId: 100, lowerPrice: 1, upperPrice: 3, currentPrice: 5,
    liquidity: { xAmount: 5, yAmount: 20, valueInQuote: 45 }, fees: { xAmount: 0, yAmount: 0, valueInQuote: 0 }, unclaimedFees: { xAmount: 0, yAmount: 0, valueInQuote: 0 } },
};
const plan = { activeBinId: 100, binStep: 25, decimalsX: 9, decimalsY: 6, lowerBinId: 10, upperBinId: 30, amountX: '5000000000', amountY: '20000000' };
const DEPOSIT_HASH = new PublicKey('5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1').toBase58();

function encodedTx() {
  const transaction = new Transaction({ feePayer: new PublicKey(owner), recentBlockhash: PublicKey.default.toBase58() });
  transaction.add(SystemProgram.transfer({ fromPubkey: new PublicKey(owner), toPubkey: PublicKey.default, lamports: 1 }));
  return transaction.serialize({ requireAllSignatures: false }).toString('base64');
}
function RefreshCount() { return <output aria-label="Refresh count">{usePositionsRefresh().version}</output>; }
function renderButton(isDemo = false) {
  return render(<SettingsProvider><DemoProvider><ToastProvider><PositionsRefreshProvider>
    <RebalanceButton view={view} owner={owner} isDemo={isDemo} />
    <RefreshCount /><Toaster />
  </PositionsRefreshProvider></ToastProvider></DemoProvider></SettingsProvider>);
}
async function openAndConfirm() {
  fireEvent.click(screen.getByRole('button', { name: 'Rebalance' }));
  fireEvent.click(await within(screen.getByRole('dialog')).findByRole('button', { name: 'Confirm rebalance' }));
}

beforeEach(() => {
  vi.stubGlobal('Uint8Array', Object.getPrototypeOf(Buffer));
  sessionStorage.clear(); localStorage.clear(); vi.resetAllMocks();
  wallet.connected = true; wallet.publicKey = new PublicKey(owner);
  wallet.signTransaction.mockResolvedValue({ serialize: () => new Uint8Array([1]) });
  connection.getGenesisHash.mockResolvedValue('EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG');
  connection.getLatestBlockhash.mockResolvedValue({ blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 900 });
  connection.sendRawTransaction.mockResolvedValue('sig');
  connection.confirmTransaction.mockResolvedValue({ value: { err: null } });
  api.fetchRebalancePlan.mockResolvedValue(plan);
  api.buildWithdrawTx.mockResolvedValue({ transactions: [encodedTx(), encodedTx()], blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 500 });
  api.buildAddLiquidityTx.mockResolvedValue({ transaction: encodedTx(), blockhash: DEPOSIT_HASH, lastValidBlockHeight: 777 });
  pools.fetchPoolPrices.mockRejectedValue(new Error('Not found'));
});
afterEach(() => vi.unstubAllGlobals());

describe('RebalanceButton', () => {
  it('withdraws and closes, then deposits the same tokens into a fixed-width range on devnet', async () => {
    renderButton();
    fireEvent.click(screen.getByRole('button', { name: 'Rebalance' }));
    expect(await screen.findByText(/no price history/)).toBeInTheDocument();
    expect(screen.getByLabelText('Token X re-deposit')).toHaveTextContent('4.995');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm rebalance' }));
    expect(await screen.findByText('Position rebalanced')).toBeInTheDocument();
    expect(api.buildWithdrawTx).toHaveBeenCalledWith(expect.objectContaining({ bps: 10000, claimAndClose: true, userPublicKey: owner }));
    // Recommended preset with no history = 6 bins a side around the active bin; amounts keep a margin.
    expect(api.buildAddLiquidityTx).toHaveBeenCalledWith(expect.objectContaining({ minBinId: 94, maxBinId: 106, amountX: '4994999999', amountY: '19979999', slippageBps: 100 }));
    expect(connection.sendRawTransaction).toHaveBeenCalledTimes(3);
    // The deposit is pre-signed by its position account: its own blockhash must be kept.
    expect(connection.getLatestBlockhash).toHaveBeenCalledTimes(2);
    expect(connection.confirmTransaction).toHaveBeenLastCalledWith({ signature: 'sig', blockhash: DEPOSIT_HASH, lastValidBlockHeight: 777 }, 'confirmed');
  });

  it('keeps the dialog (and its result) until the owner closes it, then refreshes positions', async () => {
    renderButton(); await openAndConfirm();
    await screen.findByText('Position rebalanced');
    expect(screen.getByLabelText('Refresh count')).toHaveTextContent('0');
    fireEvent.click(screen.getByRole('button', { name: 'Close and review positions' }));
    expect(screen.getByLabelText('Refresh count')).toHaveTextContent('1');
  });

  it('a rejected first signature sends nothing and builds no deposit', async () => {
    wallet.signTransaction.mockRejectedValue(new Error('User rejected request'));
    renderButton(); await openAndConfirm();
    expect(await screen.findByText('Rebalance cancelled')).toBeInTheDocument();
    expect(connection.sendRawTransaction).not.toHaveBeenCalled();
    expect(api.buildAddLiquidityTx).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Confirm rebalance' })).toBeEnabled();
  });

  it('after a declined deposit, offers a deposit-only retry that never withdraws again', async () => {
    wallet.signTransaction
      .mockResolvedValueOnce({ serialize: () => new Uint8Array([1]) })
      .mockResolvedValueOnce({ serialize: () => new Uint8Array([1]) })
      .mockRejectedValueOnce(new Error('User rejected request'));
    renderButton(); await openAndConfirm();
    expect(await screen.findByText('New position not opened')).toBeInTheDocument();
    expect(screen.getAllByText(/old position is closed and its tokens are in your wallet/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Retry deposit' }));
    expect(await screen.findByText('Position rebalanced')).toBeInTheDocument();
    expect(api.buildWithdrawTx).toHaveBeenCalledTimes(1);
    expect(api.buildAddLiquidityTx).toHaveBeenCalledTimes(2);
    expect(api.fetchRebalancePlan).toHaveBeenCalledTimes(1);
  });

  it('stops without a retry when a withdrawal broadcast has an unknown outcome', async () => {
    connection.confirmTransaction.mockResolvedValueOnce({ value: { err: null } }).mockRejectedValueOnce(new Error('timeout'));
    renderButton(); await openAndConfirm();
    expect(await screen.findByText('Transaction status unknown')).toBeInTheDocument();
    expect(api.buildAddLiquidityTx).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Retry deposit' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Close and review positions' })).toBeInTheDocument();
  });

  it('reports an on-chain withdrawal failure part-way without depositing', async () => {
    connection.confirmTransaction.mockResolvedValueOnce({ value: { err: null } }).mockResolvedValueOnce({ value: { err: { InstructionError: [0, 'Custom'] } } });
    renderButton(); await openAndConfirm();
    expect(await screen.findByText('Withdrawal stopped part-way')).toBeInTheDocument();
    expect(api.buildAddLiquidityTx).not.toHaveBeenCalled();
  });

  it('refuses a non-devnet RPC before building anything', async () => {
    connection.getGenesisHash.mockResolvedValue('mainnet-genesis');
    renderButton(); await openAndConfirm();
    expect(await screen.findByText('Rebalance failed')).toBeInTheDocument();
    expect(api.buildWithdrawTx).not.toHaveBeenCalled();
  });

  it('places a token-X-only position at and above the current price', async () => {
    api.fetchRebalancePlan.mockResolvedValue({ ...plan, amountY: '0' });
    renderButton(); await openAndConfirm();
    await screen.findByText('Position rebalanced');
    expect(api.buildAddLiquidityTx).toHaveBeenCalledWith(expect.objectContaining({ minBinId: 100, maxBinId: 112, amountY: '0' }));
  });

  it('does not offer signing on demo positions', () => {
    renderButton(true);
    expect(screen.getByRole('button', { name: /Rebalance — coming soon/ })).toBeDisabled();
    expect(api.fetchRebalancePlan).not.toHaveBeenCalled();
  });
});
