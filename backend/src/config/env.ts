import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().default(3000),
  CORS_ORIGIN: z.string().default('http://localhost:4200'),
  SOLANA_RPC_URL: z.string().url().default('https://api.devnet.solana.com'),
  PROGRAM_ID: z.string().default('GZnzjmWZyJvbFKeJkHGw2Z11333dyjFfHEUGqoEE9shr'),
  USDC_MINT: z.string().default('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'),
  AGENT_PRIVATE_KEY: z.string().min(1),
  BCRA_API_URL: z.string().url().default('https://api.bcra.gob.ar/centraldedeudores/v1.0'),
  BCRA_CACHE_TTL_SECONDS: z.coerce.number().default(3600),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default('gpt-4o-mini'),
  AUTHORIZATION_TTL_SECONDS: z.coerce.number().default(600),
});

export const env = schema.parse(process.env);
