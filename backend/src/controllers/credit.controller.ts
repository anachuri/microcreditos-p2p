import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { evaluateCredit } from '../services/scoring.service.js';
import { agentPublicKey } from '../services/signer.service.js';
import { COUNTRY_CODES } from '../services/kyc/identity-rules.js';
import { assertKycBinding } from '../services/kyc/kyc.service.js';
import type { CountryCode } from '../types/credit.types.js';

const TAX_ID_PATTERNS: Record<CountryCode, { regex: RegExp; message: string }> = {
  AR: { regex: /^\d{11}$/, message: 'CUIT/CUIL debe tener 11 dígitos' },
  MX: { regex: /^[A-Z0-9]{12,13}$/i, message: 'RFC debe tener 12–13 caracteres alfanuméricos' },
  BR: { regex: /^(\d{11}|\d{14})$/, message: 'CPF debe tener 11 dígitos o CNPJ 14' },
  CO: { regex: /^\d{8,10}$/, message: 'NIT/Cédula debe tener 8–10 dígitos' },
  BO: { regex: /^\d{7,14}$/, message: 'NIT/CI debe tener 7–14 dígitos' },
  GLOBAL: { regex: /^[A-Z0-9]{5,20}$/i, message: 'Pasaporte/ID nacional debe tener 5–20 caracteres alfanuméricos' },
};

const bodySchema = z
  .object({
    countryCode: z.enum(COUNTRY_CODES).default('AR'),
    taxId: z.string().trim().max(40).optional(),
    /** Alias legacy: clientes anteriores mandan `cuit`. */
    cuit: z.string().trim().max(40).optional(),
    /** País emisor del documento (solo GLOBAL). */
    documentCountry: z.string().length(2).optional(),
    kycToken: z.string().optional(),
    walletAddress: z.string().min(32),
    requestedAmount: z.coerce.number().positive().optional(),
    /** Alias legacy: `requestedAmountUsdc`. */
    requestedAmountUsdc: z.coerce.number().positive().optional(),
    consentAccepted: z.union([z.literal(true), z.literal('true')]),
  })
  .superRefine((body, ctx) => {
    const rule = TAX_ID_PATTERNS[body.countryCode];
    if (!rule.regex.test(normalizedTaxId(body))) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['taxId'], message: rule.message });
    }
    if ((body.requestedAmount ?? body.requestedAmountUsdc) === undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['requestedAmount'], message: 'Monto requerido' });
    }
  });

/** El CUIT puede llegar con guiones; el resto de los identificadores se usan tal cual. */
function normalizedTaxId(body: { countryCode: CountryCode; taxId?: string; cuit?: string }): string {
  const raw = (body.taxId ?? body.cuit ?? '').trim();
  return body.countryCode === 'AR' ? raw.replace(/\D/g, '') : raw;
}

/** Multer sube `pdfFile` (nuevo) o `arcaPdf` (legacy) según el cliente. */
function pdfBuffer(req: Request): Buffer | undefined {
  const files = req.files as { [field: string]: Express.Multer.File[] } | undefined;
  return files?.['pdfFile']?.[0]?.buffer ?? files?.['arcaPdf']?.[0]?.buffer ?? req.file?.buffer;
}

export async function evaluateCreditHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const body = bodySchema.parse(req.body);
    const taxId = normalizedTaxId(body);
    // Compuerta KYC: antes de consultar burós, puntuar o firmar, la wallet debe estar vinculada a esta identidad.
    assertKycBinding({ walletAddress: body.walletAddress, countryCode: body.countryCode, taxId, documentCountry: body.documentCountry, kycToken: body.kycToken });
    const result = await evaluateCredit({
      countryCode: body.countryCode,
      taxId,
      walletAddress: body.walletAddress,
      requestedAmount: (body.requestedAmount ?? body.requestedAmountUsdc)!,
      consentAccepted: true,
      fiscalPdf: pdfBuffer(req),
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export function agentInfoHandler(_req: Request, res: Response) {
  res.json({ agentPublicKey });
}
