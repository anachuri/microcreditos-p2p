import { env } from '../config/env.js';
import type { CreditEvaluation, EvaluateCreditInput, OnchainActivity, RiskLevel } from '../types/credit.types.js';
import { verificationHash } from '../utils/hash.js';
import { parseArcaPdf } from './arca-pdf.service.js';
import { getBcraReport } from './bcra.service.js';
import { explainScore } from './llm.service.js';
import { getOnchainActivity } from './onchain.service.js';
import { buildAgentMessage, signMessage } from './signer.service.js';

const USDC_DECIMALS = 6;
const BASE_LIMIT_USDC = 100;
const FISCAL_DOC_LIMIT_USDC = 500;
/** Debe coincidir con ONBOARDING_CAP del programa (unidades base). */
const ONBOARDING_CAP_UNITS = 50_000_000n;
const UNITS_PER_USDC = 10 ** USDC_DECIMALS;

const COUNTRY_NAMES: Record<EvaluateCreditInput['countryCode'], string> = {
  AR: 'Argentina',
  MX: 'México',
  BR: 'Brasil',
  CO: 'Colombia',
  BO: 'Bolivia',
  GLOBAL: 'Freelancer global',
};

/** Replica los límites de request_loan (sección 8.1) en unidades base. */
export function onchainCreditLimitUnits(score: number, savingsUnits: bigint, maxUnsecuredUnits: bigint): bigint {
  const multiplierBps = score >= 90 ? 25_000n : score >= 75 ? 18_000n : score >= 60 ? 12_000n : 0n;
  const creditLimit = savingsUnits === 0n ? ONBOARDING_CAP_UNITS : (savingsUnits * multiplierBps) / 10_000n;
  const unsecuredLimit = savingsUnits + maxUnsecuredUnits;
  return creditLimit < unsecuredLimit ? creditLimit : unsecuredLimit;
}

export async function evaluateCredit(input: EvaluateCreditInput): Promise<CreditEvaluation> {
  const partial =
    input.countryCode === 'AR' ? await scoreArgentina(input) : await scoreInternational(input);

  const score = Math.round(Math.max(0, Math.min(100, partial.score)));
  const scoreLimitUnits = BigInt(
    Math.floor(Math.min(partial.maxApprovedUsdc, input.requestedAmount) * UNITS_PER_USDC),
  );
  const onchainLimitUnits = onchainCreditLimitUnits(
    score,
    partial.onchain.availableSavingsUnits,
    partial.onchain.maxUnsecuredUnits,
  );
  const amountBaseUnits = scoreLimitUnits < onchainLimitUnits ? scoreLimitUnits : onchainLimitUnits;
  const maxApprovedUsdc = Number(amountBaseUnits) / UNITS_PER_USDC;

  const timestamp = Math.floor(Date.now() / 1000);
  const expiryTs = timestamp + env.AUTHORIZATION_TTL_SECONDS;
  const hash = verificationHash(`${input.countryCode}:${input.taxId}`, score, timestamp);
  const signature = signMessage(buildAgentMessage(input.walletAddress, amountBaseUnits, score, hash, expiryTs));

  const reasoning = await explainScore(partial.llmFacts, partial.fallbackReasoning);

  return {
    score,
    riskLevel: riskLevel(score),
    maxApprovedUsdc,
    countryCode: input.countryCode,
    bcraStatus: partial.bcraStatus,
    arcaCategory: partial.arcaCategory,
    reasoning,
    verificationHash: `0x${hash.toString('hex')}`,
    timestamp,
    expiryTs,
    signature,
  };
}

interface ScorePartial {
  score: number;
  maxApprovedUsdc: number;
  bcraStatus: number;
  arcaCategory?: string;
  onchain: OnchainActivity;
  llmFacts: Record<string, unknown>;
  fallbackReasoning: string;
}

/** Argentina: BCRA Central de Deudores en vivo + Constancia ARCA + actividad on-chain. */
async function scoreArgentina(input: EvaluateCreditInput): Promise<ScorePartial> {
  const [bcra, onchain, arca] = await Promise.all([
    getBcraReport(input.taxId),
    getOnchainActivity(input.walletAddress),
    input.fiscalPdf ? parseArcaPdf(input.fiscalPdf) : Promise.resolve(undefined),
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
      maxApprovedUsdc = FISCAL_DOC_LIMIT_USDC;
    }
  }

  return {
    score,
    maxApprovedUsdc,
    bcraStatus: bcra.situacion,
    arcaCategory: arca?.categoria,
    onchain,
    llmFacts: {
      pais: 'Argentina',
      bcraSituacion: bcra.situacion,
      chequesRechazados: bcra.chequesRechazados,
      arcaCategoria: arca?.categoria,
      onchainTx: onchain.txCount,
      score,
    },
    fallbackReasoning: `Situación ${bcra.situacion} en BCRA, ${onchain.txCount} transacciones on-chain${arca?.categoria ? `, categoría ${arca.categoria} de Monotributo` : ''}.`,
  };
}

/** MX / BR / CO / BO / Global: sin buró local en vivo; scoring por actividad on-chain + documento fiscal. */
async function scoreInternational(input: EvaluateCreditInput): Promise<ScorePartial> {
  const onchain = await getOnchainActivity(input.walletAddress);
  const hasFiscalDoc = Boolean(input.fiscalPdf?.length);
  const walletAgeDays = onchain.firstTxTimestamp ? (Date.now() / 1000 - onchain.firstTxTimestamp) / 86_400 : 0;

  let score = 45;
  score += Math.min(onchain.txCount / 10, 15);
  if (walletAgeDays > 90) score += 10;
  if (onchain.availableSavingsUnits > 0n) score += 5;
  if (hasFiscalDoc) score += 15;

  const maxApprovedUsdc = hasFiscalDoc ? FISCAL_DOC_LIMIT_USDC : BASE_LIMIT_USDC;
  const pais = COUNTRY_NAMES[input.countryCode];

  return {
    score,
    maxApprovedUsdc,
    bcraStatus: 0,
    onchain,
    llmFacts: {
      pais,
      documentoFiscal: hasFiscalDoc,
      onchainTx: onchain.txCount,
      antiguedadWalletDias: Math.floor(walletAgeDays),
      ahorroEnTesoreria: onchain.availableSavingsUnits > 0n,
      score,
    },
    fallbackReasoning: `${pais}: ${onchain.txCount} transacciones on-chain${walletAgeDays > 90 ? ', billetera con más de 90 días de antigüedad' : ''}${hasFiscalDoc ? ', documento fiscal adjunto' : ''}${onchain.availableSavingsUnits > 0n ? ', ahorro activo en la Tesorería' : ''}.`,
  };
}

function riskLevel(score: number): RiskLevel {
  if (score < 40) return 'RECHAZADO';
  if (score < 60) return 'ALTO';
  if (score < 75) return 'MEDIO';
  return 'BAJO';
}
