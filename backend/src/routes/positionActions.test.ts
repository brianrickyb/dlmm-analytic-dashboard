import Fastify from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import BN from 'bn.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerLiquidityRoutes } from './liquidity.js';

const rpc = vi.hoisted(() => ({ getGenesisHash: vi.fn(), getAccountInfo: vi.fn(), getLatestBlockhash: vi.fn() }));
const sdk = vi.hoisted(() => ({ create: vi.fn(), wrapPosition: vi.fn() }));
vi.mock('../lib/solanaConnection.js', () => ({ createConnection: () => rpc }));
vi.mock('../lib/dlmmSdk.js', () => ({ loadDlmmSdk: () => sdk, StrategyType: { Spot: 0 } }));

const user = new PublicKey('7v91N7iZ9mNicL8WfG6cgSCKyRXydQjLh6UYBWwm6y1Q');
const poolAddress = new PublicKey('5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1');
const positionAddress = new PublicKey('11111111111111111111111111111111');
const programId = new PublicKey('LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo');
const body = { poolAddress: poolAddress.toBase58(), positionAddress: positionAddress.toBase58(), userPublicKey: user.toBase58() };
const position = { publicKey: positionAddress, positionData: { owner: user, feeOwner: PublicKey.default, feeX: new BN(10), feeY: new BN(20), rewardOne: new BN(0), rewardTwo: new BN(0), lowerBinId: -10, upperBinId: 80, totalXAmount: '1500', totalYAmount: '0' } };
const pool = { program: { programId }, lbPair: { activeId: 95, binStep: 25 }, tokenX: { mint: { decimals: 9 } }, tokenY: { mint: { decimals: 6 } }, getPosition: vi.fn(), claimSwapFee: vi.fn(), removeLiquidity: vi.fn(), closePositionIfEmpty: vi.fn() };
const apps: ReturnType<typeof Fastify>[] = [];

function tx(lamports: number) {
  return new Transaction().add(SystemProgram.transfer({ fromPubkey: user, toPubkey: poolAddress, lamports }));
}
async function app() {
  const server = Fastify();
  apps.push(server);
  await server.register(rateLimit, { global: false });
  registerLiquidityRoutes(server);
  return server;
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('SOLANA_RPC_URL', 'https://devnet.example.invalid');
  rpc.getGenesisHash.mockResolvedValue('EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG');
  rpc.getAccountInfo.mockResolvedValue({ owner: programId, data: Buffer.alloc(0) });
  rpc.getLatestBlockhash.mockResolvedValue({ blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 500 });
  sdk.create.mockResolvedValue(pool);
  sdk.wrapPosition.mockReturnValue({ owner: () => user, feeOwner: () => PublicKey.default, lbPair: () => poolAddress, lowerBinId: () => new BN(-10), upperBinId: () => new BN(80), liquidityShares: () => [new BN(1)] });
  pool.getPosition.mockResolvedValue(position);
  pool.claimSwapFee.mockResolvedValue([tx(1), tx(2)]);
  pool.removeLiquidity.mockResolvedValue([tx(3), tx(4)]);
  pool.closePositionIfEmpty.mockResolvedValue(tx(5));
});
afterEach(async () => { await Promise.all(apps.splice(0).map((server) => server.close())); vi.unstubAllEnvs(); });

