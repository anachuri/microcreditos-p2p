export type TreasuryRuleType = 'PERCENTAGE_ON_INFLOW' | 'RECURRING_TARGET' | 'AUTO_REPAY_SURPLUS';

export interface ParsedIntent {
  ruleType: TreasuryRuleType;
  percentage?: number;
  recurringAmountUsdc?: number;
  frequency?: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  targetAmountUsdc?: number;
}

export interface TreasuryRule {
  ruleType: TreasuryRuleType;
  percentage?: number;
  recurringAmountUsdc?: number;
  frequency?: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  targetAmountUsdc?: number;
  estimatedMonthlyYieldUsdc: number;
  creditLimitUnlockedUsdc: number;
  aiSummary: string;
}

export interface InflowEvent {
  signature: string;
  blockTime?: number;
  amountUsdc: number;
}

export interface InflowCheck {
  walletAddress: string;
  usdcBalance: number;
  inflows: InflowEvent[];
  totalInflowUsdc: number;
  recommendation: null | {
    instruction: 'deposit_liquidity';
    percentage: number;
    amountUsdc: number;
    amountBaseUnits: string;
  };
}
