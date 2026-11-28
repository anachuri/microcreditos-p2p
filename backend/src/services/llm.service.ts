import { OpenAI } from 'openai';
import { z } from 'zod';
import { env } from '../config/env.js';
import type { ParsedIntent } from '../types/treasury.types.js';

const client = env.LLM_API_KEY ? new OpenAI({ apiKey: env.LLM_API_KEY }) : null;

/** Genera el `reasoning` legible. Sin API key devuelve el resumen determinístico. */
export async function explainScore(facts: Record<string, unknown>, fallback: string): Promise<string> {
  if (!client) return fallback;
  const res = await client.chat.completions.create({
    model: env.LLM_MODEL,
    messages: [
      { role: 'system', content: 'Sos un analista de riesgo crediticio argentino. Explicá el dictamen en 2 oraciones, sin datos personales.' },
      { role: 'user', content: JSON.stringify(facts) },
    ],
  });
  return res.choices[0]?.message?.content?.trim() || fallback;
}

/** Convierte una regla de ahorro en lenguaje natural a JSON. Devuelve null sin API key o si la respuesta no es válida. */
export async function parseTreasuryIntent(rule: string): Promise<ParsedIntent | null> {
  if (!client) return null;
  try {
    const res = await client.chat.completions.create({
      model: env.LLM_MODEL,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Convertí reglas de ahorro en USDC a JSON con: ruleType ("PERCENTAGE_ON_INFLOW" | "RECURRING_TARGET" | "AUTO_REPAY_SURPLUS"), ' +
            'percentage (número 0-100, opcional), recurringAmountUsdc (opcional), frequency ("DAILY" | "WEEKLY" | "MONTHLY", opcional), ' +
            'targetAmountUsdc (opcional). Respondé solo el JSON.',
        },
        { role: 'user', content: rule },
      ],
    });
    const parsed = intentSchema.safeParse(JSON.parse(res.choices[0]?.message?.content ?? '{}'));
    return parsed.success ? parsed.data : null;
  } catch (err) {
    console.warn('LLM no disponible para parse-rule', err);
    return null;
  }
}

const intentSchema = z.object({
  ruleType: z.enum(['PERCENTAGE_ON_INFLOW', 'RECURRING_TARGET', 'AUTO_REPAY_SURPLUS']),
  percentage: z.number().min(0).max(100).optional(),
  recurringAmountUsdc: z.number().positive().optional(),
  frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).optional(),
  targetAmountUsdc: z.number().positive().optional(),
});
