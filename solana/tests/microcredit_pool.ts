import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { expect } from "chai";
import { MicrocreditPool } from "../target/types/microcredit_pool";

describe("microcredit_pool", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.MicrocreditPool as Program<MicrocreditPool>;

  it("initialize_pool", async () => {
    // TODO: crear mint USDC de prueba, keypair del agente y llamar initialize_pool(500, agent.publicKey)
    expect(program.programId).to.not.be.undefined;
  });

  it.skip("deposit_liquidity / withdraw_liquidity");
  it.skip("request_loan con Ed25519SigVerify del agente");
  it.skip("request_loan rechaza score < 60 y firma inválida");
  it.skip("repay_loan actualiza UserReputation y ReserveFund");
  it.skip("liquidate_collateral ejecuta la cascada");
});
