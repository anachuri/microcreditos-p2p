// Inicializa PoolState/PoolVault/ReserveFund en Devnet.
// Uso: ANCHOR_PROVIDER_URL=https://api.devnet.solana.com ANCHOR_WALLET=~/.config/solana/id.json \
//      npx ts-node scripts/init-devnet.ts <AGENT_PUBKEY> [USDC_MINT] [INTEREST_BPS]
import * as anchor from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { MicrocreditPool } from "../target/types/microcredit_pool";

const CIRCLE_DEVNET_USDC = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

async function main() {
  const [agentArg, mintArg = CIRCLE_DEVNET_USDC, bpsArg = "500"] = process.argv.slice(2);
  if (!agentArg) throw new Error("Falta AGENT_PUBKEY");
  if (!/^\d+$/.test(bpsArg) || Number(bpsArg) > 10_000) {
    throw new Error(`INTEREST_BPS debe ser un entero entre 0 y 10000 (500 = 5%), recibido: ${bpsArg}`);
  }
  anchor.setProvider(anchor.AnchorProvider.env());
  const program = anchor.workspace.MicrocreditPool as anchor.Program<MicrocreditPool>;
  const [poolState] = PublicKey.findProgramAddressSync([Buffer.from("pool_state")], program.programId);

  if (await program.provider.connection.getAccountInfo(poolState)) {
    console.log("Pool ya inicializado:", poolState.toBase58());
  } else {
    const sig = await program.methods
      .initializePool(Number(bpsArg), new PublicKey(agentArg))
      .accounts({ authority: program.provider.publicKey!, usdcMint: new PublicKey(mintArg) })
      .rpc();
    console.log("initialize_pool:", sig);
  }
  const pool = await program.account.poolState.fetch(poolState);
  console.log({
    poolState: poolState.toBase58(),
    agent: pool.agentPubkey.toBase58(),
    usdcMint: pool.usdcMint.toBase58(),
    interestRateBps: pool.interestRateBps,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
