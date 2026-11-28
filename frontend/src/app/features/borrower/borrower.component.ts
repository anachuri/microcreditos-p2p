import { DecimalPipe, NgClass } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AiAgentService, CreditEvaluation } from '../../core/services/ai-agent.service';
import { COUNTRIES, CountryCode, countryByCode } from '../../core/config/countries';
import { DemoService } from '../../core/services/demo.service';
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
  private agent = inject(AiAgentService);
  private program = inject(SolanaProgramService);
  private demo = inject(DemoService);

  readonly countries = COUNTRIES;
  country: CountryCode = 'AR';
  taxId = '';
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
  readonly selectedCountry = computed(() => countryByCode(this.country));
  readonly taxIdValid = computed(() => {
    const pattern = this.selectedCountry().taxIdPattern;
    if (!pattern) return true; // GLOBAL: tax ID opcional
    return pattern.test(this.taxId.trim());
  });
  readonly step = computed(() => (this.loanTx() ? 3 : this.evaluation() ? 2 : 1));
  readonly steps = computed(() => [
    { n: 1, title: 'Identidad', desc: `${this.selectedCountry().taxIdLabel} + consentimiento` },
    { n: 2, title: 'Análisis Agente IA', desc: this.selectedCountry().analysisDesc },
    { n: 3, title: 'Desembolso', desc: 'USDC instantáneo a tu billetera' },
  ]);

  constructor() {
    effect(() => {
      const identity = this.demo.consumeIdentity();
      if (identity) {
        this.country = identity.countryCode as CountryCode;
        this.taxId = identity.taxId;
        this.consent = true;
      }
    });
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
    if (!pk) return this.error.set('Conectá tu billetera primero');
    if (!this.taxIdValid()) return this.error.set(`Revisá tu ${this.selectedCountry().taxIdLabel}`);
    this.analyzing.set(true);
    await this.guard(async () => {
      this.evaluation.set(
        await this.agent.evaluateCredit({
          countryCode: this.country,
          taxId: this.taxId.trim(),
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
      this.error.set(e?.error?.error ?? e?.message ?? 'Error inesperado');
    } finally {
      this.busy.set(false);
    }
  }
}
