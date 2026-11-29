import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/env.js', () => ({ env: { BCRA_CACHE_TTL_SECONDS: 60, USDC_MINT: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU' } }));
vi.mock('../src/services/onchain.service.js', () => ({}));
vi.mock('../src/services/llm.service.js', () => ({}));

const { buildRule, parseIntentHeuristic } = await import('../src/services/treasury-rules.js');
const { countChequesImpagos } = await import('../src/services/bcra.service.js');

describe('parseIntentHeuristic', () => {
  it('detecta porcentaje sobre cobros', () => {
    expect(parseIntentHeuristic('Guardá el 20% de cada cobro en USDC y ponelo a rendir')).toEqual({ ruleType: 'PERCENTAGE_ON_INFLOW', percentage: 20 });
  });
  it('detecta ahorro recurrente semanal', () => {
    expect(parseIntentHeuristic('Ahorrá 25 USDC por semana y usá el rendimiento para pagar mi cuota')).toMatchObject({
      ruleType: 'RECURRING_TARGET',
      recurringAmountUsdc: 25,
      frequency: 'WEEKLY',
    });
  });
  it('detecta auto-pago con rendimiento', () => {
    expect(parseIntentHeuristic('Auto-pagar cuota con rendimiento').ruleType).toBe('AUTO_REPAY_SURPLUS');
  });
  it('detecta meta', () => {
    expect(parseIntentHeuristic('Meta $200 USDC para stock')).toEqual({ ruleType: 'RECURRING_TARGET', targetAmountUsdc: 200 });
  });
  it('entiende las sugerencias en inglés y portugués', () => {
    expect(parseIntentHeuristic('Save 15% of my income')).toEqual({ ruleType: 'PERCENTAGE_ON_INFLOW', percentage: 15 });
    expect(parseIntentHeuristic('Goal $200 USDC for stock')).toEqual({ ruleType: 'RECURRING_TARGET', targetAmountUsdc: 200 });
    expect(parseIntentHeuristic('Auto-pay installment with yield').ruleType).toBe('AUTO_REPAY_SURPLUS');
    expect(parseIntentHeuristic('Meta $200 USDC para estoque')).toEqual({ ruleType: 'RECURRING_TARGET', targetAmountUsdc: 200 });
    expect(parseIntentHeuristic('Pagar parcela automaticamente com o rendimento').ruleType).toBe('AUTO_REPAY_SURPLUS');
    expect(parseIntentHeuristic('Save 10 USDC per week')).toMatchObject({ ruleType: 'RECURRING_TARGET', recurringAmountUsdc: 10, frequency: 'WEEKLY' });
    expect(parseIntentHeuristic('Poupar 30 USDC por mês')).toMatchObject({ ruleType: 'RECURRING_TARGET', recurringAmountUsdc: 30, frequency: 'MONTHLY' });
    expect(parseIntentHeuristic('Poupança diária de 10 USDC')).toMatchObject({ ruleType: 'RECURRING_TARGET', recurringAmountUsdc: 10, frequency: 'DAILY' });
    expect(parseIntentHeuristic('Save 20% of every payment and earn interest')).toEqual({ ruleType: 'PERCENTAGE_ON_INFLOW', percentage: 20 });
    expect(parseIntentHeuristic('Goal $200 USDC for stock next week')).toEqual({ ruleType: 'RECURRING_TARGET', targetAmountUsdc: 200 });
    expect(parseIntentHeuristic('Juntar 10 USDC por semana')).toMatchObject({ ruleType: 'RECURRING_TARGET', recurringAmountUsdc: 10, frequency: 'WEEKLY' });
  });
});

describe('buildRule', () => {
  it('calcula rendimiento y línea de crédito', () => {
    const rule = buildRule({ ruleType: 'PERCENTAGE_ON_INFLOW', percentage: 20 }, 1000, 0, 500);
    expect(rule.estimatedMonthlyYieldUsdc).toBe(10);
    expect(rule.creditLimitUnlockedUsdc).toBe(500);
    expect(rule.aiSummary).toContain('20%');
  });
});

describe('countChequesImpagos', () => {
  it('cuenta solo cheques sin fecha de pago', () => {
    const json = {
      results: {
        causales: [
          { causal: 'SIN FONDOS', entidades: [{ entidad: 11, detalle: [{ nroCheque: 1, fechaPago: null }, { nroCheque: 2, fechaPago: '2024-01-10' }] }] },
          { causal: 'DEFECTOS FORMALES', entidades: [{ entidad: 7, detalle: [{ nroCheque: 3 }] }] },
        ],
      },
    };
    expect(countChequesImpagos(json)).toBe(2);
    expect(countChequesImpagos({})).toBe(0);
  });
});
