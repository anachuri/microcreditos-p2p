import { Router } from 'express';
import { startSessionHandler, verifyWebhookHandler } from '../controllers/kyc.controller.js';

export const kycRouter = Router();
kycRouter.post('/start-session', startSessionHandler);
kycRouter.post('/verify-webhook', verifyWebhookHandler);
