import { Injectable, inject, signal } from '@angular/core';
import { LAMPORTS_PER_SOL } from '@solana/web3.js';
import { WalletService } from './wallet.service';

/** Identidad fiscal de ejemplo para autocompletar el formulario en demos. */
export const DEMO_IDENTITY = { countryCode: 'AR', taxId: '20123456789' } as const;

@Injectable({ providedIn: 'root' })
export class DemoService {
  private wallet = inject(WalletService);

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
      this.airdropMessage.set('Recibiste 0.5 SOL de prueba para las fees de red.');
    } catch {
      this.airdropMessage.set('El faucet de Devnet está saturado. Probá de nuevo en unos segundos.');
    } finally {
      this.airdropBusy.set(false);
    }
  }
}