describe.each(['claim-fees', 'withdraw'] as const)('POST /api/liquidity/%s', (action) => {
  const payload = action === 'withdraw' ? { ...body, bps: 2500, claimAndClose: false } : body;
  const url = `/api/liquidity/${action}`;
  it('returns every unsigned transaction in SDK order with a consistent blockhash', async () => {
    const response = await (await app()).inject({ method: 'POST', url, payload });
    expect(response.statusCode).toBe(200);
    const result = response.json();
    expect(result).toMatchObject({ blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 500 });
    const decoded = result.transactions.map((encoded: string) => Transaction.from(Buffer.from(encoded, 'base64')));
    expect(decoded).toHaveLength(2);
    const expected = action === 'withdraw' ? [tx(3), tx(4)] : [tx(1), tx(2)];
    decoded.forEach((transaction: Transaction, index: number) => {
      expect(transaction.instructions[0].data).toEqual(expected[index].instructions[0].data);
      expect(transaction.feePayer?.equals(user)).toBe(true);
      expect(transaction.recentBlockhash).toBe(result.blockhash);
      expect(transaction.signatures.every((s) => s.signature === null)).toBe(true);
    });
    if (action === 'claim-fees') expect(pool.claimSwapFee).toHaveBeenCalledWith({ owner: user, position });
    else expect(pool.removeLiquidity).toHaveBeenCalledWith({ user, position: positionAddress, fromBinId: -10, toBinId: 80, bps: new BN(2500), shouldClaimAndClose: false });
  });
  it.each(['poolAddress', 'positionAddress', 'userPublicKey'])('rejects invalid %s before RPC work', async (field) => {
    const response = await (await app()).inject({ method: 'POST', url, payload: { ...payload, [field]: 'invalid' } });
    expect(response.statusCode).toBe(400);
    expect(sdk.create).not.toHaveBeenCalled();
  });
  it('rejects a different on-chain owner before building', async () => {
    sdk.wrapPosition.mockReturnValue({ owner: () => poolAddress, lbPair: () => poolAddress });
    const response = await (await app()).inject({ method: 'POST', url, payload });
    expect(response.statusCode).toBe(403);
    expect(pool.claimSwapFee).not.toHaveBeenCalled();
    expect(pool.removeLiquidity).not.toHaveBeenCalled();
  });
  it('rejects a position belonging to another pool', async () => {
    sdk.wrapPosition.mockReturnValue({ owner: () => user, lbPair: () => user });
    expect((await (await app()).inject({ method: 'POST', url, payload })).statusCode).toBe(404);
    expect(pool.getPosition).not.toHaveBeenCalled();
  });
  it('returns 404 for a missing position', async () => {
    rpc.getAccountInfo.mockResolvedValue(null);
    expect((await (await app()).inject({ method: 'POST', url, payload })).statusCode).toBe(404);
  });
  it('rejects a position not owned by the DLMM program', async () => {
    rpc.getAccountInfo.mockResolvedValue({ owner: SystemProgram.programId });
    expect((await (await app()).inject({ method: 'POST', url, payload })).statusCode).toBe(404);
    expect(sdk.wrapPosition).not.toHaveBeenCalled();
  });
  it('returns a safe 503 for SDK failure without exposing upstream details', async () => {
    pool.claimSwapFee.mockRejectedValue(new Error('secret upstream stack'));
    pool.removeLiquidity.mockRejectedValue(new Error('secret upstream stack'));
    const response = await (await app()).inject({ method: 'POST', url, payload });
    expect(response.statusCode).toBe(503);
    expect(response.body).not.toContain('secret');
    expect(response.json().stack).toBeUndefined();
  });
  it('returns 503 for an RPC failure', async () => {
    rpc.getGenesisHash.mockRejectedValue(new Error('RPC unavailable'));
    expect((await (await app()).inject({ method: 'POST', url, payload })).statusCode).toBe(503);
  });
  it('refuses a non-devnet RPC even when the URL says devnet', async () => {
    rpc.getGenesisHash.mockResolvedValue('mainnet-genesis');
    expect((await (await app()).inject({ method: 'POST', url, payload })).statusCode).toBe(503);
    expect(sdk.create).not.toHaveBeenCalled();
  });
  it('retains the ten requests per minute rate limit', async () => {
    const server = await app();
    for (let n = 0; n < 10; n++) await server.inject({ method: 'POST', url, payload });
    expect((await server.inject({ method: 'POST', url, payload })).statusCode).toBe(429);
  });
});

