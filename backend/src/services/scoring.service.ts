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
/** Debe coincidir con ONBOARDING_CAP del programa (unidades base). */
const ONBOARDING_CAP_UNITS = 50_000_000n;
const UNITS_PER_USDC = 10 ** USDC_DECIMALS;

/** Replica los límites de request_loan (sección 8.1) en unidades base. */
export function onchainCreditLimitUnits(score: number, savingsUnits: bigint, maxUnsecuredUnits: bigint): bigint {
  const multiplierBps = score >= 90 ? 25_000n : score >= 75 ? 18_000n : score >= 60 ? 12_000n : 0n;
  const creditLimit = savingsUnits === 0n ? ONBOARDING_CAP_UNITS : (savingsUnits * multiplierBps) / 10_000n;
  const unsecuredLimit = savingsUnits + maxUnsecuredUnits;
  return creditLimit < unsecuredLimit ? creditLimit : unsecuredLimit;
}

export async function evaluateCredit(input: EvaluateCreditInput): Promise<CreditEvaluation> {
  const [bcra, onchain, arca] = await Promise.all([
    // La Central de Deudores del BCRA solo aplica a identidades argentinas.
    (input.countryCode ?? 'AR') === 'AR' ? getBcraReport(input.cuit) : Promise.resolve({ situacion: 1, totalDeudaPesos: 0, chequesRechazados: 0, entidades: [], fromCache: false }),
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
  const scoreLimitUnits = BigInt(Math.floor(Math.min(maxApprovedUsdc, input.requestedAmountUsdc) * UNITS_PER_USDC));
  const onchainLimitUnits = onchainCreditLimitUnits(score, onchain.availableSavingsUnits, onchain.maxUnsecuredUnits);
  const amountBaseUnits = scoreLimitUnits < onchainLimitUnits ? scoreLimitUnits : onchainLimitUnits;
  maxApprovedUsdc = Number(amountBaseUnits) / UNITS_PER_USDC;

  const timestamp = Math.floor(Date.now() / 1000);
  const expiryTs = timestamp + env.AUTHORIZATION_TTL_SECONDS;
  const hash = verificationHash(input.cuit, score, timestamp);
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
