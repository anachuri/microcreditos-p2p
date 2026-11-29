import { Injectable, inject, signal } from '@angular/core';
import { LAMPORTS_PER_SOL } from '@solana/web3.js';
import { I18nService } from '../i18n/i18n.service';
import { WalletService } from './wallet.service';

/** Identidad fiscal de ejemplo para autocompletar el formulario en demos. */
export const DEMO_IDENTITY = { countryCode: 'AR', taxId: '20123456789' } as const;

@Injectable({ providedIn: 'root' })
export class DemoService {
  private wallet = inject(WalletService);
  private i18n = inject(I18nService);

  /** Identidad sugerida por el Modo Demo; la consume la vista de crédito. */
  readonly suggestedIdentity = signal<{ countryCode: string; taxId: string } | null>(null);
  readonly airdropBusy = signal(false);
  readonly airdropMessage = signal<string | null>(null);

  autofillIdentity(): void {
    this.suggestedIdentity.set({ ...DEMO_IDENTITY });
  }

  consumeIdentity(): { countryCode: string; taxId: string } | null {
    const identity = this.suggestedIdentity();
    this.suggestedIdentity.set(null);
    return identity;
  }

  /** Pide 0.5 SOL de prueba en Devnet para pagar las fees de las transacciones. */
  async requestSolAirdrop(): Promise<void> {
    const pk = this.wallet.publicKey();
    if (!pk || this.airdropBusy()) return;
    this.airdropBusy.set(true);
    this.airdropMessage.set(null);
    try {
      const sig = await this.wallet.connection.requestAirdrop(pk, 0.5 * LAMPORTS_PER_SOL);
      await this.wallet.connection.confirmTransaction(sig, 'confirmed');
      await this.wallet.refreshBalances();
      this.airdropMessage.set(this.i18n.t().demo.airdropOk);
    } catch {
      this.airdropMessage.set(this.i18n.t().demo.airdropFail);
    } finally {
      this.airdropBusy.set(false);
    }
  }
}
