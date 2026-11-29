import { PublicKey } from '@solana/web3.js';
import BN from 'bn.js';
import { createConnection } from './solanaConnection.js';
import { loadDlmmSdk } from './dlmmSdk.js';
import { SolanaUnavailableError } from './dlmmError.js';
import type { PositionActionRequest, WithdrawRequest } from './liquidityValidation.js';

// https://edge.docs.solanalabs.com/clusters/available
const DEVNET_GENESIS_HASH = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';

export class PositionActionError extends Error {
  constructor(public readonly statusCode: 400 | 403 | 404, message: string) { super(message); }
}

export interface PositionTransactions {
  transactions: string[];
  blockhash: string;
  lastValidBlockHeight: number;
}

/** Builds only unsigned transactions; neither keys nor user signatures reach the server. */
export async function buildPositionAction(input: PositionActionRequest | WithdrawRequest): Promise<PositionTransactions> {
  const rpcUrl = process.env.SOLANA_RPC_URL;
  if (!rpcUrl) throw new SolanaUnavailableError('Server is missing Solana RPC configuration.');
  try {
    const connection = createConnection(rpcUrl);
    if (await connection.getGenesisHash() !== DEVNET_GENESIS_HASH) {
      throw new SolanaUnavailableError('Position actions require a Solana devnet RPC.');
    }
    const sdk = loadDlmmSdk();
    const poolAddress = new PublicKey(input.poolAddress);
    const user = new PublicKey(input.userPublicKey);
    const address = new PublicKey(input.positionAddress);
    const pool = await sdk.create(connection, poolAddress, { cluster: 'devnet' });
    const account = await connection.getAccountInfo(address);
    if (!account || !account.owner.equals(pool.program.programId)) {
      throw new PositionActionError(404, 'DLMM position was not found.');
    }
    // Decode the raw position first: getPosition processes bins using this pool's
    // prices, so it must not be used to infer that a position belongs to the pool.
    let state;
    try { state = sdk.wrapPosition(pool.program, address, account); }
    catch { throw new PositionActionError(404, 'Account is not a supported DLMM position.'); }
    if (!state.lbPair().equals(poolAddress)) throw new PositionActionError(404, 'Position does not belong to this pool.');
    if (!state.owner().equals(user)) throw new PositionActionError(403, 'Only the position owner can perform this action.');
    if ((!('bps' in input) || input.claimAndClose) && !state.feeOwner().equals(PublicKey.default) && !state.feeOwner().equals(user)) {
      throw new PositionActionError(400, 'This position directs fees to another recipient. Manage its fee claims in Meteora.');
    }

    let transactions;
    if ('bps' in input) {
      const hasLiquidity = state.liquidityShares().some((share) => !share.isZero());
      if (!hasLiquidity && !input.claimAndClose) throw new PositionActionError(400, 'This position has no liquidity to withdraw. Select 100% and claim fees and close to close it.');
      const position = !hasLiquidity ? await pool.getPosition(address) : undefined;
      const data = position?.positionData;
      // SDK 1.9.14 removeLiquidity assumes at least one active bin. A fully
      // drained and claimed position needs the dedicated guarded close method.
      if (position && data && data.feeX.isZero() && data.feeY.isZero() && data.rewardOne.isZero() && data.rewardTwo.isZero()) {
        transactions = [await pool.closePositionIfEmpty({ owner: user, position })];
      } else {
        transactions = await pool.removeLiquidity({
          user, position: address,
          fromBinId: state.lowerBinId().toNumber(), toBinId: state.upperBinId().toNumber(),
          bps: new BN(input.bps), shouldClaimAndClose: input.bps === 10000 && input.claimAndClose,
        });
      }
    } else {
      const position = await pool.getPosition(address);
      if (!position.positionData.owner.equals(user)) throw new PositionActionError(403, 'Position owner changed. Refresh your positions.');
      if (position.positionData.feeX.isZero() && position.positionData.feeY.isZero()) {
        throw new PositionActionError(400, 'This position has no swap fees to claim.');
      }
      transactions = await pool.claimSwapFee({ owner: user, position });
    }
    if (!transactions.length) throw new PositionActionError(400, 'No transactions are needed for this position.');
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
    return {
      transactions: transactions.map((transaction) => {
        transaction.recentBlockhash = blockhash;
        transaction.feePayer = user;
        return transaction.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64');
      }),
      blockhash, lastValidBlockHeight,
    };
  } catch (error) {
    if (error instanceof PositionActionError || error instanceof SolanaUnavailableError) throw error;
    throw new SolanaUnavailableError('Unable to prepare the position transaction. Refresh your position and try again.', { cause: error });
  }
}
