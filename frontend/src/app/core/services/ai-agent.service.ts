import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface CreditEvaluation {
  score: number;
  riskLevel: 'BAJO' | 'MEDIO' | 'ALTO' | 'RECHAZADO';
  maxApprovedUsdc: number;
  bcraStatus: number;
  arcaCategory?: string;
  reasoning: string;
  verificationHash: string;
  timestamp: number;
  expiryTs: number;
  signature: string;
}

export interface EvaluateCreditRequest {
  cuit: string;
  countryCode?: string;
  documentCountry?: string;
  kycToken?: string;
  walletAddress: string;
  requestedAmountUsdc: number;
  consentAccepted: boolean;
  arcaPdf?: File | null;
}

@Injectable({ providedIn: 'root' })
export class AiAgentService {
  private http = inject(HttpClient);

  evaluateCredit(req: EvaluateCreditRequest): Promise<CreditEvaluation> {
    const form = new FormData();
    form.append('cuit', req.cuit);
    form.append('taxId', req.cuit);
    if (req.countryCode) form.append('countryCode', req.countryCode);
    if (req.documentCountry) form.append('documentCountry', req.documentCountry);
    if (req.kycToken) form.append('kycToken', req.kycToken);
    form.append('walletAddress', req.walletAddress);
    form.append('requestedAmountUsdc', String(req.requestedAmountUsdc));
    form.append('consentAccepted', String(req.consentAccepted));
    if (req.arcaPdf) form.append('arcaPdf', req.arcaPdf);
    return firstValueFrom(this.http.post<CreditEvaluation>(`${environment.apiUrl}/evaluate-credit`, form));
  }

  async agentPublicKey(): Promise<string> {
    const res = await firstValueFrom(this.http.get<{ agentPublicKey: string }>(`${environment.apiUrl}/agent`));
    return res.agentPublicKey;
  }
}
