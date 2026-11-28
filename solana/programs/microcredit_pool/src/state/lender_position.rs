use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct LenderPosition {
    pub owner: Pubkey,
    pub deposited: u64,
    pub locked_as_collateral: u64,
    pub bump: u8,
}
