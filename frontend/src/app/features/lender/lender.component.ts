import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SolanaProgramService } from '../../core/services/solana-program.service';
import { WalletService } from '../../core/services/wallet.service';

@Component({
  selector: 'app-lender',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h1 class="mb-6 text-2xl font-bold">Invertir USDC</h1>
    <div class="max-w-md space-y-4 rounded bg-slate-900 p-6">
      <p class="text-slate-400">Saldo: {{ wallet.usdcBalance() }} USDC</p>
      <input type="number" min="0" [(ngModel)]="amount" class="w-full rounded bg-slate-800 p-2" placeholder="Monto USDC" />
      <div class="flex gap-3">
        <button class="rounded bg-emerald-600 px-4 py-2" [disabled]="busy()" (click)="run('deposit')">Depositar</button>
        <button class="rounded bg-slate-700 px-4 py-2" [disabled]="busy()" (click)="run('withdraw')">Retirar</button>
      </div>
      @if (error()) { <p class="text-red-400">{{ error() }}</p> }
    </div>
  `,
})
export class LenderComponent {
  readonly wallet = inject(WalletService);
  private program = inject(SolanaProgramService);
  amount = 0;
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  async run(action: 'deposit' | 'withdraw') {
    this.busy.set(true);
    this.error.set(null);
    try {
      action === 'deposit' ? await this.program.depositLiquidity(this.amount) : await this.program.withdrawLiquidity(this.amount);
    } catch (e: any) {
      this.error.set(e?.message ?? 'Error');
    } finally {
      this.busy.set(false);
    }
  }
}
