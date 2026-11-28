import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { CountryCode } from '../config/countries';

export interface CreditEvaluation {
  score: number;
  riskLevel: 'BAJO' | 'MEDIO' | 'ALTO' | 'RECHAZADO';
  maxApprovedUsdc: number;
  countryCode: CountryCode;
  bcraStatus: number;
  arcaCategory?: string;
  reasoning: string;
  verificationHash: string;
  timestamp: number;
  expiryTs: number;
  signature: string;
}

export interface EvaluateCreditRequest {
  countryCode: CountryCode;
  taxId: string;
  /** País emisor del documento (solo GLOBAL). */
  documentCountry?: string;
  kycToken?: string;
  walletAddress: string;
  requestedAmount: number;
  consentAccepted: boolean;
  pdfFile?: File | null;
}

@Injectable({ providedIn: 'root' })
export class AiAgentService {
  private http = inject(HttpClient);

  evaluateCredit(req: EvaluateCreditRequest): Promise<CreditEvaluation> {
    const form = new FormData();
    form.append('countryCode', req.countryCode);
    form.append('taxId', req.taxId);
    if (req.documentCountry) form.append('documentCountry', req.documentCountry);
    if (req.kycToken) form.append('kycToken', req.kycToken);
    form.append('walletAddress', req.walletAddress);
    form.append('requestedAmount', String(req.requestedAmount));
    form.append('consentAccepted', String(req.consentAccepted));
    if (req.pdfFile) form.append('pdfFile', req.pdfFile);
    return firstValueFrom(this.http.post<CreditEvaluation>(`${environment.apiUrl}/evaluate-credit`, form));
  }

  async agentPublicKey(): Promise<string> {
    const res = await firstValueFrom(this.http.get<{ agentPublicKey: string }>(`${environment.apiUrl}/agent`));
    return res.agentPublicKey;
  }
}
