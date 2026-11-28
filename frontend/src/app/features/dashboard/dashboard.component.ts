import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { PoolMetrics, SolanaProgramService } from '../../core/services/solana-program.service';
import { LenderComponent } from '../lender/lender.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DecimalPipe, LenderComponent],
  template: `
    <header class="relative mb-8">
      <div class="glow-mint opacity-30"></div>
      <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-mint">Panel principal</p>
      <h1 class="mb-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
        Tu plata trabaja en <span class="text-gradient-mint">Neoplus</span>
      </h1>
      <p class="max-w-2xl text-sm text-slate-400">
        Liquidez comunitaria en Dólares Digitales (USDC). Depositá en la Tesorería, ganá rendimiento por los créditos
        y multiplicá tu propio cupo de préstamo.
      </p>
    </header>

    @if (metrics(); as m) {
      <div class="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div class="glass-card p-5">
          <p class="mb-1 text-xs font-medium uppercase tracking-wider text-slate-500">Pool de Liquidez</p>
          <p class="text-2xl font-extrabold text-mint">{{ m.totalLiquidity | number: '1.0-2' }}</p>
          <p class="text-xs text-slate-500">USDC disponibles</p>
        </div>
        <div class="glass-card p-5">
          <p class="mb-1 text-xs font-medium uppercase tracking-wider text-slate-500">Créditos Activos</p>
          <p class="text-2xl font-extrabold">{{ activeLoans() }}</p>
          <p class="text-xs text-slate-500">{{ m.totalBorrowed | number: '1.0-2' }} USDC prestados</p>
        </div>
        <div class="glass-card p-5">
          <p class="mb-1 text-xs font-medium uppercase tracking-wider text-slate-500">Fondo de Reserva</p>
          <p class="text-2xl font-extrabold text-ember">{{ m.reserveFundBalance | number: '1.0-2' }}</p>
          <p class="text-xs text-slate-500">USDC protegiendo al pool</p>
        </div>
        <div class="glass-card p-5">
          <p class="mb-1 text-xs font-medium uppercase tracking-wider text-slate-500">APY Estimado</p>
          <p class="text-2xl font-extrabold text-sol-soft">{{ estimatedApy() }}%</p>
          <p class="text-xs text-slate-500">{{ m.interestRateBps / 100 }}% por ciclo de 30 días</p>
        </div>
      </div>
    } @else {
      <div class="glass-card mb-8 grid grid-cols-2 gap-4 p-5 lg:grid-cols-4" aria-busy="true">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="space-y-2"><div class="skeleton h-3 w-2/3"></div><div class="skeleton h-7 w-1/2"></div><div class="skeleton h-3 w-3/4"></div></div>
        }
        <p class="col-span-full text-xs text-slate-500">Conectando con el pool en Solana Devnet… si tarda, el programa puede no estar inicializado.</p>
      </div>
    }

    <div class="grid gap-6 lg:grid-cols-2">
      <app-lender />
      <section class="glass-card p-6">
        <h2 class="mb-4 text-lg font-semibold">¿Cómo crece tu dinero?</h2>
        <ul class="space-y-4 text-sm text-slate-300">
          @for (item of explainer; track item.title) {
            <li class="flex gap-3">
              <span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg" [class]="item.color">{{ item.icon }}</span>
              <span><strong class="text-slate-100">{{ item.title }}.</strong> {{ item.text }}</span>
            </li>
          }
        </ul>
      </section>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  private program = inject(SolanaProgramService);
  readonly metrics = signal<PoolMetrics | null>(null);
  readonly activeLoans = signal(0);
  readonly estimatedApy = computed(() => (((this.metrics()?.interestRateBps ?? 0) / 100) * 12).toFixed(0));

  readonly explainer = [
    {
      icon: '↗', color: 'bg-mint/15 text-mint',
      title: 'Rendimiento real',
      text: 'Los prestatarios pagan una tasa por ciclo que se distribuye entre quienes aportan liquidez.',
    },
    {
      icon: '✦', color: 'bg-sol/15 text-sol-soft',
      title: 'Multiplicador de crédito',
      text: 'Tu ahorro en la Tesorería desbloquea hasta 2.5× de cupo de crédito según tu score del Agente IA.',
    },
    {
      icon: '🛡', color: 'bg-ember/15 text-ember',
      title: 'Protección en cascada',
      text: 'Si un crédito no se paga, primero se ejecuta la garantía, luego el Fondo de Reserva y recién después el pool.',
    },
    {
      icon: '⚡', color: 'bg-white/10 text-slate-200',
      title: 'Todo verificable',
      text: 'Métricas, préstamos y reservas viven on-chain en Solana. Cada movimiento tiene comprobante público.',
    },
  ];

  async ngOnInit() {
    this.metrics.set(await this.program.fetchPoolMetrics());
    this.activeLoans.set(await this.program.fetchActiveLoanCount());
  }
}
