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
    <main class="mx-auto max-w-5xl p-6"><router-outlet /></main>
    <app-tx-toast />
  `,
})
export class AppComponent {}
