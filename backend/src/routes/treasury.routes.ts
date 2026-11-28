import { Router } from 'express';
import { checkInflowHandler, parseRuleHandler } from '../controllers/treasury.controller.js';

export const treasuryRouter = Router();
treasuryRouter.post('/parse-rule', parseRuleHandler);
treasuryRouter.get('/check-inflow/:walletAddress', checkInflowHandler);
