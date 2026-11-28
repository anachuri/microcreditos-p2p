import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { evaluateCredit } from '../services/scoring.service.js';
import { agentPublicKey } from '../services/signer.service.js';
import type { CountryCode } from '../types/credit.types.js';

const COUNTRIES = ['AR', 'MX', 'BR', 'CO', 'BO', 'GLOBAL'] as const;

const TAX_ID_PATTERNS: Record<CountryCode, { regex: RegExp | null; message: string }> = {
  AR: { regex: /^\d{11}$/, message: 'CUIT/CUIL debe tener 11 dígitos' },
  MX: { regex: /^[A-Z0-9]{12,13}$/i, message: 'RFC debe tener 12–13 caracteres alfanuméricos' },
  BR: { regex: /^(\d{11}|\d{14})$/, message: 'CPF debe tener 11 dígitos o CNPJ 14' },
  CO: { regex: /^\d{8,10}$/, message: 'NIT/Cédula debe tener 8–10 dígitos' },
  BO: { regex: /^\d{7,14}$/, message: 'NIT/CI debe tener 7–14 dígitos' },
  GLOBAL: { regex: null, message: '' },
};

const bodySchema = z
  .object({
    countryCode: z.enum(COUNTRIES).default('AR'),
    taxId: z.string().trim().max(40).optional(),
    /** Alias legacy: clientes anteriores mandan `cuit`. */
    cuit: z.string().trim().max(40).optional(),
    walletAddress: z.string().min(32),
    requestedAmount: z.coerce.number().positive().optional(),
    /** Alias legacy: `requestedAmountUsdc`. */
    requestedAmountUsdc: z.coerce.number().positive().optional(),
    consentAccepted: z.union([z.literal(true), z.literal('true')]),
  })
  .superRefine((body, ctx) => {
    const taxId = body.taxId ?? body.cuit ?? '';
    const rule = TAX_ID_PATTERNS[body.countryCode];
    if (rule.regex && !rule.regex.test(taxId)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['taxId'], message: rule.message });
    }
    if ((body.requestedAmount ?? body.requestedAmountUsdc) === undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['requestedAmount'], message: 'Monto requerido' });
    }
  });

/** Multer sube `pdfFile` (nuevo) o `arcaPdf` (legacy) según el cliente. */
function pdfBuffer(req: Request): Buffer | undefined {
  const files = req.files as { [field: string]: Express.Multer.File[] } | undefined;
  return files?.['pdfFile']?.[0]?.buffer ?? files?.['arcaPdf']?.[0]?.buffer ?? req.file?.buffer;
}

export async function evaluateCreditHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const body = bodySchema.parse(req.body);
    const result = await evaluateCredit({
      countryCode: body.countryCode,
      taxId: body.taxId ?? body.cuit ?? '',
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
