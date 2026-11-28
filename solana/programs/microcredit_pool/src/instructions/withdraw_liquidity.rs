use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::{constants::*, errors::MicrocreditError, state::*};

#[derive(Accounts)]
pub struct WithdrawLiquidity<'info> {
    #[account(mut)]
    pub lender: Signer<'info>,
    #[account(mut, seeds = [POOL_STATE_SEED], bump = pool_state.bump)]
    pub pool_state: Account<'info, PoolState>,
    #[account(mut, seeds = [POOL_VAULT_SEED], bump = pool_state.vault_bump)]
    pub pool_vault: Account<'info, TokenAccount>,
    #[account(mut, seeds = [LENDER_SEED, lender.key().as_ref()], bump = lender_position.bump)]
    pub lender_position: Account<'info, LenderPosition>,
    #[account(mut, token::mint = pool_state.usdc_mint, token::authority = lender)]
    pub lender_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

pub fn handler(ctx: Context<WithdrawLiquidity>, amount: u64) -> Result<()> {
    let position = &mut ctx.accounts.lender_position;
    let available = position.deposited.saturating_sub(position.locked_as_collateral);
    require!(amount > 0, MicrocreditError::InvalidAmount);
    require!(amount <= position.deposited, MicrocreditError::InsufficientLiquidity);
    require!(amount <= available, MicrocreditError::CollateralLocked);
    require!(amount <= ctx.accounts.pool_vault.amount, MicrocreditError::InsufficientLiquidity);

    let seeds: &[&[u8]] = &[POOL_STATE_SEED, &[ctx.accounts.pool_state.bump]];
    token::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.pool_vault.to_account_info(),
                to: ctx.accounts.lender_token.to_account_info(),
                authority: ctx.accounts.pool_state.to_account_info(),
            },
            &[seeds],
        ),
        amount,
    )?;

    position.deposited -= amount;
    let pool = &mut ctx.accounts.pool_state;
    pool.total_liquidity = pool.total_liquidity.checked_sub(amount).ok_or(MicrocreditError::MathOverflow)?;
    Ok(())
}
