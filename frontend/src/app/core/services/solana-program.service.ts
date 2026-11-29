import { Injectable, inject, signal } from '@angular/core';
import { AnchorProvider, BN, Program, type Idl } from '@coral-xyz/anchor';
import { TOKEN_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddress } from '@solana/spl-token';
import { Ed25519Program, PublicKey, SYSVAR_INSTRUCTIONS_PUBKEY, SystemProgram } from '@solana/web3.js';
import bs58 from 'bs58';
import idl from '../idl/microcredit_pool.json';
import { environment } from '../../../environments/environment';
import type { CreditEvaluation } from './ai-agent.service';
import { I18nService } from '../i18n/i18n.service';
import { WalletService } from './wallet.service';

const USDC_DECIMALS = 6;
// Trunca a 6 decimales, tolerando el error de punto flotante (8.37 * 1e6 = 8369999.999…).
const toBaseUnits = (usdc: number) => new BN(Math.floor(Math.round(usdc * 10 ** (USDC_DECIMALS + 3)) / 1000));

/** Debe coincidir con utils/ed25519.rs::build_agent_message del programa. */
function buildAgentMessage(borrower: PublicKey, amount: BN, score: number, hash: Buffer, expiryTs: number): Uint8Array {
  return Buffer.concat([
    borrower.toBuffer(),
    amount.toArrayLike(Buffer, 'le', 8),
    Buffer.from([score]),
    hash,
    new BN(expiryTs).toTwos(64).toArrayLike(Buffer, 'le', 8),
  ]);
}

/** Ahorro del usuario en el pool (LenderPosition). */
export interface SavingsPosition {
  depositedUsdc: number;
  lockedUsdc: number;
  availableUsdc: number;
}

export interface PoolMetrics {
  totalLiquidity: number;
  totalBorrowed: number;
  interestRateBps: number;
  reserveFundBalance: number;
}

@Injectable({ providedIn: 'root' })
export class SolanaProgramService {
  private wallet = inject(WalletService);
  private i18n = inject(I18nService);
  readonly lastTxSignature = signal<string | null>(null);
  /** Compartido entre Tesorería y Pedir Crédito para recalcular el límite al depositar. */
  readonly savings = signal<SavingsPosition | null>(null);

  private get program(): Program {
    const provider = new AnchorProvider(this.wallet.connection, this.wallet.provider as any, { commitment: 'confirmed' });
    return new Program(idl as Idl, provider);
  }

  private pda(...seeds: (string | PublicKey)[]): PublicKey {
    const buffers = seeds.map((s) => (typeof s === 'string' ? Buffer.from(s) : s.toBuffer()));
    return PublicKey.findProgramAddressSync(buffers, new PublicKey(environment.programId))[0];
  }

  /** PDA del ahorro del usuario en el pool, o null si nunca depositó (colateral opcional). */
  private async borrowerPosition(user: PublicKey): Promise<PublicKey | null> {
    const position = this.pda('lender', user);
    const info = await this.wallet.connection.getAccountInfo(position);
    return info?.owner.equals(this.program.programId) ? position : null;
  }

  /** Crea la cuenta USDC del usuario si todavía no existe (primer préstamo sin haber recibido USDC). */
  private createUsdcAtaIx(user: PublicKey, ata: PublicKey) {
    return createAssociatedTokenAccountIdempotentInstruction(user, ata, user, new PublicKey(environment.usdcMint));
  }

  private async userUsdcAta(user: PublicKey): Promise<PublicKey> {
    return getAssociatedTokenAddress(new PublicKey(environment.usdcMint), user);
  }

  async fetchPoolMetrics(): Promise<PoolMetrics | null> {
    try {
      const pool: any = await (this.program.account as any)['poolState'].fetch(this.pda('pool_state'));
      return {
        totalLiquidity: pool.totalLiquidity.toNumber() / 10 ** USDC_DECIMALS,
        totalBorrowed: pool.totalBorrowed.toNumber() / 10 ** USDC_DECIMALS,
        interestRateBps: pool.interestRateBps,
        reserveFundBalance: pool.reserveFundBalance.toNumber() / 10 ** USDC_DECIMALS,
      };
    } catch {
      return null;
    }
  }

  async refreshSavings(): Promise<SavingsPosition | null> {
    const user = this.wallet.publicKey();
    if (!user) {
      this.savings.set(null);
      return null;
    }
    try {
      const pos: any = await (this.program.account as any)['lenderPosition'].fetch(this.pda('lender', user));
      const deposited = pos.deposited.toNumber() / 10 ** USDC_DECIMALS;
      const locked = pos.lockedAsCollateral.toNumber() / 10 ** USDC_DECIMALS;
      this.savings.set({ depositedUsdc: deposited, lockedUsdc: locked, availableUsdc: Math.max(0, deposited - locked) });
    } catch {
      this.savings.set({ depositedUsdc: 0, lockedUsdc: 0, availableUsdc: 0 });
    }
    return this.savings();
  }

