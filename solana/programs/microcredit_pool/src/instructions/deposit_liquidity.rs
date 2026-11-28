use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::{constants::*, errors::MicrocreditError, state::*};

#[derive(Accounts)]
pub struct DepositLiquidity<'info> {
    #[account(mut)]
    pub lender: Signer<'info>,
    #[account(mut, seeds = [POOL_STATE_SEED], bump = pool_state.bump)]
    pub pool_state: Account<'info, PoolState>,
    #[account(mut, seeds = [POOL_VAULT_SEED], bump = pool_state.vault_bump)]
    pub pool_vault: Account<'info, TokenAccount>,
    #[account(
        init_if_needed, payer = lender, space = 8 + LenderPosition::INIT_SPACE,
        seeds = [LENDER_SEED, lender.key().as_ref()], bump
    )]
    pub lender_position: Account<'info, LenderPosition>,
    #[account(mut, token::mint = pool_state.usdc_mint, token::authority = lender)]
    pub lender_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<DepositLiquidity>, amount: u64) -> Result<()> {
    require!(!ctx.accounts.pool_state.is_paused, MicrocreditError::PoolPaused);
    require!(amount > 0, MicrocreditError::InvalidAmount);

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.lender_token.to_account_info(),
                to: ctx.accounts.pool_vault.to_account_info(),
                authority: ctx.accounts.lender.to_account_info(),
            },
        ),
        amount,
    )?;

    let position = &mut ctx.accounts.lender_position;
    position.owner = ctx.accounts.lender.key();
    position.bump = ctx.bumps.lender_position;
    position.deposited = position.deposited.checked_add(amount).ok_or(MicrocreditError::MathOverflow)?;

    let pool = &mut ctx.accounts.pool_state;
    pool.total_liquidity = pool.total_liquidity.checked_add(amount).ok_or(MicrocreditError::MathOverflow)?;
    Ok(())
}
