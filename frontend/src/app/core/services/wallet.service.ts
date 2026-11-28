import { Injectable, computed, signal } from '@angular/core';
import { Connection, LAMPORTS_PER_SOL, PublicKey, Transaction } from '@solana/web3.js';
import { getAssociatedTokenAddress } from '@solana/spl-token';
import { environment } from '../../../environments/environment';

interface PhantomProvider {
  publicKey: PublicKey | null;
  connect(): Promise<{ publicKey: PublicKey }>;
  disconnect(): Promise<void>;
  signTransaction(tx: Transaction): Promise<Transaction>;
  signAllTransactions(txs: Transaction[]): Promise<Transaction[]>;
}

@Injectable({ providedIn: 'root' })
export class WalletService {
  readonly connection = new Connection(environment.rpcUrl, 'confirmed');
  readonly publicKey = signal<PublicKey | null>(null);
  readonly solBalance = signal(0);
  readonly usdcBalance = signal(0);
  readonly connected = computed(() => this.publicKey() !== null);
  readonly addressCopied = signal(false);
  readonly shortAddress = computed(() => {
    const pk = this.publicKey()?.toBase58();
    return pk ? `${pk.slice(0, 4)}…${pk.slice(-4)}` : '';
  });

  async copyAddress(): Promise<void> {
    const pk = this.publicKey()?.toBase58();
    if (!pk) return;
    try {
      await navigator.clipboard.writeText(pk);
      this.addressCopied.set(true);
      setTimeout(() => this.addressCopied.set(false), 1600);
    } catch {
      // El portapapeles no está disponible en algunos contextos (HTTP, iframe).
    }
  }

  get provider(): PhantomProvider | undefined {
    return (window as any).solana ?? (window as any).solflare;
  }

  async connect(): Promise<void> {
    if (!this.provider) {
      if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        // Abre esta misma página dentro del navegador de la app de Phantom.
        const url = encodeURIComponent(window.location.href);
        const ref = encodeURIComponent(window.location.origin);
        window.location.href = `https://phantom.app/ul/browse/${url}?ref=${ref}`;
      } else {
        window.open('https://phantom.app/download', '_blank');
      }
      return;
    }
    const { publicKey } = await this.provider.connect();
    this.publicKey.set(publicKey);
    await this.refreshBalances();
  }

  async disconnect(): Promise<void> {
    await this.provider?.disconnect();
    this.publicKey.set(null);
  }

  async refreshBalances(): Promise<void> {
    const pk = this.publicKey();
    if (!pk) return;
    this.solBalance.set((await this.connection.getBalance(pk)) / LAMPORTS_PER_SOL);
    if (!environment.usdcMint) return;
    try {
      const ata = await getAssociatedTokenAddress(new PublicKey(environment.usdcMint), pk);
      const bal = await this.connection.getTokenAccountBalance(ata);
      this.usdcBalance.set(bal.value.uiAmount ?? 0);
    } catch {
      this.usdcBalance.set(0);
    }
  }
}
