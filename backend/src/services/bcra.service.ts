import { env } from '../config/env.js';
import { TtlCache } from '../utils/cache.js';
import type { BcraReport } from '../types/credit.types.js';

const cache = new TtlCache<BcraReport>(env.BCRA_CACHE_TTL_SECONDS * 1000);

/** Capa 1: Central de Deudores del BCRA, con caché y fallback para la demo. */
export async function getBcraReport(cuit: string): Promise<BcraReport> {
  const cached = cache.get(cuit);
  if (cached) return { ...cached, fromCache: true };

  try {
    const res = await fetch(`${env.BCRA_API_URL}/Deudas/${cuit}`, { signal: AbortSignal.timeout(5000) });
    if (res.status === 404) return emptyReport();
    if (!res.ok) throw new Error(`BCRA ${res.status}`);
    const report = parseDeudas(await res.json());
    cache.set(cuit, report);
    return report;
  } catch (err) {
    console.warn('BCRA no disponible, usando fallback', err);
    return emptyReport();
  }
}

function parseDeudas(json: any): BcraReport {
  const entidades = (json?.results?.periodos?.[0]?.entidades ?? []).map((e: any) => ({
    nombre: e.entidad,
    situacion: Number(e.situacion),
    monto: Number(e.monto) * 1000,
  }));
  return {
    situacion: entidades.reduce((max: number, e: { situacion: number }) => Math.max(max, e.situacion), 1),
    totalDeudaPesos: entidades.reduce((sum: number, e: { monto: number }) => sum + e.monto, 0),
    chequesRechazados: 0, // TODO: GET /ChequesRechazados/{cuit}
    entidades,
    fromCache: false,
  };
}

function emptyReport(): BcraReport {
  return { situacion: 1, totalDeudaPesos: 0, chequesRechazados: 0, entidades: [], fromCache: false };
}
