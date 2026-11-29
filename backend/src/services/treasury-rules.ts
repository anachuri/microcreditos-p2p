import type { ParsedIntent, TreasuryRule } from '../types/treasury.types.js';

const MAX_MULTIPLIER = 2.5;
const ONBOARDING_CAP_USDC = 50;
const PERIODS_PER_MONTH = { DAILY: 30, WEEKLY: 4.33, MONTHLY: 1 } as const;
export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Fallback sin LLM: reconoce porcentajes, montos y frecuencia en español, inglés y portugués. */
export function parseIntentHeuristic(rule: string): ParsedIntent {
  const text = rule.toLowerCase();
  const pct = text.match(/(\d+(?:[.,]\d+)?)\s*%/);
  const amount = text.match(/\$?\s*(\d+(?:[.,]\d+)?)\s*(?:usdc|usd|d[oó]lares|dollars)?/);
  const frequency = /semana|week/.test(text) ? 'WEEKLY' : /d[ií]a|di[aá]ri|\bday|daily/.test(text) ? 'DAILY' : /\bm[eê]s|mensal|month/.test(text) ? 'MONTHLY' : undefined;
  const num = (m: RegExpMatchArray | null) => (m ? Number(m[1].replace(',', '.')) : undefined);

  if (/cuota|parcela|installment|pagar|repag|\bpay\b|auto-?pay/.test(text) && /rendimiento|rendimento|excedente|sobrante|inter[eé]s|juros|yield|surplus|interest/.test(text) && !frequency) {
    return { ruleType: 'AUTO_REPAY_SURPLUS', percentage: num(pct) };
  }
  if (pct) return { ruleType: 'PERCENTAGE_ON_INFLOW', percentage: num(pct) };
  const goal = /meta|objetivo|juntar|goal|target/.test(text);
  const recurring = /\b(?:per|every|each|cada|por|al|ao|a)\s+(?:semana|week|d[ií]a|day|m[eê]s|month)|semanal|mensual|mensal|weekly|monthly|daily|di[aá]ri/.test(text);
  if (goal && !recurring) return { ruleType: 'RECURRING_TARGET', targetAmountUsdc: num(amount) };
  if (frequency) return { ruleType: 'RECURRING_TARGET', recurringAmountUsdc: num(amount), frequency };
  if (goal) return { ruleType: 'RECURRING_TARGET', targetAmountUsdc: num(amount) };
  return { ruleType: 'AUTO_REPAY_SURPLUS' };
}

/** Calcula rendimiento y línea de crédito con la tasa del pool (por ciclo de 30 días) y el multiplicador máximo 2.5x. */
export function buildRule(intent: ParsedIntent, balanceUsdc: number, savingsUsdc: number, interestBps: number): TreasuryRule {
  const monthlyRate = interestBps / 10_000;
  let monthlySavings: number;
  switch (intent.ruleType) {
    case 'PERCENTAGE_ON_INFLOW':
      monthlySavings = (balanceUsdc * (intent.percentage ?? 20)) / 100;
      break;
    case 'RECURRING_TARGET':
      monthlySavings = intent.recurringAmountUsdc
        ? intent.recurringAmountUsdc * PERIODS_PER_MONTH[intent.frequency ?? 'MONTHLY']
        : intent.targetAmountUsdc ?? 0;
      break;
    default:
      monthlySavings = 0;
  }
  const projectedSavings = savingsUsdc + monthlySavings;
  const target = intent.targetAmountUsdc ?? (intent.ruleType === 'AUTO_REPAY_SURPLUS' ? undefined : round2(projectedSavings));
  const estimatedMonthlyYieldUsdc = round2(projectedSavings * monthlyRate);
  const creditLimitUnlockedUsdc = round2(projectedSavings > 0 ? projectedSavings * MAX_MULTIPLIER : ONBOARDING_CAP_USDC);
  const ratePct = round2(monthlyRate * 100);

  const summaries = {
    PERCENTAGE_ON_INFLOW: `Regla activa: separaremos el ${intent.percentage ?? 20}% de cada cobro en USDC hacia el pool de Neoplus (${ratePct}% por ciclo de 30 días)`,
    RECURRING_TARGET: intent.recurringAmountUsdc
      ? `Regla activa: ahorraremos ${intent.recurringAmountUsdc} USDC ${intent.frequency === 'WEEKLY' ? 'por semana' : intent.frequency === 'DAILY' ? 'por día' : 'por mes'} en el pool de Neoplus (${ratePct}% por ciclo)`
      : `Regla activa: juntaremos ${target ?? 0} USDC en el pool de Neoplus (${ratePct}% por ciclo)`,
    AUTO_REPAY_SURPLUS: `Regla activa: el rendimiento de tu ahorro en el pool (${ratePct}% por ciclo) se usará para pagar tu cuota`,
  };

  return {
    ruleType: intent.ruleType,
    percentage: intent.percentage,
    recurringAmountUsdc: intent.recurringAmountUsdc,
    frequency: intent.frequency,
    targetAmountUsdc: target,
    estimatedMonthlyYieldUsdc,
    creditLimitUnlockedUsdc,
    aiSummary: `${summaries[intent.ruleType]}, desbloqueando hasta ${creditLimitUnlockedUsdc} USDC en línea de crédito con score 90+.`,
  };
}
