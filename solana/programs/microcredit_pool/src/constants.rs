pub const POOL_STATE_SEED: &[u8] = b"pool_state";
pub const POOL_VAULT_SEED: &[u8] = b"pool_vault";
pub const RESERVE_FUND_SEED: &[u8] = b"reserve_fund";
pub const REPUTATION_SEED: &[u8] = b"reputation";
pub const LOAN_SEED: &[u8] = b"loan";
pub const LENDER_SEED: &[u8] = b"lender";

pub const MIN_SCORE: u8 = 60;
pub const BPS_DENOMINATOR: u64 = 10_000;
/// 1% de cada interés pagado va al ReserveFund.
pub const RESERVE_FEE_BPS: u64 = 100;
/// 5% de total_liquidity como tope descubierto por usuario.
pub const DEFAULT_MAX_UNSECURED_BPS: u16 = 500;
/// 50 USDC (6 decimales) sin ahorro previo.
pub const ONBOARDING_CAP: u64 = 50_000_000;
pub const LOAN_DURATION_SECS: i64 = 30 * 24 * 60 * 60;
pub const REPUTATION_SCORE_BONUS: u8 = 5;

/// Multiplicador (en bps) sobre el ahorro bloqueado según score (sección 8.1).
pub fn collateral_multiplier_bps(score: u8) -> u64 {
    match score {
        90..=100 => 25_000,
        75..=89 => 18_000,
        60..=74 => 12_000,
        _ => 0,
    }
}
