use anchor_lang::prelude::*;
use anchor_lang::solana_program::{
    ed25519_program,
    sysvar::instructions::{load_current_index_checked, load_instruction_at_checked},
};

use crate::errors::MicrocreditError;

/// Mensaje firmado por el agente: borrower | amount | score | verification_hash | expiry_ts.
pub fn build_agent_message(
    borrower: &Pubkey,
    amount: u64,
    score: u8,
    verification_hash: &[u8; 32],
    expiry_ts: i64,
) -> Vec<u8> {
    let mut msg = Vec::with_capacity(32 + 8 + 1 + 32 + 8);
    msg.extend_from_slice(borrower.as_ref());
    msg.extend_from_slice(&amount.to_le_bytes());
    msg.push(score);
    msg.extend_from_slice(verification_hash);
    msg.extend_from_slice(&expiry_ts.to_le_bytes());
    msg
}

/// Verifica que la instrucción anterior sea un Ed25519SigVerify del `agent` sobre `message`.
pub fn verify_ed25519_ix(
    ix_sysvar: &AccountInfo,
    agent: &Pubkey,
    message: &[u8],
    signature: &[u8; 64],
) -> Result<()> {
    let current = load_current_index_checked(ix_sysvar)? as usize;
    require!(current > 0, MicrocreditError::MissingEd25519Instruction);
    let ix = load_instruction_at_checked(current - 1, ix_sysvar)?;
    require_keys_eq!(ix.program_id, ed25519_program::ID, MicrocreditError::MissingEd25519Instruction);

    // Layout: [num_sigs u8, pad u8, sig_off u16, sig_ix u16, pk_off u16, pk_ix u16, msg_off u16, msg_size u16, msg_ix u16]
    let data = &ix.data;
    require!(data.len() >= 16 && data[0] == 1, MicrocreditError::InvalidAgentSignature);
    let read_u16 = |i: usize| u16::from_le_bytes([data[i], data[i + 1]]) as usize;
    let (sig_off, pk_off, msg_off, msg_len) = (read_u16(2), read_u16(6), read_u16(10), read_u16(12));
    // Los datos verificados deben estar dentro de la misma instrucción Ed25519 (index = u16::MAX).
    let same_ix = u16::MAX as usize;
    require!(
        read_u16(4) == same_ix && read_u16(8) == same_ix && read_u16(14) == same_ix,
        MicrocreditError::InvalidAgentSignature
    );

    let pk = data.get(pk_off..pk_off + 32).ok_or(MicrocreditError::InvalidAgentSignature)?;
    let sig = data.get(sig_off..sig_off + 64).ok_or(MicrocreditError::InvalidAgentSignature)?;
    let msg = data.get(msg_off..msg_off + msg_len).ok_or(MicrocreditError::InvalidAgentSignature)?;

    require!(pk == agent.as_ref(), MicrocreditError::InvalidAgentSignature);
    require!(sig == signature.as_ref(), MicrocreditError::InvalidAgentSignature);
    require!(msg == message, MicrocreditError::InvalidAgentSignature);
    Ok(())
}
