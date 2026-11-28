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
    const report = { ...parseDeudas(await res.json()), chequesRechazados: await getChequesRechazados(cuit) };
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
    chequesRechazados: 0,
    entidades,
    fromCache: false,
  };
}

/** Cheques rechazados sin pagar: results.causales[].entidades[].detalle[] con fechaPago vacía. */
async function getChequesRechazados(cuit: string): Promise<number> {
  try {
    const res = await fetch(`${env.BCRA_API_URL}/Deudas/ChequesRechazados/${cuit}`, { signal: AbortSignal.timeout(5000) });
    if (res.status === 404) return 0;
    if (!res.ok) throw new Error(`BCRA cheques ${res.status}`);
    return countChequesImpagos(await res.json());
  } catch (err) {
    console.warn('BCRA cheques no disponible, usando 0', err);
    return 0;
  }
}

export function countChequesImpagos(json: any): number {
  const causales: any[] = json?.results?.causales ?? [];
  return causales
    .flatMap((c) => c?.entidades ?? [])
    .flatMap((e) => e?.detalle ?? [])
    .filter((d) => !d?.fechaPago).length;
}

function emptyReport(): BcraReport {
  return { situacion: 1, totalDeudaPesos: 0, chequesRechazados: 0, entidades: [], fromCache: false };
}
