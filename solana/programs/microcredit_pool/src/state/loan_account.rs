use anchor_lang::prelude::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum LoanStatus {
    Active,
    Repaid,
    Defaulted,
}

#[account]
#[derive(InitSpace)]
pub struct LoanAccount {
    pub borrower: Pubkey,
    pub principal: u64,
    pub collateral_locked: u64,
    pub amount_to_repay: u64,
    pub credit_score: u8,
    pub verification_hash: [u8; 32],
    pub due_timestamp: i64,
    pub status: LoanStatus,
    pub bump: u8,
}
