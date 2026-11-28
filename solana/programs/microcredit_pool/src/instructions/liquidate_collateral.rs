use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::{constants::*, errors::MicrocreditError, state::*};

/// Resolución en cascada (sección 8.2): colateral propio -> ReserveFund -> socialización en el pool.
#[derive(Accounts)]
pub struct LiquidateCollateral<'info> {
    /// Cualquier keeper puede invocarla.
    pub keeper: Signer<'info>,
    /// CHECK: solo se usa como seed
    pub borrower: UncheckedAccount<'info>,
    #[account(mut, seeds = [POOL_STATE_SEED], bump = pool_state.bump)]
    pub pool_state: Account<'info, PoolState>,
    #[account(mut, seeds = [POOL_VAULT_SEED], bump = pool_state.vault_bump)]
    pub pool_vault: Account<'info, TokenAccount>,
    #[account(mut, seeds = [RESERVE_FUND_SEED], bump)]
    pub reserve_fund: Account<'info, TokenAccount>,
    #[account(mut, has_one = borrower, seeds = [LOAN_SEED, borrower.key().as_ref()], bump = loan_account.bump)]
    pub loan_account: Account<'info, LoanAccount>,
    #[account(mut, seeds = [REPUTATION_SEED, borrower.key().as_ref()], bump = user_reputation.bump)]
    pub user_reputation: Account<'info, UserReputation>,
    #[account(mut, seeds = [LENDER_SEED, borrower.key().as_ref()], bump = borrower_position.bump)]
    pub borrower_position: Option<Account<'info, LenderPosition>>,
    pub token_program: Program<'info, Token>,
}

pub fn handler(ctx: Context<LiquidateCollateral>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let loan = &mut ctx.accounts.loan_account;
    require!(loan.status == LoanStatus::Active, MicrocreditError::LoanNotActive);
    require!(now > loan.due_timestamp, MicrocreditError::LoanNotOverdue);

    let mut outstanding = loan.principal;

    // Nivel 1: colateral propio (ya está en el vault; se descuenta de la posición del deudor).
    require!(
        loan.collateral_locked == 0 || ctx.accounts.borrower_position.is_some(),
        MicrocreditError::CollateralLocked
    );
    let mut seized = 0;
    if let Some(position) = ctx.accounts.borrower_position.as_mut() {
        seized = loan.collateral_locked.min(position.locked_as_collateral).min(outstanding);
        position.locked_as_collateral -= seized;
        position.deposited = position.deposited.saturating_sub(seized);
        outstanding -= seized;
    }

    // Nivel 2: ReserveFund -> vault.
    let pool = &mut ctx.accounts.pool_state;
    let from_reserve = pool.reserve_fund_balance.min(outstanding).min(ctx.accounts.reserve_fund.amount);
    if from_reserve > 0 {
        let seeds: &[&[u8]] = &[POOL_STATE_SEED, &[pool.bump]];
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.reserve_fund.to_account_info(),
                    to: ctx.accounts.pool_vault.to_account_info(),
                    authority: pool.to_account_info(),
                },
                &[seeds],
            ),
            from_reserve,
        )?;
        pool.reserve_fund_balance -= from_reserve;
        outstanding -= from_reserve;
    }

    // Nivel 3: pérdida socializada en el pool. El colateral confiscado sale del saldo del deudor.
    pool.total_liquidity = pool.total_liquidity.saturating_sub(seized + outstanding);
    pool.total_borrowed = pool.total_borrowed.saturating_sub(loan.principal);

    loan.status = LoanStatus::Defaulted;
    let rep = &mut ctx.accounts.user_reputation;
    rep.loans_defaulted += 1;
    rep.current_score = 0;
    Ok(())
}
