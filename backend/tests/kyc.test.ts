import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/env.js', () => ({ env: { SERVER_SALT: 'test-salt-0123456789abcdef', KYC_DEMO_MODE: true, KYC_PROVIDER: 'didit' } }));

const { crossValidate, identityHash, normalizeTaxId, rfcInitials } = await import('../src/services/kyc/identity-rules.js');
const kyc = await import('../src/services/kyc/kyc.service.js');

const approved = (number: string, extra: Record<string, unknown> = {}) => ({
  status: 'APPROVED' as const,
  livenessScore: 0.93,
  document: { type: 'NATIONAL_ID' as const, country: 'AR', number, ...extra },
});

describe('crossValidate', () => {
  it('AR: 8 dígitos centrales del CUIT = DNI', () => {
    expect(crossValidate('AR', '20123456789', approved('12345678')).ok).toBe(true);
    expect(crossValidate('AR', '20123456789', approved('87654321')).ok).toBe(false);
    expect(crossValidate('AR', '20012345679', approved('1234567')).ok).toBe(true);
  });
  it('rechaza liveness < 0.85 o KYC no aprobado', () => {
    expect(crossValidate('AR', '20123456789', { ...approved('12345678'), livenessScore: 0.8 }).ok).toBe(false);
    expect(crossValidate('AR', '20123456789', { ...approved('12345678'), status: 'DECLINED' }).ok).toBe(false);
  });
  it('BO: NIT = CI + hasta 3 dígitos', () => {
    expect(crossValidate('BO', '4567890017', approved('4567890')).ok).toBe(true);
    expect(crossValidate('BO', '9999990017', approved('4567890')).ok).toBe(false);
  });
  it('MX: iniciales y fecha de nacimiento del RFC', () => {
    expect(rfcInitials('Juan', 'Pérez López')).toBe('PELJ');
    const doc = approved('ABC', { firstName: 'Juan', lastName: 'Pérez López', dateOfBirth: '1990-05-17' });
    expect(crossValidate('MX', 'PELJ900517AB1', doc).ok).toBe(true);
    expect(crossValidate('MX', 'PELJ900518AB1', doc).ok).toBe(false);
  });
  it('BR: CPF válido e igual al documento; CNPJ por representante legal', () => {
    expect(crossValidate('BR', '52998224725', approved('529.982.247-25')).ok).toBe(true);
    expect(crossValidate('BR', '52998224726', approved('52998224726')).ok).toBe(false);
    expect(crossValidate('BR', '11222333000181', { ...approved('52998224725'), legalRepresentativeOf: ['11.222.333/0001-81'] }).ok).toBe(true);
  });
  it('CO: NIT = cédula + dígito verificador', () => {
    expect(crossValidate('CO', '10203040506', approved('1020304050')).ok).toBe(true);
    expect(crossValidate('CO', '1020304050', approved('1020304050')).ok).toBe(true);
  });
  it('GLOBAL: pasaporte con el mismo número', () => {
    const doc = { status: 'APPROVED' as const, livenessScore: 0.9, document: { type: 'PASSPORT' as const, country: 'DE', number: 'C01X00T47' } };
    expect(crossValidate('GLOBAL', normalizeTaxId('GLOBAL', 'c01x00t47'), doc).ok).toBe(true);
  });
  it('hash GLOBAL incluye el país del documento', () => {
    expect(identityHash('GLOBAL', 'X1', 's', 'DE')).not.toBe(identityHash('GLOBAL', 'X1', 's', 'FR'));
  });
});

describe('kyc.service', () => {
  const walletA = '11111111111111111111111111111111';
  const walletB = 'oaYx8j4vgaXAdvKuZEZFtrKykMdhyVHWHz3jsXMPLPo';
  it('exige KYC antes de evaluar, sella el vínculo y rechaza otra wallet con 409', () => {
    const input = { walletAddress: walletA, countryCode: 'AR' as const, taxId: '27111222333' };
    expect(() => kyc.assertKycBinding(input)).toThrow(/verificación biométrica/);
    const { sessionId } = kyc.startSession(input);
    const approval = kyc.handleVerificationResult({ sessionId, result: approved('11122233') }, { demo: true });
    expect(approval.binding).toBe('created');
    expect(kyc.assertKycBinding(input)).toBe(approval.verificationHash);
    try {
      kyc.startSession({ ...input, walletAddress: walletB });
      expect.fail('debía fallar');
    } catch (e: any) {
      expect(e.status).toBe(409);
    }
  });
  it('un DNI que no coincide no sella el vínculo', () => {
    const input = { walletAddress: walletA, countryCode: 'AR' as const, taxId: '20999888777' };
    const { sessionId } = kyc.startSession(input);
    expect(() => kyc.handleVerificationResult({ sessionId, result: approved('11111111') }, { demo: true })).toThrow(/no coinciden/);
    expect(() => kyc.assertKycBinding(input)).toThrow(/verificación biométrica/);
  });
});
