/** Replica constants.rs::collateral_multiplier_bps y ONBOARDING_CAP del programa. */
export const ONBOARDING_CAP_USDC = 50;

export const CREDIT_TIERS = [
  { minScore: 90, multiplier: 2.5 },
  { minScore: 75, multiplier: 1.8 },
  { minScore: 60, multiplier: 1.2 },
] as const;

export function creditLimitUsdc(savingsUsdc: number, multiplier: number): number {
  if (savingsUsdc <= 0) return ONBOARDING_CAP_USDC;
  // Enteros como el programa (unidades base × bps) para evitar 3 × 1.2 = 3.5999…
  const units = Math.round(savingsUsdc * 1_000_000);
  return Math.floor((units * Math.round(multiplier * 10_000)) / 10_000) / 1_000_000;
}
