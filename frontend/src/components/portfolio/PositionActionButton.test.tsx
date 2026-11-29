/// <reference types="node" />
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Buffer } from 'node:buffer';
import { PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import { PositionActionButton } from './PositionActionButton';
import { ToastProvider } from '../../lib/toast/ToastContext';
import { Toaster } from '../ui/Toaster';
import { PositionsRefreshProvider, usePositionsRefresh } from '../../lib/positionsRefresh';
import { DemoProvider } from '../../lib/demo';
import type { PositionView } from '../../lib/copilot';

const wallet = vi.hoisted(() => ({ connected: true, publicKey: null as PublicKey | null, signTransaction: vi.fn() }));
const connection = vi.hoisted(() => ({ getGenesisHash: vi.fn(), getLatestBlockhash: vi.fn(), sendRawTransaction: vi.fn(), confirmTransaction: vi.fn() }));
const api = vi.hoisted(() => ({ buildClaimFeesTx: vi.fn(), buildWithdrawTx: vi.fn() }));
const network = vi.hoisted(() => ({ WALLET_CLUSTER: 'devnet' }));
vi.mock('@solana/wallet-adapter-react', () => ({ useWallet: () => wallet, useConnection: () => ({ connection }) }));
vi.mock('../../lib/api/liquidity', () => api);
vi.mock('../../lib/solana/cluster', async (original) => ({ ...await original<object>(), get WALLET_CLUSTER() { return network.WALLET_CLUSTER; } }));

const owner = '7v91N7iZ9mNicL8WfG6cgSCKyRXydQjLh6UYBWwm6y1Q';
const view: PositionView = {
  label: 'Test pool', quoteSymbol: 'USDC',
  position: { poolAddress: '11111111111111111111111111111111', positionAddress: '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1', lowerBinId: -5, upperBinId: 5, activeBinId: 0, lowerPrice: 1, upperPrice: 3, currentPrice: 2,
    liquidity: { xAmount: 8, yAmount: 20, valueInQuote: 36 }, fees: { xAmount: 5, yAmount: 10, valueInQuote: 20 }, unclaimedFees: { xAmount: 1, yAmount: 2, valueInQuote: 4 } },
};
function encodedTx() {
  const transaction = new Transaction({ feePayer: new PublicKey(owner), recentBlockhash: PublicKey.default.toBase58() });
  transaction.add(SystemProgram.transfer({ fromPubkey: new PublicKey(owner), toPubkey: PublicKey.default, lamports: 1 }));
  return transaction.serialize({ requireAllSignatures: false }).toString('base64');
}
function RefreshCount() { return <output aria-label="Refresh count">{usePositionsRefresh().version}</output>; }
function renderAction(action: 'claim' | 'withdraw', isDemo = false) {
  return render(<DemoProvider><ToastProvider><PositionsRefreshProvider>
    <PositionActionButton action={action} view={view} owner={owner} isDemo={isDemo} />
    <RefreshCount /><Toaster />
  </PositionsRefreshProvider></ToastProvider></DemoProvider>);
}
function open(action: 'claim' | 'withdraw') { fireEvent.click(screen.getByRole('button', { name: action === 'claim' ? 'Claim fees' : 'Withdraw' })); }
function confirm() { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Confirm/ })); }
beforeEach(() => {
  // jsdom's Uint8Array is a different realm from Node's Buffer superclass.
  // Align them here so buffer-layout's instanceof check accepts real transactions.
  vi.stubGlobal('Uint8Array', Object.getPrototypeOf(Buffer));
  sessionStorage.clear(); vi.resetAllMocks(); network.WALLET_CLUSTER = 'devnet';
  wallet.connected = true; wallet.publicKey = new PublicKey(owner);
  wallet.signTransaction.mockResolvedValue({ serialize: () => new Uint8Array([1]) });
  connection.getGenesisHash.mockResolvedValue('EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG');
  connection.getLatestBlockhash.mockResolvedValue({ blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 900 });
  connection.sendRawTransaction.mockResolvedValue('sig');
  connection.confirmTransaction.mockResolvedValue({ value: { err: null } });
  const result = { transactions: [encodedTx()], blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 500 };
  api.buildClaimFeesTx.mockResolvedValue(result); api.buildWithdrawTx.mockResolvedValue(result);
});
afterEach(() => vi.unstubAllGlobals());

