import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { evaluateCredit } from '../services/scoring.service.js';
import { agentPublicKey } from '../services/signer.service.js';

const bodySchema = z.object({
  cuit: z.string().regex(/^\d{11}$/, 'CUIT/CUIL debe tener 11 dígitos'),
  walletAddress: z.string().min(32),
  requestedAmountUsdc: z.coerce.number().positive(),
  consentAccepted: z.union([z.literal(true), z.literal('true')]),
});

export async function evaluateCreditHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const body = bodySchema.parse(req.body);
    const result = await evaluateCredit({
      ...body,
      consentAccepted: true,
      arcaPdf: req.file?.buffer,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export function agentInfoHandler(_req: Request, res: Response) {
  res.json({ agentPublicKey });
}
