import { Connection, PublicKey } from '@solana/web3.js';
import { env } from '../config/env.js';
import type { OnchainActivity } from '../types/credit.types.js';

const connection = new Connection(env.SOLANA_RPC_URL, 'confirmed');
const programId = new PublicKey(env.PROGRAM_ID);

export async function getOnchainActivity(wallet: string): Promise<OnchainActivity> {
  const owner = new PublicKey(wallet);
  const [sigs, availableSavingsUsdc] = await Promise.all([
    connection.getSignaturesForAddress(owner, { limit: 1000 }),
    getAvailableSavingsUsdc(owner),
  ]);
  return {
    txCount: sigs.length,
    firstTxTimestamp: sigs.at(-1)?.blockTime ?? undefined,
    availableSavingsUsdc,
  };
}

/** LenderPosition: discriminator(8) | owner(32) | deposited(u64) | locked_as_collateral(u64) | bump(u8). */
async function getAvailableSavingsUsdc(owner: PublicKey): Promise<number> {
  const [position] = PublicKey.findProgramAddressSync([Buffer.from('lender'), owner.toBuffer()], programId);
  const info = await connection.getAccountInfo(position);
  if (!info) return 0;
  const deposited = info.data.readBigUInt64LE(40);
  const locked = info.data.readBigUInt64LE(48);
  return Number(deposited - locked) / 1_000_000;
}
