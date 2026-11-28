use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct UserReputation {
    pub user: Pubkey,
    pub loans_repaid: u32,
    pub loans_defaulted: u32,
    pub current_score: u8,
    pub bump: u8,
}
