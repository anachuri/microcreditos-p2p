import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export type TreasuryRuleType = 'PERCENTAGE_ON_INFLOW' | 'RECURRING_TARGET' | 'AUTO_REPAY_SURPLUS';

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

export interface InflowCheck {
  walletAddress: string;
  usdcBalance: number;
  inflows: { signature: string; blockTime?: number; amountUsdc: number }[];
  totalInflowUsdc: number;
  recommendation: null | { instruction: 'deposit_liquidity'; percentage: number; amountUsdc: number; amountBaseUnits: string };
}

@Injectable({ providedIn: 'root' })
export class TreasuryService {
  private http = inject(HttpClient);

  parseRule(body: { walletAddress: string; naturalLanguageRule: string; currentUsdcBalance: number }): Promise<TreasuryRule> {
    return firstValueFrom(this.http.post<TreasuryRule>(`${environment.apiUrl}/treasury/parse-rule`, body));
  }

  checkInflow(walletAddress: string, percentage: number, sinceTs?: number): Promise<InflowCheck> {
    const params: Record<string, string> = { percentage: String(percentage) };
    if (sinceTs) params['since'] = String(sinceTs);
    return firstValueFrom(this.http.get<InflowCheck>(`${environment.apiUrl}/treasury/check-inflow/${walletAddress}`, { params }));
  }
}
