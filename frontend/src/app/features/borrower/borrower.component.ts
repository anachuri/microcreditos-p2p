import { DecimalPipe, NgClass } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AiAgentService, CreditEvaluation } from '../../core/services/ai-agent.service';
import { COUNTRIES, CountryCode, countryByCode } from '../../core/config/countries';
import { I18nService } from '../../core/i18n/i18n.service';
import { DemoService } from '../../core/services/demo.service';
import { DocumentType, KycApproval, KycService } from '../../core/services/kyc.service';
import { SolanaProgramService } from '../../core/services/solana-program.service';
import { WalletService } from '../../core/services/wallet.service';
import { environment } from '../../../environments/environment';
import { creditLimitUsdc } from '../../core/utils/credit-limit';

const MAX_MULTIPLIER = 2.5;

@Component({
  selector: 'app-borrower',
  standalone: true,
  imports: [DecimalPipe, FormsModule, NgClass],
  templateUrl: './borrower.component.html',
})
export class BorrowerComponent implements OnInit {
  readonly countryByCode = countryByCode;
  readonly wallet = inject(WalletService);
  readonly t = inject(I18nService).t;
  private agent = inject(AiAgentService);
  private program = inject(SolanaProgramService);
  private demo = inject(DemoService);
  private kyc = inject(KycService);

  readonly countries = COUNTRIES;
  country: CountryCode = 'AR';
  taxId = '';
  documentCountry = '';
  /** Estado del paso 1: la identidad fiscal solo se vincula a la wallet después de KYC + liveness. */
  readonly kycApproval = signal<KycApproval | null>(null);
  readonly kycSessionId = signal<string | null>(null);
  readonly kycBusy = signal(false);
  readonly kycError = signal<string | null>(null);
  demoDoc = { type: 'NATIONAL_ID' as DocumentType, number: '', firstName: '', lastName: '', dateOfBirth: '', liveness: 0.93, legalRep: '' };

  /** CNPJ (BR) o RFC de empresa (MX): el KYC del representante legal debe estar vinculado a la empresa. */
  get needsLegalRep(): boolean {
    const d = this.taxId.replace(/\D/g, '');
    return (this.country === 'BR' && d.length === 14) || (this.country === 'MX' && this.taxId.trim().length === 12);
  }

  countryText(code: CountryCode) {
    return this.t().countries[code];
  }

  /** Textos del país seleccionado en el idioma activo. */
  ct() {
    return this.countryText(this.country);
  }

  /** Sugiere el número de documento a partir del identificador fiscal (útil para la demo). */
  private suggestedDocNumber(): string {
    const d = this.taxId.replace(/\D/g, '');
    switch (this.country) {
      case 'AR': return d.slice(2, 10);
      case 'BO': return d.slice(0, Math.max(0, d.length - 3)) || d;
      case 'CO': return d.length > 6 ? d.slice(0, -1) : d;
      case 'BR': return d.length === 11 ? d : '';
      case 'GLOBAL': return this.taxId.toUpperCase();
      default: return '';
    }
  }

  private identityKey = '';

  onIdentityChange() {
    // Reformatear el mismo identificador (p. ej. agregar guiones) no cambia la identidad.
    const identity = `${this.country}:${this.documentCountry.toUpperCase()}:${this.taxId.toUpperCase().replace(/[^A-Z0-9]/g, '')}`;
    if (identity === this.identityKey) return;
    this.identityKey = identity;
    this.kycApproval.set(null);
    this.kycSessionId.set(null);
    this.kycError.set(null);
    // Una oferta evaluada para otra identidad no debe quedar disponible.
    this.evaluation.set(null);
    const pk = this.wallet.publicKey();
    const key = pk && this.taxId ? this.kyc.tokenKey(pk.toBase58(), this.country, this.taxId) : null;
    const token = key ? localStorage.getItem(key) : null;
    // Token = "<exp>.<mac>": si venció, se descarta y se vuelve a ofrecer la verificación.
    if (key && token && Number(token.split('.')[0]) <= Date.now() / 1000) localStorage.removeItem(key);
    else if (token) this.kycApproval.set({ verified: true, verificationHash: '', kycToken: token, binding: 'exists' });
  }

  async startKyc() {
    const pk = this.wallet.publicKey();
    if (!pk) return this.kycError.set(this.t().common.connectWalletFirst);
    this.evaluation.set(null);
    await this.kycGuard(async () => {
      const session = await this.kyc.startSession({
        walletAddress: pk.toBase58(),
        countryCode: this.country,
        taxId: this.taxId,
        documentCountry: this.country === 'GLOBAL' ? this.documentCountry.toUpperCase() : undefined,
      });
      if (session.verificationUrl) window.open(session.verificationUrl, '_blank');
      this.kycSessionId.set(session.sessionId);
      this.demoDoc.number = this.suggestedDocNumber();
      this.demoDoc.type = this.country === 'GLOBAL' ? 'PASSPORT' : 'NATIONAL_ID';
    });
  }

