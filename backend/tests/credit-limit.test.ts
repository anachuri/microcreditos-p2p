import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/env.js', () => ({ env: { AUTHORIZATION_TTL_SECONDS: 600, BCRA_CACHE_TTL_SECONDS: 60 } }));
vi.mock('../src/services/signer.service.js', () => ({}));
vi.mock('../src/services/onchain.service.js', () => ({}));
vi.mock('../src/services/llm.service.js', () => ({}));
vi.mock('../src/services/bcra.service.js', () => ({}));
vi.mock('../src/services/arca-pdf.service.js', () => ({}));

const { onchainCreditLimitUnits } = await import('../src/services/scoring.service.js');
const USDC = (n: number) => BigInt(n * 1_000_000);
const BIG_POOL = USDC(1_000_000);

describe('onchainCreditLimitUnits', () => {
  it('sin ahorro aplica el tope de onboarding', () => {
    expect(onchainCreditLimitUnits(95, 0n, BIG_POOL)).toBe(USDC(50));
  });

  it('aplica el multiplicador por score sobre el ahorro', () => {
    expect(onchainCreditLimitUnits(70, USDC(100), BIG_POOL)).toBe(USDC(120));
    expect(onchainCreditLimitUnits(80, USDC(100), BIG_POOL)).toBe(USDC(180));
    expect(onchainCreditLimitUnits(92, USDC(100), BIG_POOL)).toBe(USDC(250));
  });

  it('respeta el tope descubierto del pool', () => {
    expect(onchainCreditLimitUnits(92, USDC(100), USDC(55))).toBe(USDC(155));
    expect(onchainCreditLimitUnits(92, 0n, USDC(10))).toBe(USDC(10));
  });

  it('opera en unidades base sin perder precisión', () => {
    expect(onchainCreditLimitUnits(70, 6_975_000n, BIG_POOL)).toBe(8_370_000n);
  });
});
