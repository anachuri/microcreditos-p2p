import path from 'node:path';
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
app.use('/api', creditRouter);
app.use('/api/treasury', treasuryRouter);
app.use('/api/kyc', kycRouter);

// Frontend Angular compilado por `npm run build:web`; en Vercel se incluye en la función (vercel.json).
// En Vercel public/ lo sirve la CDN y "/" llega a la función: se redirige al index.html estático.
if (process.env.VERCEL) app.get('/', (_req, res) => res.redirect(302, '/index.html'));
const webRoot = path.join(process.cwd(), 'public');
app.use(express.static(webRoot));
app.get(/^\/(?!api\/|health$).*/, (_req, res, next) =>
  res.sendFile(path.join(webRoot, 'index.html'), (err) => err && next()),
);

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
