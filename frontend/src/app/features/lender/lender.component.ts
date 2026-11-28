import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SolanaProgramService } from '../../core/services/solana-program.service';
import { TreasuryRule, TreasuryService } from '../../core/services/treasury.service';
import { WalletService } from '../../core/services/wallet.service';
import { CREDIT_TIERS, creditLimitUsdc } from '../../core/utils/credit-limit';

interface ExecutionResult {
  source: 'on-chain' | 'simulado';
  inflowUsdc: number;
  depositedUsdc: number;
  signature: string;
}

@Component({
  selector: 'app-lender',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    <header class="mb-8">
      <p class="text-sm uppercase tracking-wide text-emerald-400">NextPlus · Tesorería</p>
      <h1 class="text-3xl font-bold">Tesorería &amp; Chanchito IA</h1>
      <p class="mt-2 max-w-2xl text-stone-300">
        Tu ahorro en USDC va directo al pool comunitario: genera rendimiento y, a la vez, funciona como colateral parcial
        para desbloquear hasta 2.5× de línea de crédito.
      </p>
    </header>

    @if (!wallet.connected()) {
      <p class="mb-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-200">Conectá tu wallet para ver tu ahorro y ejecutar reglas.</p>
    }

    <div class="grid gap-6 lg:grid-cols-2">
      <!-- Savings & Yield -->
      <section class="rounded-2xl border border-emerald-900/60 bg-gradient-to-br from-emerald-950/80 via-stone-950 to-stone-950 p-6">
        <h2 class="mb-4 text-lg font-semibold">Ahorro &amp; rendimiento</h2>
        <div class="grid grid-cols-2 gap-4">
          <div><p class="text-sm text-stone-400">Depositado en el pool</p><p class="text-2xl font-bold">{{ savings().depositedUsdc | number: '1.0-2' }} USDC</p></div>
          <div><p class="text-sm text-stone-400">Rendimiento estimado / ciclo</p><p class="text-2xl font-bold text-emerald-400">+{{ estimatedYield() | number: '1.2-2' }} USDC</p></div>
          <div><p class="text-sm text-stone-400">Respaldando un préstamo</p><p class="text-xl">{{ savings().lockedUsdc | number: '1.0-2' }} USDC</p></div>
          <div><p class="text-sm text-stone-400">Disponible para retirar</p><p class="text-xl">{{ savings().availableUsdc | number: '1.0-2' }} USDC</p></div>
        </div>
        @if (savings().depositedUsdc > 0) {
          <div class="mt-4 h-2 overflow-hidden rounded-full bg-stone-800">
            <div class="h-full bg-amber-400" [style.width.%]="(savings().lockedUsdc / savings().depositedUsdc) * 100"></div>
          </div>
          <p class="mt-1 text-xs text-stone-500">Amarillo: ahorro bloqueado como colateral (locked_as_collateral)</p>
        }
        <div class="mt-5 rounded-xl bg-stone-900/70 p-4">
          <p class="mb-2 text-sm text-stone-400">Línea de crédito que desbloquea tu ahorro libre</p>
          <div class="grid grid-cols-3 gap-2 text-center text-sm">
            @for (tier of tiers; track tier.minScore) {
              <div class="rounded-lg bg-stone-800/80 p-2">
                <p class="text-stone-400">Score {{ tier.minScore }}+</p>
                <p class="font-semibold">{{ limitFor(tier.multiplier) | number: '1.0-2' }} USDC</p>
                <p class="text-xs text-stone-500">{{ tier.multiplier }}×</p>
              </div>
            }
          </div>
        </div>
        <p class="mt-3 text-xs text-stone-500">Tasa del pool: {{ interestRatePct() }}% por ciclo de 30 días. El rendimiento es una estimación sobre lo depositado.</p>

        <div class="mt-5 flex gap-2">
          <input type="number" min="0" [(ngModel)]="amount" class="w-full rounded-xl bg-stone-900 p-2" placeholder="Monto USDC" />
          <button class="rounded-xl bg-emerald-600 px-4 py-2 disabled:opacity-50" [disabled]="busy() || !wallet.connected()" (click)="run('deposit')">Depositar</button>
          <button class="rounded-xl bg-stone-700 px-4 py-2 disabled:opacity-50" [disabled]="busy() || !wallet.connected()" (click)="run('withdraw')">Retirar</button>
        </div>
        <p class="mt-2 text-xs text-stone-500">Saldo en wallet: {{ wallet.usdcBalance() | number: '1.0-2' }} USDC</p>
      </section>

      <!-- AI rule box -->
      <section class="rounded-2xl border border-stone-800 bg-stone-950 p-6">
        <h2 class="mb-1 text-lg font-semibold">Regla de ahorro en lenguaje natural</h2>
        <p class="mb-4 text-sm text-stone-400">Decile al Chanchito IA cómo querés ahorrar.</p>
        <div class="mb-3 flex flex-wrap gap-2">
          @for (chip of chips; track chip) {
            <button class="rounded-full border border-emerald-800 bg-emerald-950/60 px-3 py-1 text-sm text-emerald-200 hover:bg-emerald-900" (click)="ruleText = chip">{{ chip }}</button>
          }
        </div>
        <textarea [(ngModel)]="ruleText" rows="3" class="w-full rounded-xl bg-stone-900 p-3" placeholder="Ej: Guardá el 20% de cada cobro en USDC y ponelo a rendir"></textarea>
        <button class="mt-3 w-full rounded-xl bg-emerald-600 py-2 disabled:opacity-50" [disabled]="busy() || !wallet.connected() || ruleText.trim().length < 3" (click)="parseRule()">Interpretar con IA</button>

        @if (rule(); as r) {
          <div class="mt-4 rounded-xl border border-emerald-800/60 bg-emerald-950/40 p-4">
            <p class="mb-2 text-xs uppercase tracking-wide text-emerald-400">{{ ruleLabel(r.ruleType) }}</p>
            <p class="mb-3">{{ r.aiSummary }}</p>
            <div class="grid grid-cols-3 gap-2 text-sm">
              <div><p class="text-stone-400">Ahorro</p><p class="font-semibold">{{ r.percentage != null ? r.percentage + '%' : (r.recurringAmountUsdc ?? r.targetAmountUsdc ?? 0) + ' USDC' }}</p></div>
              <div><p class="text-stone-400">Rinde / mes</p><p class="font-semibold">{{ r.estimatedMonthlyYieldUsdc }} USDC</p></div>
              <div><p class="text-stone-400">Crédito</p><p class="font-semibold">hasta {{ r.creditLimitUnlockedUsdc }} USDC</p></div>
            </div>
          </div>
        }

        <div class="mt-6 border-t border-stone-800 pt-4">
          <p class="mb-2 text-sm text-stone-400">Demo: si no hay un cobro reciente en Devnet, se simula uno por este monto.</p>
          <div class="flex gap-2">
            <input type="number" min="1" [(ngModel)]="simulatedInflow" class="w-32 rounded-xl bg-stone-900 p-2" />
            <button class="flex-1 rounded-xl bg-amber-500 px-4 py-2 font-semibold text-stone-950 disabled:opacity-50" [disabled]="busy() || !wallet.connected()" (click)="simulateAndExecute()">
              Simular Cobro &amp; Ejecutar Regla IA
            </button>
          </div>
          @if (execution(); as ex) {
            <p class="mt-3 text-sm text-emerald-300">
              Cobro {{ ex.source }} de {{ ex.inflowUsdc | number: '1.0-2' }} USDC → depositados {{ ex.depositedUsdc | number: '1.0-6' }} USDC en el pool.
              Tu nueva línea con score 90+: {{ limitFor(2.5) | number: '1.0-2' }} USDC.
            </p>
            <a class="text-xs text-stone-400 underline" target="_blank" [href]="'https://explorer.solana.com/tx/' + ex.signature + '?cluster=devnet'">Ver transacción</a>
          }
        </div>
      </section>
    </div>

    @if (error()) { <p class="mt-4 text-red-400">{{ error() }}</p> }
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
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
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

  limitFor(multiplier: number): number {
    return creditLimitUsdc(this.savings().availableUsdc, multiplier);
  }

  ruleLabel(type: TreasuryRule['ruleType']): string {
    return { PERCENTAGE_ON_INFLOW: '% de cada cobro', RECURRING_TARGET: 'Ahorro recurrente / meta', AUTO_REPAY_SURPLUS: 'Auto-pago con rendimiento' }[type];
  }

  run(action: 'deposit' | 'withdraw') {
    return this.guard(async () => {
      action === 'deposit' ? await this.program.depositLiquidity(this.amount) : await this.program.withdrawLiquidity(this.amount);
    });
  }

  parseRule() {
    const pk = this.wallet.publicKey();
    if (!pk) return;
    return this.guard(async () => {
      this.rule.set(
        await this.treasury.parseRule({ walletAddress: pk.toBase58(), naturalLanguageRule: this.ruleText, currentUsdcBalance: this.wallet.usdcBalance() }),
      );
    });
  }

  /** Busca un cobro real reciente; si no hay, simula uno y deposita la parte que indica la regla. */
  simulateAndExecute() {
    const pk = this.wallet.publicKey();
    if (!pk) return;
    return this.guard(async () => {
      const percentage = this.rule()?.percentage ?? 20;
      const sinceKey = `chanchito:lastInflowTs:${pk.toBase58()}`;
      const since = Number(localStorage.getItem(sinceKey)) || undefined;
      const check = await this.treasury.checkInflow(pk.toBase58(), percentage, since);
      const real = check.recommendation;
      const inflowUsdc = real ? check.totalInflowUsdc : this.simulatedInflow;
      const depositUsdc = real ? real.amountUsdc : Math.floor(this.simulatedInflow * percentage * 10_000) / 1_000_000;
      if (depositUsdc <= 0) throw new Error('El monto a depositar es 0');
      if (depositUsdc > this.wallet.usdcBalance()) throw new Error(`Necesitás ${depositUsdc} USDC en tu wallet (faucet.circle.com)`);
      const signature = await this.program.depositLiquidity(depositUsdc);
      if (real) {
        // Evita volver a procesar el mismo cobro en la próxima ejecución.
        const lastTs = Math.max(...check.inflows.map((i) => i.blockTime ?? 0));
        localStorage.setItem(sinceKey, String(lastTs + 1));
      }
      this.execution.set({ source: real ? 'on-chain' : 'simulado', inflowUsdc, depositedUsdc: depositUsdc, signature });
    });
  }

  private async guard(fn: () => Promise<void>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await fn();
    } catch (e: any) {
      this.error.set(e?.error?.error?.formErrors?.[0] ?? e?.error?.error ?? e?.message ?? 'Error');
    } finally {
      this.busy.set(false);
    }
  }
}
