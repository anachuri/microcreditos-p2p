/** Replica constants.rs::collateral_multiplier_bps y ONBOARDING_CAP del programa. */
export const ONBOARDING_CAP_USDC = 50;

export const CREDIT_TIERS = [
  { minScore: 90, multiplier: 2.5 },
  { minScore: 75, multiplier: 1.8 },
  { minScore: 60, multiplier: 1.2 },
] as const;

export function creditLimitUsdc(savingsUsdc: number, multiplier: number): number {
  return savingsUsdc > 0 ? Math.floor(savingsUsdc * multiplier * 100) / 100 : ONBOARDING_CAP_USDC;
}
