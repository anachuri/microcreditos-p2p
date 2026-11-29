import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
          <h2 class="text-lg font-semibold">Tesorería &amp; Chanchito IA</h2>
          <p class="text-xs text-slate-500">Tu ahorro en USDC rinde en el pool y desbloquea hasta 2.5× de crédito.</p>
        </div>
        <span class="rounded-full bg-mint/10 px-3 py-1 text-xs font-semibold text-mint">Garantía en Tesorería</span>
      </div>

      <!-- Ahorro & rendimiento -->
      <div class="mb-5 grid grid-cols-2 gap-3">
        <div class="glass-card-inner p-4">
          <p class="text-xs text-slate-500">Tu billetera</p>
          <p class="text-xl font-bold">{{ wallet.usdcBalance() | number: '1.0-2' }} <span class="text-xs font-normal text-slate-500">USDC</span></p>
        </div>
        <div class="glass-card-inner p-4">
          <p class="text-xs text-slate-500">Tu ahorro en Neoplus</p>
          <p class="text-xl font-bold text-mint">{{ savings().depositedUsdc | number: '1.0-2' }} <span class="text-xs font-normal text-slate-500">USDC</span></p>
          <p class="mt-1 text-[11px] text-mint/80">+{{ estimatedYield() | number: '1.2-2' }} USDC estimado / ciclo ({{ interestRatePct() }}%)</p>
        </div>
        <div class="glass-card-inner p-4">
          <p class="text-xs text-slate-500">Respaldando un crédito</p>
          <p class="text-lg font-semibold text-ember">{{ savings().lockedUsdc | number: '1.0-2' }} <span class="text-xs font-normal text-slate-500">USDC</span></p>
        </div>
        <div class="glass-card-inner p-4">
          <p class="text-xs text-slate-500">Disponible para retirar</p>
          <p class="text-lg font-semibold">{{ savings().availableUsdc | number: '1.0-2' }} <span class="text-xs font-normal text-slate-500">USDC</span></p>
        </div>
      </div>

      <div class="glass-card-inner mb-5 p-4">
        <p class="mb-2 text-xs text-slate-500">Línea de crédito que desbloquea tu ahorro libre</p>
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
        <span class="label-dark">Monto en Dólares Digitales (USDC)</span>
        <input type="number" min="0" [(ngModel)]="amount" class="input-dark" placeholder="Ej. 100" />
      </label>
      <div class="mt-4 grid grid-cols-2 gap-3">
        <button class="btn-primary" [disabled]="busy() || !wallet.connected()" (click)="run('deposit')">
          {{ busy() && lastAction === 'deposit' ? 'Depositando…' : 'Depositar' }}
        </button>
        <button class="btn-ghost" [disabled]="busy() || !wallet.connected() || savings().availableUsdc <= 0" (click)="run('withdraw')">
          {{ busy() && lastAction === 'withdraw' ? 'Retirando…' : 'Retirar' }}
        </button>
      </div>
      <p class="mt-3 text-xs text-slate-500">El ahorro bloqueado como garantía se libera automáticamente al repagar tu crédito.</p>

      <!-- Regla en lenguaje natural -->
      <div class="mt-6 border-t border-white/[0.06] pt-5">
        <h3 class="mb-1 font-semibold">Regla de ahorro con IA</h3>
        <p class="mb-3 text-xs text-slate-500">Decile al Chanchito IA cómo querés ahorrar.</p>
        <div class="mb-3 flex flex-wrap gap-2">
          @for (chip of chips; track chip) {
            <button class="rounded-full border border-mint/30 bg-mint/[0.06] px-3 py-1 text-xs text-mint transition-colors hover:bg-mint/[0.12]" (click)="ruleText = chip">
              {{ chip }}
            </button>
          }
        </div>
        <textarea [(ngModel)]="ruleText" rows="2" class="input-dark" placeholder="Ej: Guardá el 20% de cada cobro en USDC y ponelo a rendir"></textarea>
        <button class="btn-primary mt-3 w-full" [disabled]="busy() || !wallet.connected() || ruleText.trim().length < 3" (click)="parseRule()">
          {{ busy() && lastAction === 'rule' ? 'Interpretando…' : 'Interpretar con IA' }}
        </button>

        @if (rule(); as r) {
          <div class="mt-4 rounded-2xl border border-mint/30 bg-mint/[0.05] p-4">
            <p class="mb-2 text-[11px] font-semibold uppercase tracking-widest text-mint">{{ ruleLabel(r.ruleType) }}</p>
            <p class="mb-3 text-sm">{{ r.aiSummary }}</p>
            <div class="grid grid-cols-3 gap-2 text-xs">
              <div><p class="text-slate-500">Ahorro</p><p class="font-semibold">{{ r.percentage != null ? r.percentage + '%' : (r.recurringAmountUsdc ?? r.targetAmountUsdc ?? 0) + ' USDC' }}</p></div>
              <div><p class="text-slate-500">Rinde / mes</p><p class="font-semibold">{{ r.estimatedMonthlyYieldUsdc }} USDC</p></div>
              <div><p class="text-slate-500">Crédito</p><p class="font-semibold">hasta {{ r.creditLimitUnlockedUsdc }} USDC</p></div>
            </div>
          </div>
        }

        <p class="mb-2 mt-5 text-xs text-slate-500">Si ya entró un cobro a tu billetera, el Chanchito IA lo detecta; si no, ahorra sobre este monto.</p>
        <div class="flex gap-2">
          <input type="number" min="1" [(ngModel)]="simulatedInflow" class="input-dark !w-28" />
          <button class="btn-ghost flex-1 !border-ember/40 !text-ember" [disabled]="busy() || !wallet.connected()" (click)="simulateAndExecute()">
            {{ busy() && lastAction === 'execute' ? 'Ahorrando…' : 'Detectar cobro y ahorrar' }}
          </button>
        </div>
        @if (execution(); as ex) {
          <p class="mt-3 text-sm text-mint">
            Cobro {{ ex.source === 'on-chain' ? 'on-chain ' : '' }}de {{ ex.inflowUsdc | number: '1.0-2' }} USDC → depositados {{ ex.depositedUsdc | number: '1.0-6' }} USDC.
            Nueva línea con score 90+: {{ limitFor(2.5) | number: '1.0-2' }} USDC.
          </p>
        }
      </div>

      @if (lastTx(); as sig) {
        <a [href]="explorerUrl(sig)" target="_blank"
           class="mt-4 block rounded-xl border border-mint/30 bg-mint/[0.08] px-3 py-2 text-center text-sm text-mint">
          Ver comprobante on-chain ↗
        </a>
      }
      @if (error()) {
        <p class="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{{ error() }}</p>
      }
      @if (!wallet.connected()) {
        <p class="mt-4 text-center text-xs text-slate-500">Conectá tu billetera para usar la Tesorería.</p>
      }
    </section>
  `,
})
export class LenderComponent implements OnInit {
  readonly wallet = inject(WalletService);
  private program = inject(SolanaProgramService);
  private treasury = inject(TreasuryService);

  readonly tiers = CREDIT_TIERS;
  readonly chips = ['Guardar 15% de mis cobros', 'Meta $200 USDC para stock', 'Auto-pagar cuota con rendimiento'];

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

  ruleLabel(type: TreasuryRule['ruleType']): string {
    return { PERCENTAGE_ON_INFLOW: '% de cada cobro', RECURRING_TARGET: 'Ahorro recurrente / meta', AUTO_REPAY_SURPLUS: 'Auto-pago con rendimiento' }[type];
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
      if (depositUsdc <= 0) throw new Error('El monto a depositar es 0');
      if (depositUsdc > this.wallet.usdcBalance()) throw new Error(`Necesitás ${depositUsdc} USDC en tu billetera (faucet.circle.com)`);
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
      this.error.set(e?.error?.error?.formErrors?.[0] ?? e?.error?.error ?? e?.message ?? 'Error inesperado');
    } finally {
      this.busy.set(false);
    }
  }
}
