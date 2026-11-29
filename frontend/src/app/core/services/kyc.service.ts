import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export type CountryCode = 'AR' | 'BO' | 'MX' | 'BR' | 'CO' | 'GLOBAL';
export type DocumentType = 'NATIONAL_ID' | 'PASSPORT' | 'DRIVERS_LICENSE';

export interface KycSession {
  sessionId: string;
  provider: string;
  demoMode: boolean;
  verificationUrl?: string;
}

export interface KycApproval {
  verified: true;
  verificationHash: string;
  kycToken: string;
  binding: 'created' | 'exists';
}

export interface DemoKycResult {
  status: 'APPROVED' | 'DECLINED';
  livenessScore: number;
  document: { type: DocumentType; country: string; number: string; firstName?: string; lastName?: string; dateOfBirth?: string };
  legalRepresentativeOf?: string[];
}

@Injectable({ providedIn: 'root' })
export class KycService {
  private http = inject(HttpClient);

  startSession(body: { walletAddress: string; countryCode: CountryCode; taxId: string; documentCountry?: string }): Promise<KycSession> {
    return firstValueFrom(this.http.post<KycSession>(`${environment.apiUrl}/kyc/start-session`, body));
  }

  /** Simulador KYC_DEMO_MODE: envía el resultado del escaneo + selfie al webhook. */
  completeDemo(sessionId: string, result: DemoKycResult): Promise<KycApproval> {
    return firstValueFrom(
      this.http.post<KycApproval>(`${environment.apiUrl}/kyc/verify-webhook`, { sessionId, result }, { headers: { 'x-kyc-demo': 'true' } }),
    );
  }

  tokenKey(wallet: string, country: CountryCode, taxId: string): string {
    return `neoplus:kyc:${wallet}:${country}:${taxId.toUpperCase().replace(/[^A-Z0-9]/g, '')}`;
  }
}
