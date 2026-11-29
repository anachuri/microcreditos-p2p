export type CountryCode = 'AR' | 'MX' | 'BR' | 'CO' | 'BO' | 'GLOBAL';

export interface CountryConfig {
  code: CountryCode;
  flag: string;
  taxIdPlaceholder: string;
  taxIdMaxLength: number;
  taxIdPattern: RegExp;
}

export const COUNTRIES: CountryConfig[] = [
  {
    code: 'AR',
    flag: '🇦🇷',
    taxIdPlaceholder: '20123456789',
    taxIdMaxLength: 11,
    taxIdPattern: /^\d{11}$/,
  },
  {
    code: 'MX',
    flag: '🇲🇽',
    taxIdPlaceholder: 'VECJ880326XXX',
    taxIdMaxLength: 13,
    taxIdPattern: /^[A-Z0-9]{12,13}$/i,
  },
  {
    code: 'BR',
    flag: '🇧🇷',
    taxIdPlaceholder: '12345678901',
    taxIdMaxLength: 14,
    taxIdPattern: /^(\d{11}|\d{14})$/,
  },
  {
    code: 'CO',
    flag: '🇨🇴',
    taxIdPlaceholder: '9001234567',
    taxIdMaxLength: 10,
    taxIdPattern: /^\d{8,10}$/,
  },
  {
    code: 'BO',
    flag: '🇧🇴',
    taxIdPlaceholder: '1234567',
    taxIdMaxLength: 14,
    taxIdPattern: /^\d{7,14}$/,
  },
  {
    code: 'GLOBAL',
    flag: '🌎',
    taxIdPlaceholder: 'C01X00T47',
    taxIdMaxLength: 20,
    taxIdPattern: /^[A-Z0-9]{5,20}$/i,
  },
];

export function countryByCode(code: CountryCode): CountryConfig {
  return COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];
}