  async completeDemoKyc(approve: boolean) {
    const pk = this.wallet.publicKey();
    const sessionId = this.kycSessionId();
    if (!pk || !sessionId) return;
    await this.kycGuard(async () => {
      const d = this.demoDoc;
      const approval = await this.kyc.completeDemo(sessionId, {
        status: approve ? 'APPROVED' : 'DECLINED',
        livenessScore: Number(d.liveness),
        document: {
          type: d.type,
          country: this.country === 'GLOBAL' ? this.documentCountry.toUpperCase() : this.country,
          number: d.number,
          firstName: d.firstName || undefined,
          lastName: d.lastName || undefined,
          dateOfBirth: d.dateOfBirth || undefined,
        },
        legalRepresentativeOf: d.legalRep ? [d.legalRep] : undefined,
      });
      localStorage.setItem(this.kyc.tokenKey(pk.toBase58(), this.country, this.taxId), approval.kycToken);
      this.kycApproval.set(approval);
      this.kycSessionId.set(null);
    });
  }

  private async kycGuard(fn: () => Promise<void>) {
    this.kycBusy.set(true);
    this.kycError.set(null);
    try {
      await fn();
    } catch (e: any) {
      this.kycError.set(e?.error?.message ?? e?.error?.error ?? e?.message ?? this.t().borrower.kycError);
    } finally {
      this.kycBusy.set(false);
    }
  }

  requestedAmount = 100;
  consent = false;
  fiscalPdf: File | null = null;

  readonly evaluation = signal<CreditEvaluation | null>(null);
  readonly busy = signal(false);
  readonly analyzing = signal(false);
  readonly error = signal<string | null>(null);
  readonly loanTx = signal<string | null>(null);
  readonly savings = signal({ deposited: 0, locked: 0 });
  readonly interestRateBps = signal(500);

  /** Igual que request_loan: 50 USDC sin ahorro, o hasta 2.5x del ahorro libre con score 90+. */
  readonly estimatedLimit = computed(() =>
    creditLimitUsdc(Math.max(0, this.savings().deposited - this.savings().locked), MAX_MULTIPLIER),
  );
  readonly gaugeColor = computed(() => {
    const score = this.evaluation()?.score ?? 0;
    if (score >= 75) return '#14F195';
    if (score >= 60) return '#F59E0B';
    return '#F87171';
  });
  selectedCountry() {
    return countryByCode(this.country);
  }
  taxIdValid(): boolean {
    return this.selectedCountry().taxIdPattern.test(this.taxId.trim());
  }
  readonly step = computed(() => (this.loanTx() ? 3 : this.evaluation() ? 2 : 1));
  steps() {
    const s = this.t().borrower.steps;
    return [
      { n: 1, title: s.identity, desc: s.identityDesc(this.ct().taxIdLabel) },
      { n: 2, title: s.analysis, desc: this.ct().analysisDesc },
      { n: 3, title: s.disbursement, desc: s.disbursementDesc },
    ];
  }

  constructor() {
    effect(() => {
      const identity = this.demo.consumeIdentity();
      if (identity) {
        this.country = identity.countryCode as CountryCode;
        this.taxId = identity.taxId;
        this.consent = true;
        this.onIdentityChange();
      }
    }, { allowSignalWrites: true });
  }

  async ngOnInit() {
    const metrics = await this.program.fetchPoolMetrics();
    if (metrics) this.interestRateBps.set(metrics.interestRateBps);
    this.savings.set(await this.program.fetchUserSavings());
  }

  explorerUrl(sig: string): string {
    return `https://explorer.solana.com/tx/${sig}?cluster=${environment.explorerCluster}`;
  }

  onFile(event: Event) {
    this.fiscalPdf = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  async analyze() {
    const pk = this.wallet.publicKey();
    if (!pk) return this.error.set(this.t().common.connectWalletFirst);
    if (!this.taxIdValid()) return this.error.set(this.t().borrower.checkTaxId(this.ct().taxIdLabel));
    this.analyzing.set(true);
    await this.guard(async () => {
      this.evaluation.set(
        await this.agent.evaluateCredit({
          countryCode: this.country,
          taxId: this.taxId.trim(),
          documentCountry: this.country === 'GLOBAL' ? this.documentCountry.toUpperCase() : undefined,
          kycToken: this.kycApproval()?.kycToken,
          walletAddress: pk.toBase58(),
          requestedAmount: this.requestedAmount,
          consentAccepted: this.consent,
          pdfFile: this.fiscalPdf,
        }),
      );
    });
    this.analyzing.set(false);
  }

  async requestLoan() {
    const evaluation = this.evaluation();
    if (!evaluation) return;
    await this.guard(async () => {
      const sig = await this.program.requestLoan(evaluation, await this.agent.agentPublicKey());
      this.loanTx.set(sig);
      this.savings.set(await this.program.fetchUserSavings());
    });
  }

  async repay() {
    await this.guard(async () => {
      await this.program.repayLoan();
      this.savings.set(await this.program.fetchUserSavings());
    });
  }

  private async guard(fn: () => Promise<void>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await fn();
    } catch (e: any) {
      this.error.set(e?.error?.message ?? e?.error?.error ?? e?.message ?? this.t().common.unexpectedError);
    } finally {
      this.busy.set(false);
    }
  }
}
