export type RiskLevel = 'BAJO' | 'MEDIO' | 'ALTO' | 'RECHAZADO';

export interface EvaluateCreditInput {
  cuit: string;
  countryCode?: string;
  walletAddress: string;
  requestedAmountUsdc: number;
  consentAccepted: boolean;
  arcaPdf?: Buffer;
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
  bcraStatus: number;
  arcaCategory?: string;
  reasoning: string;
  verificationHash: string;
  timestamp: number;
  expiryTs: number;
  signature: string;
}
