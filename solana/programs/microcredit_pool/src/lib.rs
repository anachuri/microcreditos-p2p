use anchor_lang::prelude::*;

pub mod constants;
pub mod errors;
pub mod instructions;
pub mod state;
pub mod utils;

use instructions::*;

declare_id!("GZnzjmWZyJvbFKeJkHGw2Z11333dyjFfHEUGqoEE9shr");

#[program]
pub mod microcredit_pool {
    use super::*;

    pub fn initialize_pool(
        ctx: Context<InitializePool>,
        interest_rate_bps: u16,
        agent_pubkey: Pubkey,
    ) -> Result<()> {
        instructions::initialize_pool::handler(ctx, interest_rate_bps, agent_pubkey)
    }

    pub fn deposit_liquidity(ctx: Context<DepositLiquidity>, amount: u64) -> Result<()> {
        instructions::deposit_liquidity::handler(ctx, amount)
    }

    pub fn withdraw_liquidity(ctx: Context<WithdrawLiquidity>, amount: u64) -> Result<()> {
        instructions::withdraw_liquidity::handler(ctx, amount)
    }

    pub fn request_loan(
        ctx: Context<RequestLoan>,
        amount: u64,
        score: u8,
        verification_hash: [u8; 32],
        expiry_ts: i64,
        signature: [u8; 64],
    ) -> Result<()> {
        instructions::request_loan::handler(ctx, amount, score, verification_hash, expiry_ts, signature)
    }

    pub fn repay_loan(ctx: Context<RepayLoan>) -> Result<()> {
        instructions::repay_loan::handler(ctx)
    }

    pub fn liquidate_collateral(ctx: Context<LiquidateCollateral>) -> Result<()> {
        instructions::liquidate_collateral::handler(ctx)
    }

    pub fn pause_pool(ctx: Context<PausePool>, paused: bool) -> Result<()> {
        instructions::pause_pool::handler(ctx, paused)
    }
}
