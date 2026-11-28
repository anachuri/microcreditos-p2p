import type { NextFunction, Request, Response } from 'express';
import { PublicKey } from '@solana/web3.js';
import { z } from 'zod';
import { env } from '../config/env.js';
import { COUNTRY_CODES } from '../services/kyc/identity-rules.js';
import { handleVerificationResult, startSession, verifyWebhookSignature } from '../services/kyc/kyc.service.js';

export const walletSchema = z.string().refine((v) => {
  try {
    new PublicKey(v);
    return true;
  } catch {
    return false;
  }
}, 'Wallet inválida');

const startSchema = z.object({
  walletAddress: walletSchema,
  countryCode: z.enum(COUNTRY_CODES),
  taxId: z.string().min(4).max(32),
  documentCountry: z.string().length(2).optional(),
});

const demoResultSchema = z.object({
  sessionId: z.string().min(16).max(4096),
  result: z.object({
    status: z.enum(['APPROVED', 'DECLINED', 'PENDING']),
    livenessScore: z.number().min(0).max(1),
    document: z.object({
      type: z.enum(['NATIONAL_ID', 'PASSPORT', 'DRIVERS_LICENSE']),
      country: z.string(),
      number: z.string().min(1),
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }),
    legalRepresentativeOf: z.array(z.string()).optional(),
  }),
});

export function startSessionHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(startSession(startSchema.parse(req.body)));
  } catch (err) {
    next(err);
  }
}

/** Webhook firmado del proveedor; con KYC_DEMO_MODE acepta además el resultado del simulador (header x-kyc-demo). */
export function verifyWebhookHandler(req: Request & { rawBody?: Buffer }, res: Response, next: NextFunction) {
  try {
    if (verifyWebhookSignature(req.rawBody, req.header('x-signature'))) return res.json(handleVerificationResult(req.body, { demo: false }));
    if (env.KYC_DEMO_MODE && req.header('x-kyc-demo') === 'true') {
      return res.json(handleVerificationResult(demoResultSchema.parse(req.body), { demo: true }));
    }
    res.status(401).json({ code: 'INVALID_SIGNATURE', message: 'Firma del webhook inválida' });
  } catch (err) {
    next(err);
  }
}
