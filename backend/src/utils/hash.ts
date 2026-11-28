import { createHash } from 'node:crypto';

/** SHA-256(cuit + score + timestamp). Nunca se envía el CUIT on-chain. */
export function verificationHash(cuit: string, score: number, timestamp: number): Buffer {
  return createHash('sha256').update(`${cuit}${score}${timestamp}`).digest();
}
