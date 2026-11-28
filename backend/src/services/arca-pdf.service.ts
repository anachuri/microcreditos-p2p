import pdf from 'pdf-parse';
import type { ArcaReport } from '../types/credit.types.js';

/** Capa 2: extrae categoría/actividad de la constancia de Monotributo (en memoria, sin persistir). */
export async function parseArcaPdf(buffer: Buffer): Promise<ArcaReport> {
  const { text } = await pdf(buffer);
  const categoria = text.match(/Categor[ií]a\s*:?\s*([A-K])\b/i)?.[1]?.toUpperCase();
  const actividad = text.match(/Actividad\s*:?\s*(.+)/i)?.[1]?.trim();
  // TODO: calcular antigüedad desde "Fecha de inicio" / "Fecha de alta".
  return { categoria, actividad };
}
