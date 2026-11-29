import { PublicKey } from '@solana/web3.js';
import { env } from '../config/env.js';
import type { InflowCheck, InflowEvent, TreasuryRule } from '../types/treasury.types.js';
import { buildRule, parseIntentHeuristic, round2 } from './treasury-rules.js';
import { parseTreasuryIntent } from './llm.service.js';
import { connection, getAvailableSavingsUnits, getPoolInterestBps } from './onchain.service.js';

const UNITS = 1_000_000;
const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');

export async function parseRule(input: { walletAddress: string; naturalLanguageRule: string; currentUsdcBalance: number }): Promise<TreasuryRule> {
  const owner = new PublicKey(input.walletAddress);
  const [intent, interestBps, savingsUnits] = await Promise.all([
    parseTreasuryIntent(input.naturalLanguageRule).then((i) => i ?? parseIntentHeuristic(input.naturalLanguageRule)),
    getPoolInterestBps(),
    getAvailableSavingsUnits(owner),
  ]);
  return buildRule(intent, input.currentUsdcBalance, Number(savingsUnits) / UNITS, interestBps);
}

/** Busca transferencias entrantes de USDC al ATA del usuario y sugiere el depósito automático. */
export async function checkInflow(walletAddress: string, opts: { sinceTs?: number; percentage?: number } = {}): Promise<InflowCheck> {
  const owner = new PublicKey(walletAddress);
  const mint = new PublicKey(env.USDC_MINT);
  const [ata] = PublicKey.findProgramAddressSync([owner.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()], ASSOCIATED_TOKEN_PROGRAM_ID);
  const sinceTs = opts.sinceTs ?? Math.floor(Date.now() / 1000) - 24 * 3600;
  const percentage = opts.percentage ?? 20;

  const [balance, sigs] = await Promise.all([
    connection.getTokenAccountBalance(ata).then((b) => b.value.uiAmount ?? 0).catch(() => 0),
    connection.getSignaturesForAddress(ata, { limit: 10 }).catch(() => []),
  ]);
  const recent = sigs.filter((s) => !s.err && (s.blockTime ?? 0) >= sinceTs);
  // One request at a time: the public Devnet RPC rejects batches and rate-limits bursts.
  const txs = [];
  for (const s of recent) txs.push(await connection.getParsedTransaction(s.signature, { maxSupportedTransactionVersion: 0 }));

  const inflows: InflowEvent[] = [];
  txs.forEach((tx, i) => {
    const pick = (list: any[] | null | undefined) =>
      (list ?? []).find((b: any) => b.mint === mint.toBase58() && b.owner === owner.toBase58())?.uiTokenAmount?.uiAmount ?? 0;
    const delta = pick(tx?.meta?.postTokenBalances) - pick(tx?.meta?.preTokenBalances);
    if (delta > 0) inflows.push({ signature: recent[i].signature, blockTime: recent[i].blockTime ?? undefined, amountUsdc: round2(delta) });
  });

  const totalInflowUsdc = round2(inflows.reduce((sum, e) => sum + e.amountUsdc, 0));
  const amountBaseUnits = BigInt(Math.floor((totalInflowUsdc * percentage * UNITS) / 100));
  return {
    walletAddress,
    usdcBalance: balance,
    inflows,
    totalInflowUsdc,
    recommendation:
      amountBaseUnits > 0n
        ? { instruction: 'deposit_liquidity', percentage, amountUsdc: Number(amountBaseUnits) / UNITS, amountBaseUnits: amountBaseUnits.toString() }
        : null,
  };
}
