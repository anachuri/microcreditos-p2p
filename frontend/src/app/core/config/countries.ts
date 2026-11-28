export type CountryCode = 'AR' | 'MX' | 'BR' | 'CO' | 'BO' | 'GLOBAL';

export interface CountryConfig {
  code: CountryCode;
  flag: string;
  name: string;
  taxIdLabel: string;
  taxIdPlaceholder: string;
  taxIdMaxLength: number;
  /** null = tax ID opcional (freelancer global). */
  taxIdPattern: RegExp | null;
  taxIdHint: string;
  pdfLabel: string;
  consentTitle: string;
  consentText: string;
  /** Descripción del paso 2 del stepper. */
  analysisDesc: string;
}

export const COUNTRIES: CountryConfig[] = [
  {
    code: 'AR',
    flag: '🇦🇷',
    name: 'Argentina',
    taxIdLabel: 'CUIT / CUIL',
    taxIdPlaceholder: '20123456789',
    taxIdMaxLength: 11,
    taxIdPattern: /^\d{11}$/,
    taxIdHint: 'Consulta en vivo Central de Deudores BCRA + Constancia ARCA (Ley 25.326).',
    pdfLabel: 'Constancia ARCA / Monotributo (PDF, opcional)',
    consentTitle: 'Consentimiento Ley 25.326.',
    consentText: 'Autorizo la consulta de mis datos crediticios en BCRA/ARCA y su evaluación automatizada por el Agente IA.',
    analysisDesc: 'BCRA + ARCA + On-Chain',
  },
  {
    code: 'MX',
    flag: '🇲🇽',
    name: 'México',
    taxIdLabel: 'RFC',
    taxIdPlaceholder: 'VECJ880326XXX',
    taxIdMaxLength: 13,
    taxIdPattern: /^[A-Z0-9]{12,13}$/i,
    taxIdHint: 'Evaluación de constancia fiscal SAT + actividad on-chain en Solana.',
    pdfLabel: 'Constancia de situación fiscal SAT (PDF, opcional)',
    consentTitle: 'Consentimiento de datos.',
    consentText: 'Autorizo el análisis de mi constancia fiscal y la evaluación automatizada por el Agente IA.',
    analysisDesc: 'Constancia SAT + On-Chain',
  },
  {
    code: 'BR',
    flag: '🇧🇷',
    name: 'Brasil',
    taxIdLabel: 'CPF / CNPJ',
    taxIdPlaceholder: '12345678901',
    taxIdMaxLength: 14,
    taxIdPattern: /^(\d{11}|\d{14})$/,
    taxIdHint: 'Análisis de comprobante fiscal + historial de cobros en USDC.',
    pdfLabel: 'Comprobante fiscal / facturas (PDF, opcional)',
    consentTitle: 'Consentimiento de datos.',
    consentText: 'Autorizo el análisis de mis comprobantes fiscales y la evaluación automatizada por el Agente IA.',
    analysisDesc: 'Comprobante fiscal + On-Chain',
  },
  {
    code: 'CO',
    flag: '🇨🇴',
    name: 'Colombia',
    taxIdLabel: 'NIT / Cédula (RUT)',
    taxIdPlaceholder: '9001234567',
    taxIdMaxLength: 10,
    taxIdPattern: /^\d{8,10}$/,
    taxIdHint: 'Evaluación de RUT / facturación + reputación on-chain.',
    pdfLabel: 'RUT / facturación (PDF, opcional)',
    consentTitle: 'Consentimiento de datos.',
    consentText: 'Autorizo la consulta de mi RUT / facturación y la evaluación automatizada por el Agente IA.',
    analysisDesc: 'RUT + On-Chain',
  },
  {
    code: 'BO',
    flag: '🇧🇴',
    name: 'Bolivia',
    taxIdLabel: 'NIT / CI',
    taxIdPlaceholder: '1234567',
    taxIdMaxLength: 14,
    taxIdPattern: /^\d{7,14}$/,
    taxIdHint: 'Evaluación de NIT / facturación + reputación on-chain en Solana.',
    pdfLabel: 'NIT / facturación (PDF, opcional)',
    consentTitle: 'Consentimiento de datos.',
    consentText: 'Autorizo la consulta de mi NIT / facturación y la evaluación automatizada por el Agente IA.',
    analysisDesc: 'NIT + On-Chain',
  },
  {
    code: 'GLOBAL',
    flag: '🌎',
    name: 'Global / Web3 Freelancer',
    taxIdLabel: 'Tax ID / Wallet Alias (Opcional)',
    taxIdPlaceholder: 'FREELANCER-GLOBAL',
    taxIdMaxLength: 40,
    taxIdPattern: null,
    taxIdHint: 'Scoring basado 100% en historial on-chain en Solana, facturas internacionales en PDF y ahorro en Chanchito IA.',
    pdfLabel: 'Facturas internacionales (PDF, opcional)',
    consentTitle: 'Consentimiento de datos.',
    consentText: 'Autorizo la evaluación automatizada de mi actividad on-chain y mis documentos por el Agente IA.',
    analysisDesc: 'Scoring 100% On-Chain',
  },
];

export function countryByCode(code: CountryCode): CountryConfig {
  return COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];
}
