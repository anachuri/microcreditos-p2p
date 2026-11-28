import { Keypair, PublicKey } from '@solana/web3.js';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { env } from '../config/env.js';

const agent = Keypair.fromSecretKey(bs58.decode(env.AGENT_PRIVATE_KEY));

export const agentPublicKey = agent.publicKey.toBase58();

/** Debe coincidir byte a byte con utils/ed25519.rs::build_agent_message. */
export function buildAgentMessage(borrower: string, amountBaseUnits: bigint, score: number, hash: Buffer, expiryTs: number): Buffer {
  const buf = Buffer.alloc(32 + 8 + 1 + 32 + 8);
  let o = 0;
  new PublicKey(borrower).toBuffer().copy(buf, o); o += 32;
  buf.writeBigUInt64LE(amountBaseUnits, o); o += 8;
  buf.writeUInt8(score, o); o += 1;
  hash.copy(buf, o); o += 32;
  buf.writeBigInt64LE(BigInt(expiryTs), o);
  return buf;
}

export function signMessage(message: Buffer): string {
  return bs58.encode(nacl.sign.detached(message, agent.secretKey));
}
