import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import { env } from './config/env.js';
import { creditRouter } from './routes/credit.routes.js';
import { treasuryRouter } from './routes/treasury.routes.js';

export const app = express();
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));
// En Vercel "/" llega a la función en vez del index.html estático; el router de Angular vuelve a "/".
app.get('/', (_req, res) => res.redirect(302, '/index.html'));
app.use('/api', creditRouter);
app.use('/api/treasury', treasuryRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) return res.status(400).json({ error: err.flatten() });
  console.error(err);
  res.status(500).json({ error: 'Error interno' });
});

// Vercel usa src/app.ts como entrada de la función Express.
export default app;
