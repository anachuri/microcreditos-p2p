import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { PoolMetrics, SolanaProgramService } from '../../core/services/solana-program.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <h1 class="mb-6 text-2xl font-bold">Métricas del Pool</h1>
    @if (metrics(); as m) {
      <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div class="rounded bg-slate-900 p-4"><p class="text-slate-400">TVL</p><p class="text-xl">{{ m.totalLiquidity | number: '1.0-2' }} USDC</p></div>
        <div class="rounded bg-slate-900 p-4"><p class="text-slate-400">Prestado</p><p class="text-xl">{{ m.totalBorrowed | number: '1.0-2' }} USDC</p></div>
        <div class="rounded bg-slate-900 p-4"><p class="text-slate-400">Tasa</p><p class="text-xl">{{ m.interestRateBps / 100 }}%</p></div>
        <div class="rounded bg-slate-900 p-4"><p class="text-slate-400">Fondo de Reserva</p><p class="text-xl">{{ m.reserveFundBalance | number: '1.0-2' }} USDC</p></div>
      </div>
    } @else {
      <p class="text-slate-400">Pool no inicializado o programa no desplegado.</p>
    }
  `,
})
export class DashboardComponent implements OnInit {
  private program = inject(SolanaProgramService);
  readonly metrics = signal<PoolMetrics | null>(null);

  async ngOnInit() {
    this.metrics.set(await this.program.fetchPoolMetrics());
  }
}