describe.each(['claim', 'withdraw'] as const)('%s flow', (action) => {
  it('confirms through the wallet, links Solscan and refreshes positions', async () => {
    renderAction(action); open(action); confirm();
    expect(await screen.findByText(action === 'claim' ? 'Fees claimed' : 'Liquidity withdrawn')).toBeInTheDocument();
    expect(screen.getByLabelText('Refresh count')).toHaveTextContent('1');
    expect(screen.getAllByRole('link', { name: /Solscan/ })[0]).toHaveAttribute('href', 'https://solscan.io/tx/sig?cluster=devnet');
    expect(connection.confirmTransaction).toHaveBeenCalledWith({ signature: 'sig', blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 900 }, 'confirmed');
    expect(action === 'claim' ? api.buildClaimFeesTx : api.buildWithdrawTx).toHaveBeenCalledWith(expect.objectContaining({ poolAddress: view.position.poolAddress, positionAddress: view.position.positionAddress, userPublicKey: owner }));
  });
  it('treats a rejected signature as cancellation without sending', async () => {
    wallet.signTransaction.mockRejectedValue(new Error('User rejected request'));
    renderAction(action); open(action); confirm();
    expect(await screen.findByText('Transaction cancelled')).toBeInTheDocument();
    expect(connection.sendRawTransaction).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Refresh count')).toHaveTextContent('0');
  });
  it('reports an on-chain failure rather than success', async () => {
    connection.confirmTransaction.mockResolvedValue({ value: { err: { InstructionError: [0, 'Custom'] } } });
    renderAction(action); open(action); confirm();
    expect(await screen.findByText('Transaction failed')).toBeInTheDocument();
    expect(screen.queryByText(action === 'claim' ? 'Fees claimed' : 'Liquidity withdrawn')).toBeNull();
  });
  it('does not offer signing on demo positions', () => {
    renderAction(action, true);
    expect(screen.getByRole('button', { name: action === 'claim' ? /Claim fees/ : /Withdraw/ })).toBeDisabled();
    expect(api.buildClaimFeesTx).not.toHaveBeenCalled(); expect(api.buildWithdrawTx).not.toHaveBeenCalled();
  });
  it('blocks a non-devnet wallet cluster', () => {
    network.WALLET_CLUSTER = 'mainnet-beta'; renderAction(action); open(action);
    expect(screen.queryByRole('button', { name: /Confirm/ })).toBeNull();
    expect(wallet.signTransaction).not.toHaveBeenCalled();
  });
  it('blocks an RPC whose actual genesis is not devnet', async () => {
    connection.getGenesisHash.mockResolvedValue('mainnet'); renderAction(action); open(action); confirm();
    expect(await screen.findByText('Transaction failed')).toBeInTheDocument();
    expect(wallet.signTransaction).not.toHaveBeenCalled();
    expect(api.buildClaimFeesTx).not.toHaveBeenCalled(); expect(api.buildWithdrawTx).not.toHaveBeenCalled();
  });
});

