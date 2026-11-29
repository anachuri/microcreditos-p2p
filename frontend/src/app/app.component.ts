import { Component, inject } from '@angular/core';
import { I18nService } from './core/i18n/i18n.service';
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
      {{ t().footer }}
    </footer>
    <app-tx-toast />
  `,
})
export class AppComponent {
  readonly t = inject(I18nService).t;
}
