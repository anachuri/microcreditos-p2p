import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-como-funciona',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="relative mb-14">
      <div class="glow-violet"></div>
      <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-sol-soft">{{ t().how.eyebrow }}</p>
      <h1 class="mb-4 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-4xl">
        {{ t().how.titlePre }} <span class="text-gradient-mint">{{ t().how.titleHighlight }}</span>{{ t().how.titlePost }}
      </h1>
      <p class="max-w-3xl text-slate-400">
        {{ t().how.intro }}
      </p>
      <div class="mt-6 flex flex-wrap gap-3">
        <a routerLink="/pedir-credito" class="btn-primary">{{ t().how.ctaBorrow }}</a>
        <a routerLink="/invertir" class="btn-ghost">{{ t().how.ctaDeposit }}</a>
      </div>
    </section>

    <section class="mb-14">
      <h2 class="mb-6 text-2xl font-bold">{{ t().how.flowTitle }}</h2>
      <ol class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        @for (step of t().how.steps; track $index; let i = $index) {
          <li class="glass-card p-5">
            <span class="mb-3 flex h-9 w-9 items-center justify-center rounded-2xl bg-mint/15 font-bold text-mint">{{ i + 1 }}</span>
            <h3 class="mb-2 font-semibold">{{ step.title }}</h3>
            <p class="text-sm text-slate-400">{{ step.text }}</p>
          </li>
        }
      </ol>
    </section>

    <section class="mb-14">
      <h2 class="mb-6 text-2xl font-bold">{{ t().how.archTitle }}</h2>
      <div class="grid gap-4 md:grid-cols-3">
        @for (layer of t().how.layers; track $index) {
          <div class="glass-card-inner p-5">
            <h3 class="mb-2 font-semibold text-sol-soft">{{ layer.title }}</h3>
            <p class="text-sm text-slate-400">{{ layer.text }}</p>
          </div>
        }
      </div>
    </section>

    <section class="mb-14">
      <h2 class="mb-4 text-2xl font-bold">{{ t().how.limitsTitle }}</h2>
      <p class="mb-4 max-w-3xl text-slate-400">
        {{ t().how.limitsIntroPre }} <strong class="text-slate-200">{{ t().borrower.limitFormula }}</strong>.
        {{ t().how.limitsIntroPost }}
      </p>
      <div class="glass-card overflow-x-auto p-2">
        <table class="w-full text-left text-sm">
          <thead class="text-xs uppercase tracking-wider text-slate-500">
            <tr class="border-b border-white/[0.06]"><th class="px-4 py-3">{{ t().how.situation }}</th><th class="px-4 py-3">{{ t().how.limit }}</th></tr>
          </thead>
          <tbody>
            @for (row of t().how.limits; track $index) {
              <tr class="border-b border-white/[0.04] last:border-0">
                <td class="px-4 py-3 text-slate-300">{{ row.title }}</td>
                <td class="px-4 py-3 font-semibold text-mint">{{ row.text }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="mt-3 text-sm text-slate-500">
        {{ t().how.limitsNote }}
      </p>
    </section>

    <section class="mb-14 grid gap-4 md:grid-cols-2">
      <div class="glass-card p-6">
        <h2 class="mb-3 text-xl font-semibold">{{ t().how.privacyTitle }}</h2>
        <ul class="space-y-2.5 text-sm text-slate-300">
          @for (p of t().how.privacy; track $index) {
            <li class="flex gap-2"><span class="text-mint">✓</span>{{ p }}</li>
          }
        </ul>
      </div>
      <div class="glass-card p-6">
        <h2 class="mb-3 text-xl font-semibold">{{ t().how.lendersTitle }}</h2>
        <ul class="space-y-2.5 text-sm text-slate-300">
          @for (p of t().how.lenders; track $index) {
            <li class="flex gap-2"><span class="text-mint">✓</span>{{ p }}</li>
          }
        </ul>
      </div>
    </section>

    <section class="mb-14">
      <h2 class="mb-4 text-2xl font-bold">{{ t().how.defaultTitle }}</h2>
      <p class="mb-4 max-w-3xl text-slate-400">
        {{ t().how.defaultIntro }}
      </p>
      <ol class="grid gap-4 md:grid-cols-3">
        @for (step of t().how.cascade; track $index; let i = $index) {
          <li class="glass-card-inner p-5">
            <p class="mb-1 text-xs font-semibold uppercase tracking-wider text-ember">{{ t().how.level(i + 1) }}</p>
            <h3 class="mb-2 font-semibold">{{ step.title }}</h3>
            <p class="text-sm text-slate-400">{{ step.text }}</p>
          </li>
        }
      </ol>
      <p class="mt-3 text-sm text-slate-500">{{ t().how.defaultNote }}</p>
    </section>

    <section class="mb-6">
      <h2 class="mb-6 text-2xl font-bold">{{ t().how.faqTitle }}</h2>
      <div class="space-y-3">
        @for (q of t().how.faq; track $index) {
          <details class="glass-card group p-5">
            <summary class="cursor-pointer list-none font-medium transition-colors group-open:text-mint">{{ q.title }}</summary>
            <p class="mt-2 text-sm text-slate-400">{{ q.text }}</p>
          </details>
        }
      </div>
    </section>
  `,
})
export class ComoFuncionaComponent {
  readonly t = inject(I18nService).t;
}
