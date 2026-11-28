import * as anchor from "@coral-xyz/anchor";

module.exports = async function (provider: anchor.AnchorProvider) {
  anchor.setProvider(provider);
  // TODO: initialize_pool con interest_rate_bps y AGENT_PUBKEY del backend.
};
