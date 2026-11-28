import { Router } from 'express';
import multer from 'multer';
import { agentInfoHandler, evaluateCreditHandler } from '../controllers/credit.controller.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024 } }); // < 4.5 MB, límite de body de Vercel

export const creditRouter = Router();
creditRouter.post(
  '/evaluate-credit',
  upload.fields([
    { name: 'pdfFile', maxCount: 1 },
    { name: 'arcaPdf', maxCount: 1 },
  ]),
  evaluateCreditHandler,
);
creditRouter.get('/agent', agentInfoHandler);
