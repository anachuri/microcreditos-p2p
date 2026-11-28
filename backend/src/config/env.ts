import 'dotenv/config';
import { z } from 'zod';

/** Trata `VAR=` (vacía, como en .env.example) igual que una variable no definida. */
const blankAsUnset = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === '' ? undefined : v), s);

const schema = z.object({
  PORT: z.coerce.number().default(3000),
  CORS_ORIGIN: z.string().default('http://localhost:4200'),
  SOLANA_RPC_URL: z.string().url().default('https://api.devnet.solana.com'),
  PROGRAM_ID: z.string().default('GZnzjmWZyJvbFKeJkHGw2Z11333dyjFfHEUGqoEE9shr'),
  USDC_MINT: z.string().default('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'),
  KYC_PROVIDER: z.enum(['didit', 'sumsub', 'veriff']).default('didit'),
  KYC_API_KEY: blankAsUnset(z.string().optional()),
  KYC_WEBHOOK_SECRET: blankAsUnset(z.string().optional()),
  KYC_DEMO_MODE: blankAsUnset(z.enum(['true', 'false']).default('false')).transform((v) => v === 'true'),
  KYC_STORE_FILE: blankAsUnset(z.string().optional()),
  SERVER_SALT: blankAsUnset(z.string().min(16).optional()),
  AGENT_PRIVATE_KEY: z.string().min(1),
  BCRA_API_URL: z.string().url().default('https://api.bcra.gob.ar/centraldedeudores/v1.0'),
  BCRA_CACHE_TTL_SECONDS: z.coerce.number().default(3600),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default('gpt-4o-mini'),
  AUTHORIZATION_TTL_SECONDS: z.coerce.number().default(600),
});

const parsed = schema.parse(process.env);
if (!parsed.SERVER_SALT && !parsed.KYC_DEMO_MODE) {
  throw new Error('SERVER_SALT es obligatorio cuando KYC_DEMO_MODE no está activo');
}

// El salt por defecto solo existe para el simulador de Devnet; nunca protege identidades reales.
export const env = { ...parsed, SERVER_SALT: parsed.SERVER_SALT ?? 'dev-only-demo-salt-not-for-production' };
