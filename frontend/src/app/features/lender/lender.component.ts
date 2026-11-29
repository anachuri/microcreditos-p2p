import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../core/i18n/i18n.service';
import { SolanaProgramService } from '../../core/services/solana-program.service';
import { TreasuryRule, TreasuryService } from '../../core/services/treasury.service';
import { WalletService } from '../../core/services/wallet.service';
import { CREDIT_TIERS, creditLimitUsdc } from '../../core/utils/credit-limit';
import { environment } from '../../../environments/environment';

interface ExecutionResult {
  source: 'on-chain' | 'simulado';
  inflowUsdc: number;
  depositedUsdc: number;
}

@Component({
  selector: 'app-lender',
  standalone: true,
  imports: [DecimalPipe, FormsModule],
  template: `
    <section class="glass-card relative p-6">
      <div class="glow-mint opacity-20"></div>
      <div class="mb-5 flex items-center justify-between">
        <div>
          <h2 class="text-lg font-semibold">{{ t().lender.title }}</h2>
          <p class="text-xs text-slate-500">{{ t().lender.subtitle }}</p>
        </div>
        <span class="rounded-full bg-mint/10 px-3 py-1 text-xs font-semibold text-mint">{{ t().lender.badge }}</span>
      </div>

      <!-- Ahorro & rendimiento -->
      <div class="mb-5 grid grid-cols-2 gap-3">
        <div class="glass-card-inner p-4">
          <p class="text-xs text-slate-500">{{ t().lender.wallet }}</p>
          <p class="text-xl font-bold">{{ wallet.usdcBalance() | number: '1.0-2' }} <span class="text-xs font-normal text-slate-500">USDC</span></p>
        </div>
        <div class="glass-card-inner p-4">
          <p class="text-xs text-slate-500">{{ t().lender.savings }}</p>
          <p class="text-xl font-bold text-mint">{{ savings().depositedUsdc | number: '1.0-2' }} <span class="text-xs font-normal text-slate-500">USDC</span></p>
          <p class="mt-1 text-[11px] text-mint/80">{{ t().lender.yield((estimatedYield() | number: '1.2-2') ?? '0', interestRatePct()) }}</p>
        </div>
        <div class="glass-card-inner p-4">
          <p class="text-xs text-slate-500">{{ t().lender.locked }}</p>
          <p class="text-lg font-semibold text-ember">{{ savings().lockedUsdc | number: '1.0-2' }} <span class="text-xs font-normal text-slate-500">USDC</span></p>
        </div>
        <div class="glass-card-inner p-4">
          <p class="text-xs text-slate-500">{{ t().lender.available }}</p>
          <p class="text-lg font-semibold">{{ savings().availableUsdc | number: '1.0-2' }} <span class="text-xs font-normal text-slate-500">USDC</span></p>
        </div>
      </div>

      <div class="glass-card-inner mb-5 p-4">
        <p class="mb-2 text-xs text-slate-500">{{ t().lender.creditLine }}</p>
        <div class="grid grid-cols-3 gap-2 text-center text-sm">
          @for (tier of tiers; track tier.minScore) {
            <div class="rounded-xl bg-white/[0.04] p-2">
              <p class="text-xs text-slate-500">Score {{ tier.minScore }}+ · {{ tier.multiplier }}×</p>
              <p class="font-semibold">{{ limitFor(tier.multiplier) | number: '1.0-2' }} USDC</p>
            </div>
          }
        </div>
      </div>

      <label class="block">
        <span class="label-dark">{{ t().lender.amount }}</span>
        <input type="number" min="0" [(ngModel)]="amount" class="input-dark" [placeholder]="t().lender.amountPlaceholder" />
      </label>
      <div class="mt-4 grid grid-cols-2 gap-3">
        <button class="btn-primary" [disabled]="busy() || !wallet.connected()" (click)="run('deposit')">
          {{ busy() && lastAction === 'deposit' ? t().lender.depositing : t().lender.deposit }}
        </button>
        <button class="btn-ghost" [disabled]="busy() || !wallet.connected() || savings().availableUsdc <= 0" (click)="run('withdraw')">
          {{ busy() && lastAction === 'withdraw' ? t().lender.withdrawing : t().lender.withdraw }}
        </button>
      </div>
      <p class="mt-3 text-xs text-slate-500">{{ t().lender.lockedNote }}</p>

      <!-- Regla en lenguaje natural -->
      <div class="mt-6 border-t border-white/[0.06] pt-5">
        <h3 class="mb-1 font-semibold">{{ t().lender.ruleTitle }}</h3>
        <p class="mb-3 text-xs text-slate-500">{{ t().lender.ruleSubtitle }}</p>
        <div class="mb-3 flex flex-wrap gap-2">
          @for (chip of t().lender.chips; track chip) {
            <button class="rounded-full border border-mint/30 bg-mint/[0.06] px-3 py-1 text-xs text-mint transition-colors hover:bg-mint/[0.12]" (click)="ruleText = chip">
              {{ chip }}
            </button>
          }
        </div>
        <textarea [(ngModel)]="ruleText" rows="2" class="input-dark" [placeholder]="t().lender.rulePlaceholder"></textarea>
        <button class="btn-primary mt-3 w-full" [disabled]="busy() || !wallet.connected() || ruleText.trim().length < 3" (click)="parseRule()">
          {{ busy() && lastAction === 'rule' ? t().lender.interpreting : t().lender.interpret }}
        </button>

        @if (rule(); as r) {
          <div class="mt-4 rounded-2xl border border-mint/30 bg-mint/[0.05] p-4">
            <p class="mb-2 text-[11px] font-semibold uppercase tracking-widest text-mint">{{ t().lender.ruleTypes[r.ruleType] }}</p>
            <p class="mb-3 text-sm">{{ ruleSummary(r) }}</p>
            <div class="grid grid-cols-3 gap-2 text-xs">
              <div><p class="text-slate-500">{{ t().lender.saving }}</p><p class="font-semibold">{{ r.percentage != null ? r.percentage + '%' : (r.recurringAmountUsdc ?? r.targetAmountUsdc ?? 0) + ' USDC' }}</p></div>
              <div><p class="text-slate-500">{{ t().lender.yieldMonth }}</p><p class="font-semibold">{{ r.estimatedMonthlyYieldUsdc }} USDC</p></div>
              <div><p class="text-slate-500">{{ t().lender.credit }}</p><p class="font-semibold">{{ t().lender.upTo(r.creditLimitUnlockedUsdc) }}</p></div>
            </div>
          </div>
        }

        <p class="mb-2 mt-5 text-xs text-slate-500">{{ t().lender.inflowHint }}</p>
        <div class="flex gap-2">
          <input type="number" min="1" [(ngModel)]="simulatedInflow" class="input-dark !w-28" />
          <button class="btn-ghost flex-1 !border-ember/40 !text-ember" [disabled]="busy() || !wallet.connected()" (click)="simulateAndExecute()">
            {{ busy() && lastAction === 'execute' ? t().lender.savingBusy : t().lender.detect }}
          </button>
        </div>
        @if (execution(); as ex) {
          <p class="mt-3 text-sm text-mint">
            {{ t().lender.executed(ex.source === 'on-chain', (ex.inflowUsdc | number: '1.0-2') ?? '0', (ex.depositedUsdc | number: '1.0-6') ?? '0') }}
            {{ t().lender.newLine((limitFor(2.5) | number: '1.0-2') ?? '0') }}
          </p>
        }
      </div>

      @if (lastTx(); as sig) {
        <a [href]="explorerUrl(sig)" target="_blank"
           class="mt-4 block rounded-xl border border-mint/30 bg-mint/[0.08] px-3 py-2 text-center text-sm text-mint">
          {{ t().common.viewReceipt }}
        </a>
      }
      @if (error()) {
        <p class="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{{ error() }}</p>
      }
      @if (!wallet.connected()) {
        <p class="mt-4 text-center text-xs text-slate-500">{{ t().lender.connectHint }}</p>
      }
    </section>
  `,
})
export class LenderComponent implements OnInit {
  readonly wallet = inject(WalletService);
  private program = inject(SolanaProgramService);
  private treasury = inject(TreasuryService);
  readonly t = inject(I18nService).t;