describe('withdraw boundaries', () => {
  it.each([false, true])('handles an already-empty position with claimAndClose=%s', async (claimAndClose) => {
    sdk.wrapPosition.mockReturnValue({ owner: () => user, feeOwner: () => PublicKey.default, lbPair: () => poolAddress, liquidityShares: () => [new BN(0)] });
    pool.getPosition.mockResolvedValue({ ...position, positionData: { ...position.positionData, feeX: new BN(0), feeY: new BN(0) } });
    const response = await (await app()).inject({ method: 'POST', url: '/api/liquidity/withdraw', payload: { ...body, bps: 10000, claimAndClose } });
    expect(response.statusCode).toBe(claimAndClose ? 200 : 400);
    expect(pool.removeLiquidity).not.toHaveBeenCalled();
    if (claimAndClose) {
      expect(pool.closePositionIfEmpty).toHaveBeenCalledWith({ owner: user, position: expect.objectContaining({ publicKey: positionAddress }) });
      expect(response.json().transactions).toHaveLength(1);
    } else expect(pool.closePositionIfEmpty).not.toHaveBeenCalled();
  });
  it.each(['true', undefined])('rejects a missing or non-boolean close flag: %s', async (claimAndClose) => {
    expect((await (await app()).inject({ method: 'POST', url: '/api/liquidity/withdraw', payload: { ...body, bps: 10000, claimAndClose } })).statusCode).toBe(400);
  });
  it.each([0, 10001, 1.5, '2500'])('rejects invalid bps %s', async (bps) => {
    expect((await (await app()).inject({ method: 'POST', url: '/api/liquidity/withdraw', payload: { ...body, bps, claimAndClose: false } })).statusCode).toBe(400);
  });
  it('rejects closing a partial withdrawal', async () => {
    expect((await (await app()).inject({ method: 'POST', url: '/api/liquidity/withdraw', payload: { ...body, bps: 9999, claimAndClose: true } })).statusCode).toBe(400);
  });
  it.each([true, false])('only closes when full withdrawal explicitly requests it: %s', async (claimAndClose) => {
    expect((await (await app()).inject({ method: 'POST', url: '/api/liquidity/withdraw', payload: { ...body, bps: 10000, claimAndClose } })).statusCode).toBe(200);
    expect(pool.removeLiquidity).toHaveBeenCalledWith(expect.objectContaining({ shouldClaimAndClose: claimAndClose, bps: new BN(10000) }));
  });
});

it('does not promise fees to an owner when the fee recipient is someone else', async () => {
  sdk.wrapPosition.mockReturnValue({ owner: () => user, feeOwner: () => poolAddress, lbPair: () => poolAddress });
  const response = await (await app()).inject({ method: 'POST', url: '/api/liquidity/claim-fees', payload: body });
  expect(response.statusCode).toBe(400);
  expect(pool.claimSwapFee).not.toHaveBeenCalled();
});

it('returns 400 when no unclaimed swap fees remain', async () => {
  pool.getPosition.mockResolvedValue({ ...position, positionData: { ...position.positionData, feeX: new BN(0), feeY: new BN(0) } });
  const response = await (await app()).inject({ method: 'POST', url: '/api/liquidity/claim-fees', payload: body });
  expect(response.statusCode).toBe(400);
  expect(pool.claimSwapFee).not.toHaveBeenCalled();
});

describe('POST /api/liquidity/rebalance-plan', () => {
  const url = '/api/liquidity/rebalance-plan';
  it('returns the active bin, pool math inputs and raw position amounts', async () => {
    const response = await (await app()).inject({ method: 'POST', url, payload: body });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ activeBinId: 95, binStep: 25, decimalsX: 9, decimalsY: 6, lowerBinId: -10, upperBinId: 80, amountX: '1500', amountY: '0' });
  });
  it('applies the same owner check before reading the position', async () => {
    sdk.wrapPosition.mockReturnValue({ owner: () => poolAddress, lbPair: () => poolAddress });
    expect((await (await app()).inject({ method: 'POST', url, payload: body })).statusCode).toBe(403);
    expect(pool.getPosition).not.toHaveBeenCalled();
  });
  it('refuses a non-devnet RPC', async () => {
    rpc.getGenesisHash.mockResolvedValue('mainnet-genesis');
    expect((await (await app()).inject({ method: 'POST', url, payload: body })).statusCode).toBe(503);
    expect(sdk.create).not.toHaveBeenCalled();
  });
  it('rejects a position with no liquidity', async () => {
    sdk.wrapPosition.mockReturnValue({ owner: () => user, feeOwner: () => PublicKey.default, lbPair: () => poolAddress, liquidityShares: () => [new BN(0)] });
    expect((await (await app()).inject({ method: 'POST', url, payload: body })).statusCode).toBe(400);
  });
  it('rejects a custom fee recipient, since rebalancing closes the position', async () => {
    sdk.wrapPosition.mockReturnValue({ owner: () => user, feeOwner: () => poolAddress, lbPair: () => poolAddress });
    expect((await (await app()).inject({ method: 'POST', url, payload: body })).statusCode).toBe(400);
  });
});
