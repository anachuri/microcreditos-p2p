use anchor_lang::prelude::*;

use crate::{constants::*, errors::MicrocreditError, state::*};

#[derive(Accounts)]
pub struct PausePool<'info> {
    pub authority: Signer<'info>,
    #[account(
        mut,
        seeds = [POOL_STATE_SEED],
        bump = pool_state.bump,
        has_one = authority @ MicrocreditError::Unauthorized
    )]
    pub pool_state: Account<'info, PoolState>,
}

pub fn handler(ctx: Context<PausePool>, paused: bool) -> Result<()> {
    ctx.accounts.pool_state.is_paused = paused;
    Ok(())
}