  readonly tiers = CREDIT_TIERS;

  amount = 0;
  ruleText = '';
  simulatedInflow = 100;
  lastAction: 'deposit' | 'withdraw' | 'rule' | 'execute' = 'deposit';
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly lastTx = signal<string | null>(null);
  readonly rule = signal<TreasuryRule | null>(null);
  readonly execution = signal<ExecutionResult | null>(null);
  readonly interestBps = signal(500);

  readonly savings = computed(() => this.program.savings() ?? { depositedUsdc: 0, lockedUsdc: 0, availableUsdc: 0 });
  readonly estimatedYield = computed(() => (this.savings().depositedUsdc * this.interestBps()) / 10_000);
  readonly interestRatePct = computed(() => this.interestBps() / 100);

  constructor() {
    effect(() => {
      if (this.wallet.publicKey()) this.program.refreshSavings();
    });
  }

  async ngOnInit() {
    const metrics = await this.program.fetchPoolMetrics();
    if (metrics) this.interestBps.set(metrics.interestRateBps);
  }

  explorerUrl(sig: string): string {
    return `https://explorer.solana.com/tx/${sig}?cluster=${environment.explorerCluster}`;
  }

  limitFor(multiplier: number): number {
    return creditLimitUsdc(this.savings().availableUsdc, multiplier);
  }

