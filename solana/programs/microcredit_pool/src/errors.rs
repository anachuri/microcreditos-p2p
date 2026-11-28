use anchor_lang::prelude::*;

#[error_code]
pub enum MicrocreditError {
    #[msg("El pool está pausado")]
    PoolPaused,
    #[msg("Monto inválido")]
    InvalidAmount,
    #[msg("Score insuficiente (mínimo 60)")]
    ScoreTooLow,
    #[msg("Liquidez insuficiente en el pool")]
    InsufficientLiquidity,
    #[msg("Falta la instrucción Ed25519SigVerify previa")]
    MissingEd25519Instruction,
    #[msg("Firma del agente IA inválida")]
    InvalidAgentSignature,
    #[msg("La autorización del agente expiró")]
    AuthorizationExpired,
    #[msg("El préstamo no está activo")]
    LoanNotActive,
    #[msg("El préstamo aún no venció")]
    LoanNotOverdue,
    #[msg("Excede el límite de exposición descubierta")]
    ExceedsUnsecuredCap,
    #[msg("Excede el límite de crédito según ahorro y score")]
    ExceedsCreditLimit,
    #[msg("Fondos bloqueados como colateral")]
    CollateralLocked,
    #[msg("Usuario en default")]
    UserDefaulted,
    #[msg("Overflow aritmético")]
    MathOverflow,
    #[msg("Solo la autoridad del pool puede ejecutar esta acción")]
    Unauthorized,
}
