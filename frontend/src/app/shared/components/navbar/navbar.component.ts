import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { WalletService } from '../../../core/services/wallet.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="flex items-center justify-between border-b border-slate-800 px-6 py-4">
      <div class="flex items-center gap-6">
        <a routerLink="/" class="text-lg font-bold">MicroCréditos P2P</a>
        <a routerLink="/pedir-credito" routerLinkActive="text-emerald-400">Pedir Crédito</a>
        <a routerLink="/invertir" routerLinkActive="text-emerald-400">Invertir USDC</a>
        <a routerLink="/como-funciona" routerLinkActive="text-emerald-400">Cómo funciona</a>
      </div>
      <div class="flex items-center gap-3">
        <span class="rounded bg-amber-500/20 px-2 py-1 text-xs text-amber-300">Devnet</span>
        <a href="https://faucet.circle.com/" target="_blank" class="text-sm underline">Faucet USDC</a>
        @if (wallet.connected()) {
          <span class="text-sm">{{ wallet.usdcBalance() }} USDC</span>
          <button class="rounded bg-slate-700 px-3 py-1" (click)="wallet.disconnect()">{{ wallet.shortAddress() }}</button>
        } @else {
          <button class="rounded bg-emerald-600 px-3 py-1" (click)="wallet.connect()">Conectar Wallet</button>
        }
      </div>
    </nav>
  `,
})
export class NavbarComponent {
  readonly wallet = inject(WalletService);
}
