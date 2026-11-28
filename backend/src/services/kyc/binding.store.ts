import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

export interface IdentityBinding {
  verificationHash: string;
  walletAddress: string;
  countryCode: string;
  boundAt: number;
}

/**
 * Vínculo permanente verificationHash ↔ wallet. Memoria + archivo JSON opcional (KYC_STORE_FILE).
 * En serverless (Vercel) cada instancia tiene su propia memoria: en producción usar una base compartida.
 */
export class BindingStore {
  private byHash = new Map<string, IdentityBinding>();

  constructor(private file?: string) {
    if (file && existsSync(file)) {
      for (const b of JSON.parse(readFileSync(file, 'utf8')) as IdentityBinding[]) this.byHash.set(b.verificationHash, b);
    }
  }

  get(hash: string): IdentityBinding | undefined {
    return this.byHash.get(hash);
  }

  /** Sella el vínculo; devuelve 'conflict' si el hash ya está vinculado a otra wallet. */
  bind(binding: Omit<IdentityBinding, 'boundAt'>): 'created' | 'exists' | 'conflict' {
    const current = this.byHash.get(binding.verificationHash);
    if (current) return current.walletAddress === binding.walletAddress ? 'exists' : 'conflict';
    this.byHash.set(binding.verificationHash, { ...binding, boundAt: Date.now() });
    if (this.file) {
      try {
        // Escritura atómica: un corte a mitad de camino no deja el archivo ilegible.
        writeFileSync(`${this.file}.tmp`, JSON.stringify([...this.byHash.values()], null, 2));
        renameSync(`${this.file}.tmp`, this.file);
      } catch (err) {
        this.byHash.delete(binding.verificationHash);
        throw err;
      }
    }
    return 'created';
  }
}
