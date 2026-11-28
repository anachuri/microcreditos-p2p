import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/env.js', () => ({ env: { AUTHORIZATION_TTL_SECONDS: 600, BCRA_CACHE_TTL_SECONDS: 60 } }));
vi.mock('../src/services/signer.service.js', () => ({}));
vi.mock('../src/services/onchain.service.js', () => ({}));
vi.mock('../src/services/llm.service.js', () => ({}));
vi.mock('../src/services/bcra.service.js', () => ({}));
vi.mock('../src/services/arca-pdf.service.js', () => ({}));

const { onchainCreditLimitUsdc } = await import('../src/services/scoring.service.js');

describe('onchainCreditLimitUsdc', () => {
  it('sin ahorro aplica el tope de onboarding', () => {
    expect(onchainCreditLimitUsdc(95, 0)).toBe(50);
  });

  it('aplica el multiplicador por score sobre el ahorro', () => {
    expect(onchainCreditLimitUsdc(70, 100)).toBe(120);
    expect(onchainCreditLimitUsdc(80, 100)).toBe(180);
    expect(onchainCreditLimitUsdc(92, 100)).toBe(250);
  });
});
