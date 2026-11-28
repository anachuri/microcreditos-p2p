import { env } from '../config/env.js';
import type { CreditEvaluation, EvaluateCreditInput, RiskLevel } from '../types/credit.types.js';
import { verificationHash } from '../utils/hash.js';
import { parseArcaPdf } from './arca-pdf.service.js';
import { getBcraReport } from './bcra.service.js';
import { explainScore } from './llm.service.js';
import { getOnchainActivity } from './onchain.service.js';
import { buildAgentMessage, signMessage } from './signer.service.js';

const USDC_DECIMALS = 6;
const BASE_LIMIT_USDC = 100;
const ARCA_LIMIT_USDC = 500;
/** Debe coincidir con ONBOARDING_CAP del programa. */
const ONBOARDING_CAP_USDC = 50;

/** Límite on-chain (sección 8.1): sin ahorro 50 USDC; con ahorro, multiplicador por score. */
export function onchainCreditLimitUsdc(score: number, savingsUsdc: number): number {
  if (savingsUsdc <= 0) return ONBOARDING_CAP_USDC;
  const multiplier = score >= 90 ? 2.5 : score >= 75 ? 1.8 : score >= 60 ? 1.2 : 0;
  return Math.floor(savingsUsdc * multiplier * 1_000_000) / 1_000_000;
}

export async function evaluateCredit(input: EvaluateCreditInput): Promise<CreditEvaluation> {
  const [bcra, onchain, arca] = await Promise.all([
    getBcraReport(input.cuit),
    getOnchainActivity(input.walletAddress),
    input.arcaPdf ? parseArcaPdf(input.arcaPdf) : Promise.resolve(undefined),
  ]);

  let score: number;
  let maxApprovedUsdc: number;
  if (bcra.situacion >= 3 || bcra.chequesRechazados > 0) {
    score = 30 - Math.min(bcra.situacion * 3, 20);
    maxApprovedUsdc = 0;
  } else {
    score = bcra.situacion === 1 ? 65 : 55;
    score += Math.min(onchain.txCount / 10, 10);
    maxApprovedUsdc = BASE_LIMIT_USDC;
    if (arca?.categoria) {
      score += 10;
      maxApprovedUsdc = ARCA_LIMIT_USDC;
    }
  }
  score = Math.round(Math.max(0, Math.min(100, score)));
  maxApprovedUsdc = Math.min(
    maxApprovedUsdc,
    input.requestedAmountUsdc,
    onchainCreditLimitUsdc(score, onchain.availableSavingsUsdc),
  );

  const timestamp = Math.floor(Date.now() / 1000);
  const expiryTs = timestamp + env.AUTHORIZATION_TTL_SECONDS;
  const hash = verificationHash(input.cuit, score, timestamp);
  const amountBaseUnits = BigInt(Math.floor(maxApprovedUsdc * 10 ** USDC_DECIMALS));
  const signature = signMessage(buildAgentMessage(input.walletAddress, amountBaseUnits, score, hash, expiryTs));

  const fallbackReasoning = `Situación ${bcra.situacion} en BCRA, ${onchain.txCount} transacciones on-chain${arca?.categoria ? `, categoría ${arca.categoria} de Monotributo` : ''}.`;
  const reasoning = await explainScore(
    { bcraSituacion: bcra.situacion, chequesRechazados: bcra.chequesRechazados, arcaCategoria: arca?.categoria, onchainTx: onchain.txCount, score },
    fallbackReasoning,
  );

  return {
    score,
    riskLevel: riskLevel(score),
    maxApprovedUsdc,
    bcraStatus: bcra.situacion,
    arcaCategory: arca?.categoria,
    reasoning,
    verificationHash: `0x${hash.toString('hex')}`,
    timestamp,
    expiryTs,
    signature,
  };
}

function riskLevel(score: number): RiskLevel {
  if (score < 40) return 'RECHAZADO';
  if (score < 60) return 'ALTO';
  if (score < 75) return 'MEDIO';
  return 'BAJO';
}
