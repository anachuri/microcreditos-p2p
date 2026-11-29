import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { DemoService } from '../../../core/services/demo.service';
import { WalletService } from '../../../core/services/wallet.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="sticky top-0 z-40 border-b border-white/[0.06] bg-obsidian/80 backdrop-blur-xl">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <div class="flex items-center gap-5">
          <a routerLink="/" class="flex items-center gap-2.5" (click)="menuOpen.set(false)">
            <span class="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-mint to-sol font-extrabold text-obsidian shadow-glow">N+</span>
            <span class="leading-tight">
              <span class="block text-base font-bold tracking-tight">Neoplus</span>
              <span class="hidden text-[10px] uppercase tracking-widest text-slate-500 sm:block">Crédito + Ahorro USDC</span>
            </span>
          </a>
          <div class="hidden items-center gap-1 text-sm md:flex">
            @for (link of links; track link.path) {
              <a [routerLink]="link.path" routerLinkActive="bg-white/[0.07] text-mint"
                 class="rounded-xl px-3 py-1.5 text-slate-300 transition-colors hover:bg-white/[0.05] hover:text-white">
                {{ link.label }}
              </a>
            }
          </div>
        </div>

        <div class="flex items-center gap-2">
          <div class="relative">
            <button class="flex items-center gap-1 rounded-xl border border-white/10 px-2.5 py-1.5 text-xs text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
                    aria-label="Atajos de prueba" [attr.aria-expanded]="demoOpen()" (click)="demoOpen.set(!demoOpen())">
              Atajos <span class="text-[10px] transition-transform" [class.rotate-180]="demoOpen()">▾</span>
            </button>
            @if (demoOpen()) {
              <div class="glass-card absolute right-0 top-10 z-50 w-64 p-2 shadow-2xl">
                <p class="mb-1 px-3 pt-1 text-[11px] uppercase tracking-widest text-slate-500">Devnet</p>
                <button class="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:bg-white/[0.06]"
                        (click)="fillDemoIdentity()">
                  Autocompletar identidad de prueba
                </button>
                <button class="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:bg-white/[0.06] disabled:opacity-40"
                        [disabled]="!wallet.connected() || demo.airdropBusy()" (click)="demo.requestSolAirdrop()">
                  {{ demo.airdropBusy() ? 'Pidiendo SOL…' : 'Pedir SOL de prueba (fees)' }}
                </button>
                <a href="https://faucet.circle.com/" target="_blank"
                   class="block w-full rounded-xl px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:bg-white/[0.06]">
                  Faucet USDC Devnet (Circle) ↗
                </a>
                @if (demo.airdropMessage(); as msg) {
                  <p class="mt-2 px-1 text-xs text-mint">{{ msg }}</p>
                }
              </div>
            }
          </div>

          @if (wallet.connected()) {
            <div class="hidden flex-col items-end leading-tight sm:flex">
              <span class="text-sm font-semibold text-mint">{{ wallet.usdcBalance() }} USDC</span>
              <span class="text-[10px] text-slate-500">Dólares Digitales</span>
            </div>
            <div class="glass-card-inner flex items-center gap-1 px-1.5 py-1">
              <button class="rounded-xl px-2 py-1 text-sm text-slate-300 transition-colors hover:bg-white/[0.06]"
                      title="Copiar dirección" (click)="wallet.copyAddress()">
                {{ wallet.addressCopied() ? '¡Copiado!' : wallet.shortAddress() }}
              </button>
              <button class="rounded-xl px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
                      (click)="wallet.disconnect(); menuOpen.set(false)">Salir</button>
            </div>
          } @else {
            <button class="btn-primary !py-2" (click)="wallet.connect()">Conectar Billetera</button>
          }

          <button class="btn-ghost !px-3 !py-2 md:hidden" (click)="menuOpen.set(!menuOpen())" aria-label="Menú">☰</button>
        </div>
      </div>

      @if (menuOpen()) {
        <div class="border-t border-white/[0.06] px-4 py-2 md:hidden">
          @for (link of links; track link.path) {
            <a [routerLink]="link.path" routerLinkActive="text-mint" (click)="menuOpen.set(false)"
               class="block rounded-xl px-3 py-2.5 text-sm text-slate-300 transition-colors hover:bg-white/[0.05]">
              {{ link.label }}
            </a>
          }
        </div>
      }
    </nav>
  `,
})
export class NavbarComponent {
  readonly wallet = inject(WalletService);
  readonly demo = inject(DemoService);
  private router = inject(Router);

  readonly demoOpen = signal(false);
  readonly menuOpen = signal(false);

  readonly links = [
    { path: '/', label: 'Panel' },
    { path: '/pedir-credito', label: 'Pedir Crédito' },
    { path: '/invertir', label: 'Tesorería' },
    { path: '/como-funciona', label: 'Cómo funciona' },
  ];

  fillDemoIdentity(): void {
    this.demo.autofillIdentity();
    this.demoOpen.set(false);
    this.router.navigateByUrl('/pedir-credito');
  }
}
