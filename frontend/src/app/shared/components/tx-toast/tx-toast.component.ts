import { Component, computed, inject } from '@angular/core';
import { I18nService } from '../../../core/i18n/i18n.service';
import { SolanaProgramService } from '../../../core/services/solana-program.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-tx-toast',
  standalone: true,
  template: `
    @if (signature(); as sig) {
      <div class="fixed bottom-4 right-4 z-50 max-w-sm rounded-2xl border border-mint/30 bg-obsidian-card/95 p-4
                  shadow-glow backdrop-blur-xl">
        <div class="flex items-start gap-3">
          <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-mint/15 text-mint">✓</span>
          <div class="flex-1">
            <p class="text-sm font-semibold">{{ t().toast.confirmed }}</p>
            <a [href]="explorerUrl()" target="_blank" class="text-sm text-mint underline underline-offset-4">
              {{ t().common.viewReceipt }}
            </a>
          </div>
          <button class="text-xs text-slate-500 transition-colors hover:text-slate-300"
                  (click)="program.lastTxSignature.set(null)">{{ t().toast.close }}</button>
        </div>
      </div>
    }
  `,
})
export class TxToastComponent {
  readonly program = inject(SolanaProgramService);
  readonly t = inject(I18nService).t;
  readonly signature = this.program.lastTxSignature;
  readonly explorerUrl = computed(
    () => `https://explorer.solana.com/tx/${this.signature()}?cluster=${environment.explorerCluster}`,
  );
}
