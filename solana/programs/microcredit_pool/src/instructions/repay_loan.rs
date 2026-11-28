use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::{constants::*, errors::MicrocreditError, state::*};

#[derive(Accounts)]
pub struct RepayLoan<'info> {
    #[account(mut)]
    pub borrower: Signer<'info>,
    #[account(mut, seeds = [POOL_STATE_SEED], bump = pool_state.bump)]
    pub pool_state: Account<'info, PoolState>,
    #[account(mut, seeds = [POOL_VAULT_SEED], bump = pool_state.vault_bump)]
    pub pool_vault: Account<'info, TokenAccount>,
    #[account(mut, seeds = [RESERVE_FUND_SEED], bump)]
    pub reserve_fund: Account<'info, TokenAccount>,
    #[account(
        mut, close = borrower, has_one = borrower,
        seeds = [LOAN_SEED, borrower.key().as_ref()], bump = loan_account.bump
    )]
    pub loan_account: Account<'info, LoanAccount>,
    #[account(mut, seeds = [REPUTATION_SEED, borrower.key().as_ref()], bump = user_reputation.bump)]
    pub user_reputation: Account<'info, UserReputation>,
    #[account(mut, seeds = [LENDER_SEED, borrower.key().as_ref()], bump = borrower_position.bump)]
    pub borrower_position: Option<Account<'info, LenderPosition>>,
    #[account(mut, token::mint = pool_state.usdc_mint, token::authority = borrower)]
    pub borrower_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

pub fn handler(ctx: Context<RepayLoan>) -> Result<()> {
    let loan = &ctx.accounts.loan_account;
    require!(loan.status == LoanStatus::Active, MicrocreditError::LoanNotActive);

    let principal = loan.principal;
    let collateral = loan.collateral_locked;
    require!(
        collateral == 0 || ctx.accounts.borrower_position.is_some(),
        MicrocreditError::CollateralLocked
    );
    let interest = loan.amount_to_repay - loan.principal;
    let reserve_cut = interest * RESERVE_FEE_BPS / BPS_DENOMINATOR;
    let to_pool = loan.amount_to_repay - reserve_cut;

    let a = &ctx.accounts;
    pay(a, a.pool_vault.to_account_info(), to_pool)?;
    if reserve_cut > 0 {
        pay(a, a.reserve_fund.to_account_info(), reserve_cut)?;
    }

    ctx.accounts.loan_account.status = LoanStatus::Repaid;
    if let Some(position) = ctx.accounts.borrower_position.as_mut() {
        position.locked_as_collateral = position.locked_as_collateral.saturating_sub(collateral);
    }

    let rep = &mut ctx.accounts.user_reputation;
    rep.loans_repaid += 1;
    rep.current_score = rep.current_score.saturating_add(REPUTATION_SCORE_BONUS).min(100);

    let pool = &mut ctx.accounts.pool_state;
    pool.total_borrowed = pool.total_borrowed.saturating_sub(principal);
    pool.total_liquidity = pool.total_liquidity.checked_add(interest - reserve_cut).ok_or(MicrocreditError::MathOverflow)?;
    pool.reserve_fund_balance = pool.reserve_fund_balance.checked_add(reserve_cut).ok_or(MicrocreditError::MathOverflow)?;
    Ok(())
}

fn pay<'info>(a: &RepayLoan<'info>, to: AccountInfo<'info>, amount: u64) -> Result<()> {
    token::transfer(
        CpiContext::new(
            a.token_program.to_account_info(),
            Transfer {
                from: a.borrower_token.to_account_info(),
                to,
                authority: a.borrower.to_account_info(),
            },
        ),
        amount,
    )
}
