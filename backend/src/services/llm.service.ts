import OpenAI from 'openai';
import { env } from '../config/env.js';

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
