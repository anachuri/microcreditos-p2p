import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env.js';
import { BindingStore } from './binding.store.js';
import { type CountryCode, type KycResult, crossValidate, identityHash, normalizeTaxId } from './identity-rules.js';

export class KycError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

interface PendingSession {
  sessionId: string;
  walletAddress: string;
  countryCode: CountryCode;
  normalizedTaxId: string;
  documentCountry?: string;
  createdAt: number;
}

export interface KycSessionStart {
  sessionId: string;
  provider: string;
  demoMode: boolean;
  verificationUrl?: string;
}

export interface KycApproval {
  verified: true;
  verificationHash: string;
  /** Atestación HMAC sin estado: valida el vínculo aunque otra instancia serverless atienda el pedido. */
  kycToken: string;
  binding: 'created' | 'exists';
}

const SESSION_TTL_MS = 60 * 60 * 1000;
const TOKEN_TTL_S = 30 * 24 * 3600;
export const bindingStore = new BindingStore(env.KYC_STORE_FILE);

const mac = (body: string) => createHmac('sha256', env.SERVER_SALT).update(body).digest('base64url');
const macEquals = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** La sesión viaja firmada en el sessionId: sin estado en memoria y válida en cualquier instancia serverless. */
function encodeSession(session: PendingSession): string {
  const body = Buffer.from(JSON.stringify(session)).toString('base64url');
  return `${body}.${mac(`session.${body}`)}`;
}

function decodeSession(sessionId: string | undefined): PendingSession | undefined {
  const [body, given] = (sessionId ?? '').split('.');
  if (!body || !given || !macEquals(given, mac(`session.${body}`))) return undefined;
  return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as PendingSession;
}

const num = (v: unknown) => Number(v ?? 0);
/** Mapeo del webhook de cada proveedor al formato común KycResult (best-effort; validar contra la doc del proveedor). */
const providers: Record<string, (p: any) => { sessionId: string; result: KycResult }> = {
  didit: (p) => {
    const id = p.decision?.id_verification ?? {};
    const live = num(p.decision?.liveness?.score ?? p.liveness_score);
    return {
      sessionId: p.vendor_data ?? p.session_id,
      result: {
        status: mapStatus(p.status ?? p.decision?.status),
        livenessScore: live > 1 ? live / 100 : live,
        document: { type: mapDocType(id.document_type), country: id.issuing_state ?? '', number: id.document_number ?? id.personal_number ?? '', firstName: id.first_name, lastName: id.last_name, dateOfBirth: id.date_of_birth },
      },
    };
  },
  sumsub: (p) => ({
    sessionId: p.externalUserId,
    result: {
      status: p.reviewResult?.reviewAnswer === 'GREEN' ? 'APPROVED' : p.reviewResult?.reviewAnswer === 'RED' ? 'DECLINED' : 'PENDING',
      livenessScore: num(p.livenessScore ?? (p.reviewResult?.reviewAnswer === 'GREEN' ? 1 : 0)),
      document: { type: mapDocType(p.idDocType), country: p.country ?? '', number: p.idDocNumber ?? '', firstName: p.firstName, lastName: p.lastName, dateOfBirth: p.dob },
    },
  }),
  veriff: (p) => {
    const v = p.verification ?? {};
    return {
      sessionId: v.vendorData,
      result: {
        status: mapStatus(v.status),
        livenessScore: num(v.livenessScore ?? (v.status === 'approved' ? 1 : 0)),
        document: { type: mapDocType(v.document?.type), country: v.document?.country ?? '', number: v.document?.number ?? '', firstName: v.person?.firstName, lastName: v.person?.lastName, dateOfBirth: v.person?.dateOfBirth },
      },
    };
  },
};

function mapStatus(s: unknown): KycResult['status'] {
  const v = String(s ?? '').toLowerCase();
  return ['approved', 'success', 'green'].includes(v) ? 'APPROVED' : ['declined', 'rejected', 'red', 'failed'].includes(v) ? 'DECLINED' : 'PENDING';
}

function mapDocType(t: unknown): KycResult['document']['type'] {
  const v = String(t ?? '').toUpperCase();
  return v.includes('PASSPORT') ? 'PASSPORT' : v.includes('DRIV') ? 'DRIVERS_LICENSE' : 'NATIONAL_ID';
}

const hashFor = (country: CountryCode, normalized: string, documentCountry?: string) =>
  identityHash(country, normalized, env.SERVER_SALT, country === 'GLOBAL' ? documentCountry : undefined);