it('shows fees in quote units and explains they are received as X and Y', () => {
  renderAction('claim'); open('claim');
  expect(within(screen.getByRole('dialog')).getByText(/4 USDC/)).toBeInTheDocument();
  expect(within(screen.getByRole('dialog')).getByText(/received as token X and token Y/i)).toBeInTheDocument();
});
it('previews 25/50/100% and resets close when leaving 100%', async () => {
  renderAction('withdraw'); open('withdraw');
  expect(screen.getByLabelText('Token X preview')).toHaveTextContent('2');
  expect(screen.getByLabelText('Token Y preview')).toHaveTextContent('5');
  const checkbox = screen.getByRole('checkbox', { name: /claim fees and close/i });
  expect(checkbox).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '100%' })); fireEvent.click(checkbox);
  expect(checkbox).toBeChecked();
  expect(screen.getByLabelText('Token X preview')).toHaveTextContent('8');
  fireEvent.click(screen.getByRole('button', { name: '50%' }));
  expect(checkbox).not.toBeChecked(); expect(checkbox).toBeDisabled();
  expect(screen.getByLabelText('Token Y preview')).toHaveTextContent('10');
  confirm();
  await screen.findByText('Liquidity withdrawn');
  expect(api.buildWithdrawTx).toHaveBeenCalledWith(expect.objectContaining({ bps: 5000, claimAndClose: false }));
});
it('sends the explicit close request only at 100%', async () => {
  renderAction('withdraw'); open('withdraw');
  fireEvent.click(screen.getByRole('button', { name: '100%' })); fireEvent.click(screen.getByRole('checkbox'));
  confirm(); await screen.findByText('Liquidity withdrawn');
  expect(api.buildWithdrawTx).toHaveBeenCalledWith(expect.objectContaining({ bps: 10000, claimAndClose: true }));
});
it('waits for each confirmation before signing the next transaction', async () => {
  api.buildClaimFeesTx.mockResolvedValue({ transactions: [encodedTx(), encodedTx()], blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 500 });
  let finish!: (value: unknown) => void;
  connection.confirmTransaction.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  renderAction('claim'); open('claim'); confirm();
  await waitFor(() => expect(connection.confirmTransaction).toHaveBeenCalledTimes(1));
  expect(wallet.signTransaction).toHaveBeenCalledTimes(1);
  await act(async () => { finish({ value: { err: null } }); });
  await screen.findByText('Fees claimed');
  expect(wallet.signTransaction).toHaveBeenCalledTimes(2);
  expect(connection.getLatestBlockhash).toHaveBeenCalledTimes(2);
});
it('reports partial completion on a later rejection and prevents blind withdrawal retry', async () => {
  api.buildWithdrawTx.mockResolvedValue({ transactions: [encodedTx(), encodedTx()], blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 500 });
  wallet.signTransaction.mockResolvedValueOnce({ serialize: () => new Uint8Array([1]) }).mockRejectedValueOnce(new Error('User rejected request'));
  renderAction('withdraw'); open('withdraw'); confirm();
  await screen.findByText('Remaining transactions cancelled');
  expect(screen.getAllByText(/1 of 2 transactions confirmed/).length).toBeGreaterThan(0);
  expect(screen.queryByText(/Nothing was sent/)).toBeNull();
  expect(screen.queryByRole('button', { name: /Confirm/ })).toBeNull();
  expect(screen.getByLabelText('Refresh count')).toHaveTextContent('1');
});
it('stops after uncertain confirmation and retains a link for checking status', async () => {
  connection.confirmTransaction.mockRejectedValue(new Error('confirmation timed out'));
  renderAction('withdraw'); open('withdraw'); confirm();
  await screen.findByText('Transaction status unknown');
  expect(screen.getAllByRole('link', { name: /Solscan/ }).length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: /Confirm/ })).toBeNull();
});
it.each([false, true])('retains the uncertain broadcast signature when an RPC response is lost, after prior success=%s', async (priorSuccess) => {
  api.buildWithdrawTx.mockResolvedValue({ transactions: priorSuccess ? [encodedTx(), encodedTx()] : [encodedTx()], blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 500 });
  const signature = new Uint8Array(64); signature[63] = 1;
  wallet.signTransaction.mockResolvedValue({ signature, serialize: () => new Uint8Array([1]) });
  if (priorSuccess) connection.sendRawTransaction.mockResolvedValueOnce('first-confirmed');
  connection.sendRawTransaction.mockRejectedValue(new Error('RPC response lost'));
  renderAction('withdraw'); open('withdraw'); confirm();
  await screen.findByText('Transaction status unknown');
  const expectedSignature = '1'.repeat(63) + '2';
  expect(screen.getAllByRole('link', { name: /Solscan/ }).some((link) => link.getAttribute('href') === `https://solscan.io/tx/${expectedSignature}?cluster=devnet`)).toBe(true);
  expect(screen.queryByRole('button', { name: /Confirm/ })).toBeNull();
});
it('stops before signing if the wallet changes while the request is building', async () => {
  let finish!: (value: unknown) => void;
  api.buildClaimFeesTx.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const rendered = renderAction('claim'); open('claim'); confirm();
  await waitFor(() => expect(api.buildClaimFeesTx).toHaveBeenCalled());
  wallet.publicKey = PublicKey.default;
  rendered.rerender(<DemoProvider><ToastProvider><PositionsRefreshProvider><PositionActionButton action="claim" view={view} owner={owner} isDemo={false} /><Toaster /></PositionsRefreshProvider></ToastProvider></DemoProvider>);
  await act(async () => { finish({ transactions: [encodedTx()], blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 500 }); });
  expect(wallet.signTransaction).not.toHaveBeenCalled();
});
