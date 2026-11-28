use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::instructions as ix_sysvar;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::{constants::*, errors::MicrocreditError, state::*, utils::ed25519};

#[derive(Accounts)]
pub struct RequestLoan<'info> {
    #[account(mut)]
    pub borrower: Signer<'info>,
    #[account(mut, seeds = [POOL_STATE_SEED], bump = pool_state.bump)]
    pub pool_state: Account<'info, PoolState>,
    #[account(mut, seeds = [POOL_VAULT_SEED], bump = pool_state.vault_bump)]
    pub pool_vault: Account<'info, TokenAccount>,
    #[account(
        init, payer = borrower, space = 8 + LoanAccount::INIT_SPACE,
        seeds = [LOAN_SEED, borrower.key().as_ref()], bump
    )]
    pub loan_account: Account<'info, LoanAccount>,
    #[account(
        init_if_needed, payer = borrower, space = 8 + UserReputation::INIT_SPACE,
        seeds = [REPUTATION_SEED, borrower.key().as_ref()], bump
    )]
    pub user_reputation: Account<'info, UserReputation>,
    /// Ahorro del solicitante en el pool (opcional) usado como colateral parcial.
    #[account(mut, seeds = [LENDER_SEED, borrower.key().as_ref()], bump = borrower_position.bump)]
    pub borrower_position: Option<Account<'info, LenderPosition>>,
    #[account(mut, token::mint = pool_state.usdc_mint, token::authority = borrower)]
    pub borrower_token: Account<'info, TokenAccount>,
    /// CHECK: sysvar de instrucciones, validado por dirección
    #[account(address = ix_sysvar::ID)]
    pub instructions_sysvar: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handler(
    ctx: Context<RequestLoan>,
    amount: u64,
    score: u8,
    verification_hash: [u8; 32],
    expiry_ts: i64,
    signature: [u8; 64],
) -> Result<()> {
    let pool = &ctx.accounts.pool_state;
    let now = Clock::get()?.unix_timestamp;
    require!(!pool.is_paused, MicrocreditError::PoolPaused);
    require!(amount > 0, MicrocreditError::InvalidAmount);
    require!(score >= MIN_SCORE, MicrocreditError::ScoreTooLow);
    require!(now <= expiry_ts, MicrocreditError::AuthorizationExpired);
    require!(ctx.accounts.pool_vault.amount >= amount, MicrocreditError::InsufficientLiquidity);
    require!(ctx.accounts.user_reputation.loans_defaulted == 0, MicrocreditError::UserDefaulted);

    let message = ed25519::build_agent_message(&ctx.accounts.borrower.key(), amount, score, &verification_hash, expiry_ts);
    ed25519::verify_ed25519_ix(&ctx.accounts.instructions_sysvar, &pool.agent_pubkey, &message, &signature)?;

    let savings = ctx
        .accounts
        .borrower_position
        .as_ref()
        .map(|p| p.deposited.saturating_sub(p.locked_as_collateral))
        .unwrap_or(0);
    let credit_limit = if savings == 0 {
        ONBOARDING_CAP
    } else {
        (savings as u128 * collateral_multiplier_bps(score) as u128 / BPS_DENOMINATOR as u128) as u64
    };
    require!(amount <= credit_limit, MicrocreditError::ExceedsCreditLimit);

    let collateral = savings.min(amount);
    let max_unsecured = (pool.total_liquidity as u128 * pool.max_unsecured_bps as u128 / BPS_DENOMINATOR as u128) as u64;
    require!(amount - collateral <= max_unsecured, MicrocreditError::ExceedsUnsecuredCap);

    let interest = (amount as u128 * pool.interest_rate_bps as u128 / BPS_DENOMINATOR as u128) as u64;
    let seeds: &[&[u8]] = &[POOL_STATE_SEED, &[pool.bump]];
    token::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.pool_vault.to_account_info(),
                to: ctx.accounts.borrower_token.to_account_info(),
                authority: ctx.accounts.pool_state.to_account_info(),
            },
            &[seeds],
        ),
        amount,
    )?;

    let loan = &mut ctx.accounts.loan_account;
    loan.borrower = ctx.accounts.borrower.key();
    loan.principal = amount;
    loan.collateral_locked = collateral;
    loan.amount_to_repay = amount.checked_add(interest).ok_or(MicrocreditError::MathOverflow)?;
    loan.credit_score = score;
    loan.verification_hash = verification_hash;
    loan.due_timestamp = now + LOAN_DURATION_SECS;
    loan.status = LoanStatus::Active;
    loan.bump = ctx.bumps.loan_account;

    if let Some(position) = ctx.accounts.borrower_position.as_mut() {
        position.locked_as_collateral += collateral;
    }

    let rep = &mut ctx.accounts.user_reputation;
    rep.user = ctx.accounts.borrower.key();
    rep.current_score = score;
    rep.bump = ctx.bumps.user_reputation;

    let pool = &mut ctx.accounts.pool_state;
    pool.total_borrowed = pool.total_borrowed.checked_add(amount).ok_or(MicrocreditError::MathOverflow)?;
    Ok(())
}
