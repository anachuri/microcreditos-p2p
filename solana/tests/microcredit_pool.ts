import * as anchor from "@coral-xyz/anchor";
import { BN, Program } from "@coral-xyz/anchor";
import {
  createMint,
  getAccount,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import {
  Ed25519Program,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SYSVAR_INSTRUCTIONS_PUBKEY,
} from "@solana/web3.js";
import { createHash } from "crypto";
import { expect } from "chai";
import nacl from "tweetnacl";
import { MicrocreditPool } from "../target/types/microcredit_pool";

const USDC = (n: number) => new BN(Math.round(n * 1_000_000));

describe("microcredit_pool", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.MicrocreditPool as Program<MicrocreditPool>;
  const conn = provider.connection;
  const admin = (provider.wallet as anchor.Wallet).payer;

  const agent = Keypair.generate();
  const lender = Keypair.generate();
  const borrower = Keypair.generate();
  const saver = Keypair.generate();
  let mint: PublicKey;
  const ata: Record<string, PublicKey> = {};

  const pda = (...seeds: (string | PublicKey)[]) =>
    PublicKey.findProgramAddressSync(
      seeds.map((s) => (typeof s === "string" ? Buffer.from(s) : s.toBuffer())),
      program.programId,
    )[0];
  const poolState = pda("pool_state");
  const poolVault = pda("pool_vault");
  const reserveFund = pda("reserve_fund");

  function agentMessage(user: PublicKey, amount: BN, score: number, hash: Buffer, expiry: BN) {
    return Buffer.concat([
      user.toBuffer(),
      amount.toArrayLike(Buffer, "le", 8),
      Buffer.from([score]),
      hash,
      expiry.toTwos(64).toArrayLike(Buffer, "le", 8),
    ]);
  }

  async function requestLoan(
    user: Keypair,
    amount: BN,
    score: number,
    opts: { signer?: Keypair; withPosition?: boolean } = {},
  ) {
    const signer = opts.signer ?? agent;
    const hash = createHash("sha256").update(`20123456789${score}${Date.now()}`).digest();
    const expiry = new BN(Math.floor(Date.now() / 1000) + 600);
    const msg = agentMessage(user.publicKey, amount, score, hash, expiry);
    const sig = nacl.sign.detached(msg, signer.secretKey);
    return program.methods
      .requestLoan(amount, score, Array.from(hash), expiry, Array.from(sig))
      .accountsPartial({
        borrower: user.publicKey,
        borrowerToken: ata[user.publicKey.toBase58()],
        borrowerPosition: opts.withPosition ? pda("lender", user.publicKey) : null,
        instructionsSysvar: SYSVAR_INSTRUCTIONS_PUBKEY,
      })
      .preInstructions([
        Ed25519Program.createInstructionWithPublicKey({
          publicKey: signer.publicKey.toBytes(),
          message: msg,
          signature: sig,
        }),
      ])
      .signers([user])
      .rpc();
  }

  async function expectError(p: Promise<unknown>, code: string) {
    try {
      await p;
      expect.fail(`se esperaba ${code}`);
    } catch (e: any) {
      expect(e?.error?.errorCode?.code ?? String(e)).to.contain(code);
    }
  }

  const balance = async (user: Keypair) =>
    Number((await getAccount(conn, ata[user.publicKey.toBase58()])).amount);

  before(async () => {
    for (const kp of [lender, borrower, saver]) {
      await conn.confirmTransaction(await conn.requestAirdrop(kp.publicKey, 2 * LAMPORTS_PER_SOL));
    }
    mint = await createMint(conn, admin, admin.publicKey, null, 6);
    for (const [kp, amount] of [
      [lender, 10_000],
      [borrower, 10],
      [saver, 200],
    ] as const) {
      const acc = await getOrCreateAssociatedTokenAccount(conn, admin, mint, kp.publicKey);
      ata[kp.publicKey.toBase58()] = acc.address;
      await mintTo(conn, admin, mint, acc.address, admin, BigInt(amount * 1_000_000));
    }
  });

  it("initialize_pool", async () => {
    await program.methods
      .initializePool(500, agent.publicKey)
      .accounts({ authority: admin.publicKey, usdcMint: mint })
      .rpc();
    const pool = await program.account.poolState.fetch(poolState);
    expect(pool.agentPubkey.toBase58()).to.eq(agent.publicKey.toBase58());
    expect(pool.interestRateBps).to.eq(500);
    expect(pool.maxUnsecuredBps).to.eq(500);
  });

  it("deposit_liquidity / withdraw_liquidity", async () => {
    await program.methods
      .depositLiquidity(USDC(5_000))
      .accounts({ lender: lender.publicKey, lenderToken: ata[lender.publicKey.toBase58()] })
      .signers([lender])
      .rpc();
    await program.methods
      .withdrawLiquidity(USDC(1_000))
      .accounts({ lender: lender.publicKey, lenderToken: ata[lender.publicKey.toBase58()] })
      .signers([lender])
      .rpc();
    const pool = await program.account.poolState.fetch(poolState);
    expect(pool.totalLiquidity.toString()).to.eq(USDC(4_000).toString());
    expect(Number((await getAccount(conn, poolVault)).amount)).to.eq(4_000_000_000);
  });

  it("withdraw_liquidity devuelve errores semánticos", async () => {
    const withdraw = (amount: BN) =>
      program.methods
        .withdrawLiquidity(amount)
        .accounts({ lender: lender.publicKey, lenderToken: ata[lender.publicKey.toBase58()] })
        .signers([lender])
        .rpc();
    await expectError(withdraw(new BN(0)), "InvalidAmount");
    await expectError(withdraw(USDC(4_001)), "InsufficientLiquidity");
  });

  it("pause_pool: solo la autoridad pausa y el pool rechaza depósitos", async () => {
    await expectError(
      program.methods.pausePool(true).accounts({ authority: lender.publicKey }).signers([lender]).rpc(),
      "Unauthorized",
    );
    await program.methods.pausePool(true).accounts({ authority: admin.publicKey }).rpc();
    expect((await program.account.poolState.fetch(poolState)).isPaused).to.eq(true);
    await expectError(
      program.methods
        .depositLiquidity(USDC(1))
        .accounts({ lender: lender.publicKey, lenderToken: ata[lender.publicKey.toBase58()] })
        .signers([lender])
        .rpc(),
      "PoolPaused",
    );
    await program.methods.pausePool(false).accounts({ authority: admin.publicKey }).rpc();
    expect((await program.account.poolState.fetch(poolState)).isPaused).to.eq(false);
  });

  it("request_loan rechaza firma de otra clave", async () => {
    await expectError(requestLoan(borrower, USDC(50), 70, { signer: Keypair.generate() }), "InvalidAgentSignature");
  });

  it("request_loan rechaza score < 60", async () => {
    await expectError(requestLoan(borrower, USDC(50), 59), "ScoreTooLow");
  });

  it("request_loan sin ahorro respeta el tope de onboarding (50 USDC)", async () => {
    await expectError(requestLoan(borrower, USDC(51), 95), "ExceedsCreditLimit");
  });

  it("request_loan desembolsa con firma válida del agente", async () => {
    const before = await balance(borrower);
    await requestLoan(borrower, USDC(50), 70);
    expect((await balance(borrower)) - before).to.eq(50_000_000);
    const loan = await program.account.loanAccount.fetch(pda("loan", borrower.publicKey));
    expect(loan.amountToRepay.toString()).to.eq(USDC(52.5).toString());
    expect(loan.status).to.deep.eq({ active: {} });
  });

  it("liquidate_collateral falla si el préstamo no venció", async () => {
    await expectError(
      program.methods
        .liquidateCollateral()
        .accountsPartial({ keeper: admin.publicKey, borrower: borrower.publicKey, borrowerPosition: null })
        .rpc(),
      "LoanNotOverdue",
    );
  });

  it("repay_loan actualiza reputación y ReserveFund", async () => {
    await program.methods
      .repayLoan()
      .accountsPartial({
        borrower: borrower.publicKey,
        borrowerToken: ata[borrower.publicKey.toBase58()],
        borrowerPosition: null,
      })
      .signers([borrower])
      .rpc();
    const rep = await program.account.userReputation.fetch(pda("reputation", borrower.publicKey));
    expect(rep.loansRepaid).to.eq(1);
    expect(rep.currentScore).to.eq(75);
    // 1% del interés (2.5 USDC) va al fondo de reserva.
    expect(Number((await getAccount(conn, reserveFund)).amount)).to.eq(25_000);
    expect(await conn.getAccountInfo(pda("loan", borrower.publicKey))).to.be.null;
  });

  it("ahorro como colateral: score 90+ habilita 2.5x y bloquea el retiro", async () => {
    await program.methods
      .depositLiquidity(USDC(100))
      .accounts({ lender: saver.publicKey, lenderToken: ata[saver.publicKey.toBase58()] })
      .signers([saver])
      .rpc();

    await expectError(requestLoan(saver, USDC(251), 92, { withPosition: true }), "ExceedsCreditLimit");
    await requestLoan(saver, USDC(250), 92, { withPosition: true });

    const position = await program.account.lenderPosition.fetch(pda("lender", saver.publicKey));
    expect(position.lockedAsCollateral.toString()).to.eq(USDC(100).toString());
    await expectError(
      program.methods
        .withdrawLiquidity(USDC(1))
        .accounts({ lender: saver.publicKey, lenderToken: ata[saver.publicKey.toBase58()] })
        .signers([saver])
        .rpc(),
      "CollateralLocked",
    );
  });

  it("repay_loan exige borrower_position si hay colateral bloqueado", async () => {
    await expectError(
      program.methods
        .repayLoan()
        .accountsPartial({
          borrower: saver.publicKey,
          borrowerToken: ata[saver.publicKey.toBase58()],
          borrowerPosition: null,
        })
        .signers([saver])
        .rpc(),
      "CollateralLocked",
    );
  });

  it("repay_loan libera el colateral", async () => {
    await program.methods
      .repayLoan()
      .accountsPartial({
        borrower: saver.publicKey,
        borrowerToken: ata[saver.publicKey.toBase58()],
        borrowerPosition: pda("lender", saver.publicKey),
      })
      .signers([saver])
      .rpc();
    const position = await program.account.lenderPosition.fetch(pda("lender", saver.publicKey));
    expect(position.lockedAsCollateral.toNumber()).to.eq(0);
  });
});
