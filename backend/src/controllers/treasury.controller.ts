import type { NextFunction, Request, Response } from 'express';
import { PublicKey } from '@solana/web3.js';
import { z } from 'zod';
import { checkInflow, parseRule } from '../services/treasury.service.js';

const wallet = z.string().refine((v) => {
  try {
    new PublicKey(v);
    return true;
  } catch {
    return false;
  }
}, 'Wallet inválida');

const parseRuleSchema = z.object({
  walletAddress: wallet,
  naturalLanguageRule: z.string().min(3).max(500),
  currentUsdcBalance: z.coerce.number().min(0).default(0),
});

const inflowQuerySchema = z.object({
  since: z.coerce.number().int().positive().optional(),
  percentage: z.coerce.number().min(1).max(100).optional(),
});

export async function parseRuleHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await parseRule(parseRuleSchema.parse(req.body)));
  } catch (err) {
    next(err);
  }
}

export async function checkInflowHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const address = wallet.parse(req.params.walletAddress);
    const { since, percentage } = inflowQuerySchema.parse(req.query);
    res.json(await checkInflow(address, { sinceTs: since, percentage }));
  } catch (err) {
    next(err);
  }
}
