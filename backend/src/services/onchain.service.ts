import { Connection, PublicKey } from '@solana/web3.js';
import { env } from '../config/env.js';
import type { OnchainActivity } from '../types/credit.types.js';

export const connection = new Connection(env.SOLANA_RPC_URL, 'confirmed');
const programId = new PublicKey(env.PROGRAM_ID);

export async function getOnchainActivity(wallet: string): Promise<OnchainActivity> {
  const owner = new PublicKey(wallet);
  const [sigs, availableSavingsUnits, maxUnsecuredUnits] = await Promise.all([
    connection.getSignaturesForAddress(owner, { limit: 1000 }),
    getAvailableSavingsUnits(owner),
    getMaxUnsecuredUnits(),
  ]);
  return {
    txCount: sigs.length,
    firstTxTimestamp: sigs.at(-1)?.blockTime ?? undefined,
    availableSavingsUnits,
    maxUnsecuredUnits,
  };
}

/** Devuelve los datos solo si la cuenta es del programa (ignora PDAs prefondeadas por terceros). */
async function programAccountData(address: PublicKey, minLength: number): Promise<Buffer | null> {
  const info = await connection.getAccountInfo(address);
  if (!info || !info.owner.equals(programId) || info.data.length < minLength) return null;
  return info.data;
}

/** LenderPosition: discriminator(8) | owner(32) | deposited(u64) | locked_as_collateral(u64) | bump(u8). */
async function getAvailableSavingsUnits(owner: PublicKey): Promise<bigint> {
  const [position] = PublicKey.findProgramAddressSync([Buffer.from('lender'), owner.toBuffer()], programId);
  const data = await programAccountData(position, 57);
  if (!data) return 0n;
  const deposited = data.readBigUInt64LE(40);
  const locked = data.readBigUInt64LE(48);
  return deposited > locked ? deposited - locked : 0n;
}

/**
 * PoolState: discriminator(8) | authority(32) | agent(32) | mint(32) | total_liquidity(u64 @104) |
 * total_borrowed(u64) | interest_rate_bps(u16) | reserve_fund_balance(u64) | max_unsecured_bps(u16 @130) | ...
 */
/** interest_rate_bps del pool (u16 @120); 500 si el pool no existe. */
export async function getPoolInterestBps(): Promise<number> {
  const [pool] = PublicKey.findProgramAddressSync([Buffer.from('pool_state')], programId);
  const data = await programAccountData(pool, 122);
  return data ? data.readUInt16LE(120) : 500;
}

export { getAvailableSavingsUnits };

async function getMaxUnsecuredUnits(): Promise<bigint> {
  const [pool] = PublicKey.findProgramAddressSync([Buffer.from('pool_state')], programId);
  const data = await programAccountData(pool, 132);
  if (!data) return 0n;
  return (data.readBigUInt64LE(104) * BigInt(data.readUInt16LE(130))) / 10_000n;
}
