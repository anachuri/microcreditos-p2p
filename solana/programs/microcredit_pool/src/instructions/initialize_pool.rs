use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use crate::{constants::*, state::*};

#[derive(Accounts)]
pub struct InitializePool<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(init, payer = authority, space = 8 + PoolState::INIT_SPACE, seeds = [POOL_STATE_SEED], bump)]
    pub pool_state: Account<'info, PoolState>,
    #[account(
        init, payer = authority, seeds = [POOL_VAULT_SEED], bump,
        token::mint = usdc_mint, token::authority = pool_state
    )]
    pub pool_vault: Account<'info, TokenAccount>,
    #[account(
        init, payer = authority, seeds = [RESERVE_FUND_SEED], bump,
        token::mint = usdc_mint, token::authority = pool_state
    )]
    pub reserve_fund: Account<'info, TokenAccount>,
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

pub fn handler(ctx: Context<InitializePool>, interest_rate_bps: u16, agent_pubkey: Pubkey) -> Result<()> {
    let pool = &mut ctx.accounts.pool_state;
    pool.authority = ctx.accounts.authority.key();
    pool.agent_pubkey = agent_pubkey;
    pool.usdc_mint = ctx.accounts.usdc_mint.key();
    pool.total_liquidity = 0;
    pool.total_borrowed = 0;
    pool.interest_rate_bps = interest_rate_bps;
    pool.reserve_fund_balance = 0;
    pool.max_unsecured_bps = DEFAULT_MAX_UNSECURED_BPS;
    pool.is_paused = false;
    pool.bump = ctx.bumps.pool_state;
    pool.vault_bump = ctx.bumps.pool_vault;
    Ok(())
}
