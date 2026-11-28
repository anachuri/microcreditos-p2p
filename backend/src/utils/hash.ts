import { createHash } from 'node:crypto';

/** SHA-256(countryCode:taxId + score + timestamp). Nunca se envía el tax ID on-chain. */
export function verificationHash(identityKey: string, score: number, timestamp: number): Buffer {
  return createHash('sha256').update(`${identityKey}${score}${timestamp}`).digest();
}
