import { Component, computed, inject } from '@angular/core';
import { SolanaProgramService } from '../../../core/services/solana-program.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-tx-toast',
  standalone: true,
  template: `
    @if (signature(); as sig) {
      <div class="fixed bottom-4 right-4 rounded bg-slate-800 p-4 shadow-lg">
        <p class="text-sm">Transacción confirmada</p>
        <a [href]="explorerUrl()" target="_blank" class="text-sm text-emerald-400 underline">Ver en Solana Explorer</a>
        <button class="ml-3 text-xs text-slate-400" (click)="program.lastTxSignature.set(null)">cerrar</button>
      </div>
    }
  `,
})
export class TxToastComponent {
  readonly program = inject(SolanaProgramService);
  readonly signature = this.program.lastTxSignature;
  readonly explorerUrl = computed(
    () => `https://explorer.solana.com/tx/${this.signature()}?cluster=${environment.explorerCluster}`,
  );
}
