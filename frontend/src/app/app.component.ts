import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './shared/components/navbar/navbar.component';
import { TxToastComponent } from './shared/components/tx-toast/tx-toast.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, TxToastComponent],
  template: `
    <app-navbar />
    <main class="mx-auto max-w-6xl px-4 py-8 sm:px-6"><router-outlet /></main>
    <footer class="border-t border-white/[0.06] px-6 py-6 text-center text-xs text-slate-600">
      Neoplus · Crédito inteligente y ahorro en USDC impulsado por IA en Solana · Devnet
    </footer>
    <app-tx-toast />
  `,
})
export class AppComponent {}