  /** Cantidad de préstamos activos del pool (cuenta LoanAccount con status Active). */
  async fetchActiveLoanCount(): Promise<number> {
    try {
      const loans: any[] = await (this.program.account as any)['loanAccount'].all();
      return loans.filter((l) => Object.keys(l.account.status)[0] === 'active').length;
    } catch {
      return 0;
    }
  }

  /** Ahorro del usuario en la Tesorería: depositado y bloqueado como garantía. */
  async fetchUserSavings(): Promise<{ deposited: number; locked: number }> {
    const user = this.wallet.publicKey();
    if (!user) return { deposited: 0, locked: 0 };
    try {
      const position: any = await (this.program.account as any)['lenderPosition'].fetch(this.pda('lender', user));
      return {
        deposited: position.deposited.toNumber() / 10 ** USDC_DECIMALS,
        locked: position.lockedAsCollateral.toNumber() / 10 ** USDC_DECIMALS,
      };
    } catch {
      return { deposited: 0, locked: 0 };
    }
  }

  async depositLiquidity(amountUsdc: number): Promise<string> {
    const lender = this.requireWallet();
    // Cuentas explícitas: el resolver automático de Anchor entra en loop en el navegador.
    const sig = await this.program.methods['depositLiquidity'](toBaseUnits(amountUsdc))
      .accountsStrict({
        ...this.poolAccounts(),
        lender,
        lenderPosition: this.pda('lender', lender),
        lenderToken: await this.userUsdcAta(lender),
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    return this.done(sig);
  }

  async withdrawLiquidity(amountUsdc: number): Promise<string> {
    const lender = this.requireWallet();
    const sig = await this.program.methods['withdrawLiquidity'](toBaseUnits(amountUsdc))
      .accountsStrict({
        ...this.poolAccounts(),
        lender,
        lenderPosition: this.pda('lender', lender),
        lenderToken: await this.userUsdcAta(lender),
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
    return this.done(sig);
  }

  /** Arma [Ed25519SigVerify(agente), request_loan] en la misma transacción. */
  async requestLoan(evaluation: CreditEvaluation, agentPublicKey: string): Promise<string> {
    const borrower = this.requireWallet();
    const borrowerToken = await this.userUsdcAta(borrower);
    const signature = bs58.decode(evaluation.signature);
    const hashBytes = Buffer.from(evaluation.verificationHash.replace(/^0x/, ''), 'hex');
    const hash = Array.from(hashBytes);
    const message = buildAgentMessage(borrower, toBaseUnits(evaluation.maxApprovedUsdc), evaluation.score, hashBytes, evaluation.expiryTs);
    const ed25519Ix = Ed25519Program.createInstructionWithPublicKey({
      publicKey: new PublicKey(agentPublicKey).toBytes(),
      message,
      signature,
    });
    const sig = await this.program.methods['requestLoan'](
      toBaseUnits(evaluation.maxApprovedUsdc),
      evaluation.score,
      hash,
      new BN(evaluation.expiryTs),
      Array.from(signature),
    )
      .accountsStrict({
        ...this.poolAccounts(),
        ...this.loanAccounts(borrower),
        borrower,
        borrowerToken,
        borrowerPosition: await this.borrowerPosition(borrower),
        instructionsSysvar: SYSVAR_INSTRUCTIONS_PUBKEY,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      } as any)
      .preInstructions([this.createUsdcAtaIx(borrower, borrowerToken), ed25519Ix])
      .rpc();
    return this.done(sig);
  }

  async repayLoan(): Promise<string> {
    const borrower = this.requireWallet();
    const sig = await this.program.methods['repayLoan']()
      .accountsStrict({
        ...this.poolAccounts(),
        ...this.loanAccounts(borrower),
        reserveFund: this.pda('reserve_fund'),
        borrower,
        borrowerToken: await this.userUsdcAta(borrower),
        borrowerPosition: await this.borrowerPosition(borrower),
        tokenProgram: TOKEN_PROGRAM_ID,
      } as any)
      .rpc();
    return this.done(sig);
  }

  private poolAccounts() {
    return { poolState: this.pda('pool_state'), poolVault: this.pda('pool_vault') };
  }

  private loanAccounts(borrower: PublicKey) {
    return { loanAccount: this.pda('loan', borrower), userReputation: this.pda('reputation', borrower) };
  }

  private requireWallet(): PublicKey {
    const pk = this.wallet.publicKey();
    if (!pk) throw new Error(this.i18n.t().common.connectWalletFirst);
    return pk;
  }

  private async done(sig: string): Promise<string> {
    this.lastTxSignature.set(sig);
    await Promise.all([this.wallet.refreshBalances(), this.refreshSavings()]);
    return sig;
  }
}
