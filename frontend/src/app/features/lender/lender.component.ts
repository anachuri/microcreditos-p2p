import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SolanaProgramService } from '../../core/services/solana-program.service';
import { WalletService } from '../../core/services/wallet.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-lender',
  standalone: true,
  imports: [DecimalPipe, FormsModule],
  template: `
    <section class="glass-card relative p-6">
      <div class="glow-mint opacity-20"></div>
      <div class="mb-5 flex items-center justify-between">
        <div>
          <h2 class="text-lg font-semibold">Tesorería Neoplus</h2>
          <p class="text-xs text-slate-500">Depositá, ganá rendimiento y desbloqueá hasta 2.5× de crédito.</p>
        </div>
        <span class="rounded-full bg-mint/10 px-3 py-1 text-xs font-semibold text-mint">Garantía en Tesorería</span>
      </div>

      <div class="mb-5 grid grid-cols-2 gap-3">
        <div class="glass-card-inner p-4">
          <p class="text-xs text-slate-500">Tu billetera</p>
          <p class="text-xl font-bold">{{ wallet.usdcBalance() | number: '1.0-2' }} <span class="text-xs font-normal text-slate-500">USDC</span></p>
        </div>
        <div class="glass-card-inner p-4">
          <p class="text-xs text-slate-500">Tu ahorro en Neoplus</p>
          <p class="text-xl font-bold text-mint">{{ savings().deposited | number: '1.0-2' }} <span class="text-xs font-normal text-slate-500">USDC</span></p>
          @if (savings().locked > 0) {
            <p class="mt-1 flex items-center gap-1 text-[11px] text-ember">🔒 {{ savings().locked | number: '1.0-2' }} en garantía de crédito</p>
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
        <button class="btn-ghost" [disabled]="busy() || !wallet.connected() || savings().deposited - savings().locked <= 0" (click)="run('withdraw')">
          {{ busy() && lastAction === 'withdraw' ? 'Retirando…' : 'Retirar' }}
        </button>
      </div>
      <p class="mt-3 text-xs text-slate-500">
        El ahorro bloqueado como garantía se libera automáticamente al repagar tu crédito.
      </p>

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

  amount = 0;
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly lastTx = signal<string | null>(null);
  readonly savings = signal({ deposited: 0, locked: 0 });
  lastAction: 'deposit' | 'withdraw' = 'deposit';

  async ngOnInit() {
    this.savings.set(await this.program.fetchUserSavings());
  }

  explorerUrl(sig: string): string {
    return `https://explorer.solana.com/tx/${sig}?cluster=${environment.explorerCluster}`;
  }

  async run(action: 'deposit' | 'withdraw') {
    this.busy.set(true);
    this.error.set(null);
    this.lastTx.set(null);
    this.lastAction = action;
    try {
      const sig =
        action === 'deposit'
          ? await this.program.depositLiquidity(this.amount)
          : await this.program.withdrawLiquidity(this.amount);
      this.lastTx.set(sig);
      this.savings.set(await this.program.fetchUserSavings());
    } catch (e: any) {
      this.error.set(e?.message ?? 'Error inesperado');
    } finally {
      this.busy.set(false);
    }
  }
}
