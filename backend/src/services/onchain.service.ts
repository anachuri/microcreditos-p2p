import { Connection, PublicKey } from '@solana/web3.js';
import { env } from '../config/env.js';
import type { OnchainActivity } from '../types/credit.types.js';

const connection = new Connection(env.SOLANA_RPC_URL, 'confirmed');

export async function getOnchainActivity(wallet: string): Promise<OnchainActivity> {
  const sigs = await connection.getSignaturesForAddress(new PublicKey(wallet), { limit: 1000 });
  return {
    txCount: sigs.length,
    firstTxTimestamp: sigs.at(-1)?.blockTime ?? undefined,
  };
}