  /** Mismo resumen que arma el backend (treasury-rules.ts), en el idioma activo. */
  ruleSummary(r: TreasuryRule): string {
    const l = this.t().lender;
    const rate = this.interestRatePct();
    const head =
      r.ruleType === 'PERCENTAGE_ON_INFLOW'
        ? l.summary.PERCENTAGE_ON_INFLOW(r.percentage ?? 20, rate)
        : r.ruleType === 'AUTO_REPAY_SURPLUS'
          ? l.summary.AUTO_REPAY_SURPLUS(rate)
          : r.recurringAmountUsdc
            ? l.summary.RECURRING(r.recurringAmountUsdc, l.frequency[r.frequency ?? 'MONTHLY'], rate)
            : l.summary.TARGET(r.targetAmountUsdc ?? 0, rate);
    return head + l.summary.unlock(r.creditLimitUnlockedUsdc);
  }

  run(action: 'deposit' | 'withdraw') {
    return this.guard(action, async () => {
      this.lastTx.set(
        action === 'deposit' ? await this.program.depositLiquidity(this.amount) : await this.program.withdrawLiquidity(this.amount),
      );
    });
  }

  parseRule() {
    const pk = this.wallet.publicKey();
    if (!pk) return;
    return this.guard('rule', async () => {
      this.rule.set(
        await this.treasury.parseRule({ walletAddress: pk.toBase58(), naturalLanguageRule: this.ruleText, currentUsdcBalance: this.wallet.usdcBalance() }),
      );
    });
  }

  /** Busca un cobro real reciente; si no hay, simula uno y deposita la parte que indica la regla. */
  simulateAndExecute() {
    const pk = this.wallet.publicKey();
    if (!pk) return;
    return this.guard('execute', async () => {
      const percentage = this.rule()?.percentage ?? 20;
      const sinceKey = `chanchito:lastInflowTs:${pk.toBase58()}`;
      const since = Number(localStorage.getItem(sinceKey)) || undefined;
      const check = await this.treasury.checkInflow(pk.toBase58(), percentage, since);
      const real = check.recommendation;
      const inflowUsdc = real ? check.totalInflowUsdc : this.simulatedInflow;
      const depositUsdc = real ? real.amountUsdc : Math.floor(this.simulatedInflow * percentage * 10_000) / 1_000_000;
      if (depositUsdc <= 0) throw new Error(this.t().lender.zeroDeposit);
      if (depositUsdc > this.wallet.usdcBalance()) throw new Error(this.t().lender.needUsdc(depositUsdc));
      this.lastTx.set(await this.program.depositLiquidity(depositUsdc));
      if (real) {
        // Evita volver a procesar el mismo cobro en la próxima ejecución.
        const lastTs = Math.max(...check.inflows.map((i) => i.blockTime ?? 0));
        localStorage.setItem(sinceKey, String(lastTs + 1));
      }
      this.execution.set({ source: real ? 'on-chain' : 'simulado', inflowUsdc, depositedUsdc: depositUsdc });
    });
  }

  private async guard(action: LenderComponent['lastAction'], fn: () => Promise<void>) {
    this.busy.set(true);
    this.error.set(null);
    this.lastTx.set(null);
    this.lastAction = action;
    try {
      await fn();
    } catch (e: any) {
      this.error.set(e?.error?.error?.formErrors?.[0] ?? e?.error?.error ?? e?.message ?? this.t().common.unexpectedError);
    } finally {
      this.busy.set(false);
    }
  }
}
