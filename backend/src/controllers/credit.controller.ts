import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { evaluateCredit } from '../services/scoring.service.js';
import { agentPublicKey } from '../services/signer.service.js';
import { COUNTRY_CODES } from '../services/kyc/identity-rules.js';
import { assertKycBinding } from '../services/kyc/kyc.service.js';

const bodySchema = z.object({
  countryCode: z.enum(COUNTRY_CODES).default('AR'),
  /** Identificador fiscal; `cuit` se mantiene por compatibilidad. */
  taxId: z.string().min(4).max(32).optional(),
  cuit: z.string().optional(),
  documentCountry: z.string().length(2).optional(),
  kycToken: z.string().optional(),
  walletAddress: z.string().min(32),
  requestedAmountUsdc: z.coerce.number().positive(),
  consentAccepted: z.union([z.literal(true), z.literal('true')]),
});

export async function evaluateCreditHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const body = bodySchema.parse(req.body);
    const taxId = (body.taxId ?? body.cuit ?? '').trim();
    if (body.countryCode === 'AR' && !/^\d{11}$/.test(taxId.replace(/\D/g, ''))) {
      return res.status(400).json({ error: 'CUIT/CUIL debe tener 11 dígitos' });
    }
    // Compuerta KYC: antes de consultar burós, puntuar o firmar, la wallet debe estar vinculada a esta identidad.
    assertKycBinding({ walletAddress: body.walletAddress, countryCode: body.countryCode, taxId, documentCountry: body.documentCountry, kycToken: body.kycToken });
    const result = await evaluateCredit({
      cuit: taxId.replace(/\D/g, '') || taxId,
      countryCode: body.countryCode,
      walletAddress: body.walletAddress,
      requestedAmountUsdc: body.requestedAmountUsdc,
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
