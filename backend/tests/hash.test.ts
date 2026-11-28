import { describe, expect, it } from 'vitest';
import { verificationHash } from '../src/utils/hash.js';

describe('verificationHash', () => {
  it('es determinístico y de 32 bytes', () => {
    const a = verificationHash('20123456789', 84, 1732800000);
    expect(a).toHaveLength(32);
    expect(a.equals(verificationHash('20123456789', 84, 1732800000))).toBe(true);
  });
});
