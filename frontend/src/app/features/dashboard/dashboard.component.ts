import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { I18nService } from '../../core/i18n/i18n.service';
import { PoolMetrics, SolanaProgramService } from '../../core/services/solana-program.service';
import { LenderComponent } from '../lender/lender.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DecimalPipe, LenderComponent],
  template: `
    <header class="relative mb-8">
      <div class="glow-mint opacity-30"></div>
      <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-mint">{{ t().dashboard.eyebrow }}</p>
      <h1 class="mb-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
        {{ t().dashboard.titlePre }} <span class="text-gradient-mint">Neoplus</span>
      </h1>
      <p class="max-w-2xl text-sm text-slate-400">
        {{ t().dashboard.intro }}
      </p>
    </header>

    @if (metrics(); as m) {
      <div class="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div class="glass-card p-5">
          <p class="mb-1 text-xs font-medium uppercase tracking-wider text-slate-500">{{ t().dashboard.pool }}</p>
          <p class="text-2xl font-extrabold text-mint">{{ m.totalLiquidity | number: '1.0-2' }}</p>
          <p class="text-xs text-slate-500">{{ t().dashboard.poolSub }}</p>
        </div>
        <div class="glass-card p-5">
          <p class="mb-1 text-xs font-medium uppercase tracking-wider text-slate-500">{{ t().dashboard.activeLoans }}</p>
          <p class="text-2xl font-extrabold">{{ activeLoans() }}</p>
          <p class="text-xs text-slate-500">{{ m.totalBorrowed | number: '1.0-2' }} {{ t().dashboard.borrowedSub }}</p>
        </div>
        <div class="glass-card p-5">
          <p class="mb-1 text-xs font-medium uppercase tracking-wider text-slate-500">{{ t().dashboard.reserve }}</p>
          <p class="text-2xl font-extrabold text-ember">{{ m.reserveFundBalance | number: '1.0-2' }}</p>
          <p class="text-xs text-slate-500">{{ t().dashboard.reserveSub }}</p>
        </div>
        <div class="glass-card p-5">
          <p class="mb-1 text-xs font-medium uppercase tracking-wider text-slate-500">{{ t().dashboard.apy }}</p>
          <p class="text-2xl font-extrabold text-sol-soft">{{ estimatedApy() }}%</p>
          <p class="text-xs text-slate-500">{{ t().dashboard.apySub(m.interestRateBps / 100) }}</p>
        </div>
      </div>
    } @else {
      <div class="glass-card mb-8 grid grid-cols-2 gap-4 p-5 lg:grid-cols-4" aria-busy="true">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="space-y-2"><div class="skeleton h-3 w-2/3"></div><div class="skeleton h-7 w-1/2"></div><div class="skeleton h-3 w-3/4"></div></div>
        }
        <p class="col-span-full text-xs text-slate-500">{{ t().dashboard.loading }}</p>
      </div>
    }

    <div class="grid gap-6 lg:grid-cols-2">
      <app-lender />
      <section class="glass-card p-6">
        <h2 class="mb-4 text-lg font-semibold">{{ t().dashboard.growTitle }}</h2>
        <ul class="space-y-4 text-sm text-slate-300">
          @for (item of explainer; track item.icon; let i = $index) {
            <li class="flex gap-3">
              <span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg" [class]="item.color">{{ item.icon }}</span>
              <span><strong class="text-slate-100">{{ t().dashboard.explainer[i].title }}.</strong> {{ t().dashboard.explainer[i].text }}</span>
            </li>
          }
        </ul>
      </section>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  private program = inject(SolanaProgramService);
  readonly t = inject(I18nService).t;
  readonly metrics = signal<PoolMetrics | null>(null);
  readonly activeLoans = signal(0);
  readonly estimatedApy = computed(() => (((this.metrics()?.interestRateBps ?? 0) / 100) * 12).toFixed(0));

  readonly explainer = [
    { icon: '↗', color: 'bg-mint/15 text-mint' },
    { icon: '✦', color: 'bg-sol/15 text-sol-soft' },
    { icon: '🛡', color: 'bg-ember/15 text-ember' },
    { icon: '⚡', color: 'bg-white/10 text-slate-200' },
  ];

  async ngOnInit() {
    this.metrics.set(await this.program.fetchPoolMetrics());
    this.activeLoans.set(await this.program.fetchActiveLoanCount());
  }
}
