# Neoplus · Crédito inteligente y ahorro en USDC impulsado por IA en Solana

Monorepo del proyecto para el Dev3pack Solana Hackathon (Build Station Argentina). Contexto completo en [`docs/CONTEXTO.md`](docs/CONTEXTO.md).

**Neoplus** es una plataforma Web2.5 de microcréditos P2P y tesorería automatizada en USDC para monotributistas, freelancers y comercios argentinos: un Agente de IA evalúa el historial crediticio (BCRA + ARCA + on-chain) y un programa Anchor desembolsa los Dólares Digitales sin sobregarantías.

| Carpeta | Stack | Rol |
|---|---|---|
| `solana/` | Anchor 0.30 (Rust) | Programa `microcredit_pool`: pool USDC, préstamos firmados por el Agente IA, reputación y liquidación en cascada |
| `backend/` | Node.js + Express + TypeScript | Agente IA: BCRA + PDF ARCA + actividad on-chain + LLM → score firmado Ed25519 (`POST /api/evaluate-credit`) |
| `frontend/` | Angular 18 + Signals + Tailwind | Panel unificado, Tesorería Neoplus, simulador de crédito IA, consentimiento Ley 25.326 |

## Flujo
1. El solicitante conecta su billetera, ingresa su CUIT y acepta el consentimiento Ley 25.326 (PDF ARCA opcional).
2. El Agente IA devuelve score + `verificationHash` + firma Ed25519.
3. El frontend arma la tx `[Ed25519SigVerify, request_loan]` y el programa desembolsa USDC al instante.

## Arranque rápido
```bash
# Programa (requiere Solana CLI 1.18.26 + Anchor CLI 0.30.1)
cd solana && npm install
anchor keys sync   # genera tu propio program ID si no tenés target/deploy/microcredit_pool-keypair.json
RUSTUP_TOOLCHAIN=nightly-2024-11-01 anchor build
RUSTUP_TOOLCHAIN=nightly-2024-11-01 anchor test --provider.cluster localnet   # Anchor.toml apunta a devnet
anchor deploy --provider.cluster devnet
cp target/idl/microcredit_pool.json ../frontend/src/app/core/idl/

# Backend
cd backend && cp .env.example .env && npm install && npm run keygen && npm run dev

# Frontend
cd frontend && npm install && npm start
```

### Notas de toolchain (Solana 1.18 / platform-tools rustc 1.75)
- `Cargo.lock` está fijado a versiones compatibles con rustc 1.75 (lockfile v3, `blake3 1.5.5`, `proc-macro2 1.0.94`, `ahash 0.8.11`, etc.). No correr `cargo update` sin `CARGO_RESOLVER_INCOMPATIBLE_RUST_VERSIONS=fallback` y volver a `version = 3`.
- El build del IDL de Anchor 0.30.1 necesita un nightly anterior a 2025: `rustup toolchain install nightly-2024-11-01` y `RUSTUP_TOOLCHAIN=nightly-2024-11-01`.
- `solana/package.json` usa `mocha 9` y un override de `uuid` para `rpc-websockets` (ts-mocha en CommonJS).
- Si cambia el program ID, actualizarlo en `frontend/src/environments/*.ts` y `PROGRAM_ID` del backend.

## Devnet
| Recurso | Dirección |
|---|---|
| Programa `microcredit_pool` | [`GZnzjmWZyJvbFKeJkHGw2Z11333dyjFfHEUGqoEE9shr`](https://explorer.solana.com/address/GZnzjmWZyJvbFKeJkHGw2Z11333dyjFfHEUGqoEE9shr?cluster=devnet) |
| `PoolState` | `7F9pMRudV55G1L8Q6xffNPMZaGp6mb8w94pL1kTSK1u8` |
| USDC (Circle Devnet) | `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` |
| Agente IA (pubkey) | `3jFnJg4jq2qkdxkN1UxNVx8MfHPPmwWYupNLPDPBfkkw` |

Pool inicializado con `interest_rate_bps = 500` vía `solana/scripts/init-devnet.ts`. La clave privada del agente no está en el repo: el backend la lee de `AGENT_PRIVATE_KEY` en `backend/.env`. USDC de prueba: https://faucet.circle.com (Solana Devnet).

La app incluye un **Modo Demo (Devnet)** en la barra superior: autocompletar CUIT de prueba, airdrop de SOL para fees y link al faucet de USDC, para recorrer todo el flujo en menos de 15 segundos.

## Límites de crédito (sección 8.1)
| Situación | Límite on-chain |
|---|---|
| Sin ahorro en la Tesorería | 50 USDC |
| Score 60–74 | 1.2x ahorro libre |
| Score 75–89 | 1.8x ahorro libre |
| Score 90–100 | 2.5x ahorro libre |

El límite on-chain es **50 USDC sin ahorro**, o **ahorro libre × multiplicador por score** (hasta 2.5×) con ahorro en Neoplus. El ahorro usado queda bloqueado (`locked_as_collateral`) hasta `repay_loan`, y la porción descubierta no puede superar el 5% de `total_liquidity`. El backend replica este límite leyendo `LenderPosition` para no firmar montos que el programa rechazaría.

## Tesorería & Chanchito IA
El ahorro se deposita con `deposit_liquidity` en el mismo pool: rinde la tasa del pool y queda como colateral parcial (`locked_as_collateral`) para los límites 1.2x/1.8x/2.5x.

| Endpoint | Qué hace |
|---|---|
| `POST /api/treasury/parse-rule` | `{ walletAddress, naturalLanguageRule, currentUsdcBalance }` → regla JSON (`PERCENTAGE_ON_INFLOW`, `RECURRING_TARGET`, `AUTO_REPAY_SURPLUS`) con rendimiento estimado y línea de crédito. Usa el LLM si hay `LLM_API_KEY`; si no, un parser determinístico. |
| `GET /api/treasury/check-inflow/:walletAddress?percentage=20&since=<unix>` | Busca transferencias entrantes de USDC al ATA (últimas 24 h por defecto) y devuelve la recomendación de `deposit_liquidity`. |

El administrador puede pausar el pool con `pause_pool(true)` (bloquea depósitos y préstamos) y reanudarlo con `pause_pool(false)`.

