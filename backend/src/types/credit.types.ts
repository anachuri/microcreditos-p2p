export type RiskLevel = 'BAJO' | 'MEDIO' | 'ALTO' | 'RECHAZADO';

/** Jurisdicción fiscal del solicitante. AR usa BCRA/ARCA en vivo; el resto se evalúa on-chain + documentos. */
export type CountryCode = 'AR' | 'MX' | 'BR' | 'CO' | 'BO' | 'GLOBAL';

export interface EvaluateCreditInput {
  countryCode: CountryCode;
  /** CUIT/RFC/CPF/NIT o alias opcional del freelancer global. */
  taxId: string;
  walletAddress: string;
  requestedAmount: number;
  consentAccepted: boolean;
  /** PDF fiscal genérico (Constancia ARCA, SAT, facturas internacionales…). */
  fiscalPdf?: Buffer;
}

export interface BcraReport {
  situacion: number;
  totalDeudaPesos: number;
  chequesRechazados: number;
  entidades: { nombre: string; situacion: number; monto: number }[];
  fromCache: boolean;
}

export interface ArcaReport {
  categoria?: string;
  antiguedadMeses?: number;
  actividad?: string;
}

export interface OnchainActivity {
  txCount: number;
  firstTxTimestamp?: number;
  /** Ahorro libre en el pool (unidades base USDC) usable como colateral parcial. */
  availableSavingsUnits: bigint;
  /** Tope de porción descubierta del pool: total_liquidity * max_unsecured_bps (unidades base). */
  maxUnsecuredUnits: bigint;
}

export interface CreditEvaluation {
  score: number;
  riskLevel: RiskLevel;
  maxApprovedUsdc: number;
  countryCode: CountryCode;
  /** Solo AR: peor situación BCRA (0 cuando no aplica a la jurisdicción). */
  bcraStatus: number;
  arcaCategory?: string;
  reasoning: string;
  verificationHash: string;
  timestamp: number;
  expiryTs: number;
  signature: string;
}
