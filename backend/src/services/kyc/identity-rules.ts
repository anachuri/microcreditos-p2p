import { createHash } from 'node:crypto';

export const COUNTRY_CODES = ['AR', 'BO', 'MX', 'BR', 'CO', 'GLOBAL'] as const;
export type CountryCode = (typeof COUNTRY_CODES)[number];
export const MIN_LIVENESS_SCORE = 0.85;

/** Resultado normalizado de un proveedor KYC (Didit / Sumsub / Veriff / simulador). */
export interface KycResult {
  status: 'APPROVED' | 'DECLINED' | 'PENDING';
  livenessScore: number;
  document: {
    type: 'NATIONAL_ID' | 'PASSPORT' | 'DRIVERS_LICENSE';
    country: string;
    number: string;
    firstName?: string;
    lastName?: string;
    /** ISO YYYY-MM-DD */
    dateOfBirth?: string;
  };
  /** CNPJ / RFC de empresas en las que el titular figura como representante legal. */
  legalRepresentativeOf?: string[];
}

export type Validation = { ok: true } | { ok: false; reason: string };

const digits = (s: string) => s.replace(/\D/g, '');
const stripZeros = (s: string) => s.replace(/^0+/, '');
const fail = (reason: string): Validation => ({ ok: false, reason });
const sameNumber = (a: string, b: string) => stripZeros(digits(a)) !== '' && stripZeros(digits(a)) === stripZeros(digits(b));

/** Normaliza el identificador fiscal declarado (sin guiones, mayúsculas). */
export function normalizeTaxId(country: CountryCode, taxId: string): string {
  const raw = taxId.trim().toUpperCase();
  return country === 'MX' || country === 'GLOBAL' ? raw.replace(/[^A-Z0-9]/g, '') : digits(raw);
}

/** SHA-256(countryCode:normalizedTaxId:SALT); GLOBAL usa documentCountry:documentNumber. */
export function identityHash(country: CountryCode, normalizedId: string, salt: string, documentCountry?: string): string {
  const input = country === 'GLOBAL' ? `GLOBAL:${(documentCountry ?? '').toUpperCase()}:${normalizedId}:${salt}` : `${country}:${normalizedId}:${salt}`;
  return createHash('sha256').update(input).digest('hex');
}

function cpfValid(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const dv = (len: number) => {
    const sum = [...cpf.slice(0, len)].reduce((s, d, i) => s + Number(d) * (len + 1 - i), 0);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(cpf[9]) && dv(10) === Number(cpf[10]);
}

const normalizeName = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-ZÑ ]/g, '').trim();

/** Primeras 4 letras del RFC de persona física: inicial + 1a vocal interna del 1er apellido, inicial 2do apellido, inicial del nombre. */
export function rfcInitials(firstName: string, lastName: string): string {
  const [paterno = '', materno = ''] = normalizeName(lastName).split(/\s+/);
  const nombres = normalizeName(firstName).split(/\s+/);
  const nombre = nombres.length > 1 && ['JOSE', 'MARIA', 'MA', 'J'].includes(nombres[0]) ? nombres[1] : nombres[0] ?? '';
  const vocal = paterno.slice(1).match(/[AEIOU]/)?.[0] ?? 'X';
  return `${paterno[0] ?? 'X'}${vocal}${materno[0] ?? 'X'}${nombre[0] ?? 'X'}`;
}

/** Validación cruzada entre el identificador fiscal declarado y el documento verificado por KYC + liveness. */
export function crossValidate(country: CountryCode, normalizedTaxId: string, kyc: KycResult): Validation {
  if (kyc.status !== 'APPROVED') return fail(`KYC no aprobado (${kyc.status})`);
  if (!(kyc.livenessScore >= MIN_LIVENESS_SCORE)) return fail(`Prueba de vida insuficiente (${kyc.livenessScore} < ${MIN_LIVENESS_SCORE})`);
  const doc = kyc.document;
  const docNumber = digits(doc.number);

  switch (country) {
    case 'AR': {
      if (!/^\d{11}$/.test(normalizedTaxId)) return fail('El CUIT/CUIL debe tener 11 dígitos');
      return sameNumber(normalizedTaxId.slice(2, 10), docNumber) ? { ok: true } : fail('Los 8 dígitos centrales del CUIT/CUIL no coinciden con el DNI');
    }
    case 'BO': {
      // NIT de persona natural: dígitos de la Cédula (SEGIP) seguidos de hasta 3 dígitos adicionales.
      const ci = stripZeros(docNumber);
      const nit = stripZeros(normalizedTaxId);
      const ok = ci !== '' && (nit === ci || (nit.startsWith(ci) && nit.length - ci.length <= 3));
      return ok ? { ok: true } : fail('La base del NIT/CI no coincide con la Cédula de Identidad');
    }
    case 'MX': {
      const rfc = normalizedTaxId;
      if (rfc.length === 12) {
        return kyc.legalRepresentativeOf?.map((r) => r.toUpperCase()).includes(rfc) ? { ok: true } : fail('El titular no figura como representante legal de la empresa (RFC)');
      }
      if (!/^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/.test(rfc)) return fail('RFC de persona física inválido (13 caracteres)');
      if (!doc.firstName || !doc.lastName || !doc.dateOfBirth) return fail('El documento KYC no incluye nombre y fecha de nacimiento');
      const yymmdd = doc.dateOfBirth.replace(/-/g, '').slice(2, 8);
      if (rfc.slice(4, 10) !== yymmdd) return fail('La fecha de nacimiento del RFC no coincide con el INE/Pasaporte');
      return rfc.slice(0, 4) === rfcInitials(doc.firstName, doc.lastName) ? { ok: true } : fail('Las iniciales del RFC no coinciden con el nombre del INE/Pasaporte');
    }
    case 'BR': {
      if (normalizedTaxId.length === 14) {
        return kyc.legalRepresentativeOf?.map(digits).includes(normalizedTaxId) ? { ok: true } : fail('El titular no figura como representante legal del CNPJ');
      }
      if (!cpfValid(normalizedTaxId)) return fail('CPF inválido');
      return normalizedTaxId === docNumber ? { ok: true } : fail('El CPF no coincide con el documento KYC');
    }
    case 'CO': {
      // NIT de persona natural = Cédula + dígito de verificación.
      const base = normalizedTaxId.length === docNumber.length + 1 ? normalizedTaxId.slice(0, -1) : normalizedTaxId;
      return sameNumber(base, docNumber) ? { ok: true } : fail('La base del NIT/Cédula no coincide con el documento KYC');
    }
    case 'GLOBAL': {
      if (!['PASSPORT', 'NATIONAL_ID'].includes(doc.type)) return fail('GLOBAL requiere Pasaporte o ID Nacional');
      const docId = normalizeTaxId('GLOBAL', doc.number);
      return docId !== '' && docId === normalizedTaxId ? { ok: true } : fail('El número declarado no coincide con el documento KYC');
    }
  }
}