export function startSession(input: { walletAddress: string; countryCode: CountryCode; taxId: string; documentCountry?: string }): KycSessionStart {
  const normalizedTaxId = normalizeTaxId(input.countryCode, input.taxId);
  if (!normalizedTaxId) throw new KycError(400, 'INVALID_TAX_ID', 'Identificador fiscal inválido');
  if (input.countryCode === 'GLOBAL' && !input.documentCountry) throw new KycError(400, 'DOCUMENT_COUNTRY_REQUIRED', 'Indicá el país emisor del documento');
  const existing = bindingStore.get(hashFor(input.countryCode, normalizedTaxId, input.documentCountry));
  if (existing && existing.walletAddress !== input.walletAddress) throw conflict();
  if (!env.KYC_DEMO_MODE && !env.KYC_API_KEY) throw new KycError(503, 'KYC_NOT_CONFIGURED', `Falta KYC_API_KEY para ${env.KYC_PROVIDER}`);

  const sessionId = encodeSession({ sessionId: randomUUID(), ...input, normalizedTaxId, createdAt: Date.now() });
  // Con proveedor real: crear aquí la sesión hosted pasando sessionId como vendor data / externalUserId y devolver su URL.
  return { sessionId, provider: env.KYC_DEMO_MODE ? 'demo' : env.KYC_PROVIDER, demoMode: env.KYC_DEMO_MODE };
}

/** Firma HMAC-SHA256 (hex) del webhook del proveedor sobre el body crudo. */
export function verifyWebhookSignature(rawBody: Buffer | undefined, signature: string | undefined): boolean {
  if (!env.KYC_WEBHOOK_SECRET || !rawBody || !signature) return false;
  const expected = createHmac('sha256', env.KYC_WEBHOOK_SECRET).update(rawBody).digest();
  const given = Buffer.from(signature.replace(/^sha256=/, ''), 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Procesa el resultado del proveedor (o del simulador) y recién ahí sella el vínculo verificationHash ↔ wallet. */
export function handleVerificationResult(payload: unknown, opts: { demo: boolean }): KycApproval {
  const { sessionId, result } = opts.demo ? (payload as { sessionId: string; result: KycResult }) : providers[env.KYC_PROVIDER](payload);
  const session = decodeSession(sessionId);
  if (!session || Date.now() - session.createdAt > SESSION_TTL_MS) throw new KycError(404, 'SESSION_NOT_FOUND', 'Sesión KYC inexistente o expirada');

  const check = crossValidate(session.countryCode, session.normalizedTaxId, result);
  if (!check.ok) throw new KycError(422, 'KYC_MISMATCH', check.reason);
  if (session.countryCode === 'GLOBAL' && result.document.country.toUpperCase() !== (session.documentCountry ?? '').toUpperCase()) {
    throw new KycError(422, 'KYC_MISMATCH', 'El país del documento no coincide con el declarado');
  }

  const verificationHash = hashFor(session.countryCode, session.normalizedTaxId, session.documentCountry);
  const binding = bindingStore.bind({ verificationHash, walletAddress: session.walletAddress, countryCode: session.countryCode });
  if (binding === 'conflict') throw conflict();
  return { verified: true, verificationHash, kycToken: signToken(session.walletAddress, verificationHash), binding };
}

function conflict() {
  return new KycError(409, 'IDENTITY_ALREADY_BOUND', 'Conflict: Identity already bound to another wallet');
}


function signToken(walletAddress: string, hash: string): string {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL_S;
  return `${exp}.${mac(`${walletAddress}.${hash}.${exp}`)}`;
}

function tokenValid(token: string | undefined, walletAddress: string, hash: string): boolean {
  const [exp, given] = (token ?? '').split('.');
  if (!exp || !given || Number(exp) < Date.now() / 1000) return false;
  const expected = mac(`${walletAddress}.${hash}.${exp}`);
  return macEquals(given, expected);
}

/** Compuerta de evaluate-credit: la wallet debe tener un vínculo KYC aprobado para ese país + identificador. */
export function assertKycBinding(input: { walletAddress: string; countryCode: CountryCode; taxId: string; documentCountry?: string; kycToken?: string }): string {
  const hash = hashFor(input.countryCode, normalizeTaxId(input.countryCode, input.taxId), input.documentCountry);
  const binding = bindingStore.get(hash);
  if (binding && binding.walletAddress !== input.walletAddress) throw conflict();
  if (binding || tokenValid(input.kycToken, input.walletAddress, hash)) return hash;
  throw new KycError(403, 'KYC_REQUIRED', 'Debés completar la verificación biométrica (Documento Oficial + Selfie) antes de vincular tu identidad fiscal y solicitar crédito.');
}
