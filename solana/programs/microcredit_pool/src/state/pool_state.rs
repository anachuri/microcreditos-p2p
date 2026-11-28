use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct PoolState {
    pub authority: Pubkey,
    pub agent_pubkey: Pubkey,
    pub usdc_mint: Pubkey,
    pub total_liquidity: u64,
    pub total_borrowed: u64,
    pub interest_rate_bps: u16,
    pub reserve_fund_balance: u64,
    pub max_unsecured_bps: u16,
    pub is_paused: bool,
    pub bump: u8,
    pub vault_bump: u8,
}
