import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from './config/env.js';
import { creditRouter } from './routes/credit.routes.js';
import { treasuryRouter } from './routes/treasury.routes.js';
import { kycRouter } from './routes/kyc.routes.js';
import { KycError } from './services/kyc/kyc.service.js';

export const app = express();
app.use(cors({ origin: env.CORS_ORIGIN }));
// rawBody para verificar la firma HMAC de los webhooks KYC.
app.use(express.json({ verify: (req, _res, buf) => ((req as { rawBody?: Buffer }).rawBody = buf) }));

app.get('/health', (_req, res) => res.json({ ok: true }));
// En Vercel "/" llega a la función en vez del index.html estático; el router de Angular vuelve a "/".
app.get('/', (_req, res) => res.redirect(302, '/index.html'));
app.use('/api', creditRouter);
app.use('/api/treasury', treasuryRouter);
app.use('/api/kyc', kycRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof KycError) return res.status(err.status).json({ code: err.code, message: err.message });
  if (err instanceof ZodError) return res.status(400).json({ error: err.flatten() });
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'El PDF de ARCA supera 4 MB. Subí un archivo más liviano.' });
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno' });
});

// Vercel usa src/app.ts como entrada de la función Express.
export default app;
