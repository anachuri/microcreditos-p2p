export type RiskLevel = 'BAJO' | 'MEDIO' | 'ALTO' | 'RECHAZADO';

export interface EvaluateCreditInput {
  cuit: string;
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
  /** Ahorro libre en el pool (USDC) usable como colateral parcial. */
  availableSavingsUsdc: number;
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
