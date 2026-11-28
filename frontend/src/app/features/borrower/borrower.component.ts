import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AiAgentService, CreditEvaluation } from '../../core/services/ai-agent.service';
import { SolanaProgramService } from '../../core/services/solana-program.service';
import { WalletService } from '../../core/services/wallet.service';

@Component({
  selector: 'app-borrower',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './borrower.component.html',
})
export class BorrowerComponent {
  readonly wallet = inject(WalletService);
  private agent = inject(AiAgentService);
  private program = inject(SolanaProgramService);

  cuit = '';
  requestedAmount = 100;
  consent = false;
  arcaPdf: File | null = null;

  readonly evaluation = signal<CreditEvaluation | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  onFile(event: Event) {
    this.arcaPdf = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  async analyze() {
    const pk = this.wallet.publicKey();
    if (!pk) return this.error.set('Conectá tu wallet primero');
    await this.guard(async () => {
      this.evaluation.set(
        await this.agent.evaluateCredit({
          cuit: this.cuit,
          walletAddress: pk.toBase58(),
          requestedAmountUsdc: this.requestedAmount,
          consentAccepted: this.consent,
          arcaPdf: this.arcaPdf,
        }),
      );
    });
  }

  async requestLoan() {
    const evaluation = this.evaluation();
    if (!evaluation) return;
    await this.guard(async () => {
      await this.program.requestLoan(evaluation, await this.agent.agentPublicKey());
    });
  }

  async repay() {
    await this.guard(() => this.program.repayLoan().then(() => undefined));
  }

  private async guard(fn: () => Promise<void>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await fn();
    } catch (e: any) {
      this.error.set(e?.error?.error ?? e?.message ?? 'Error');
    } finally {
      this.busy.set(false);
    }
  }
}
