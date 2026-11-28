# Microcréditos P2P con Scoring IA en Solana

Monorepo del proyecto para el Dev3pack Global Hackathon. Contexto completo en [`docs/CONTEXTO.md`](docs/CONTEXTO.md).

| Carpeta | Stack | Rol |
|---|---|---|
| `solana/` | Anchor 0.30 (Rust) | Programa `microcredit_pool`: pool USDC, préstamos firmados por el Agente IA, reputación y liquidación en cascada |
| `backend/` | Node.js + Express + TypeScript | Agente IA: BCRA + PDF ARCA + actividad on-chain + LLM → score firmado Ed25519 (`POST /api/evaluate-credit`) |
| `frontend/` | Angular 18 + Signals + Tailwind | Dashboards Inversor / Solicitante, conexión Phantom, consentimiento Ley 25.326 |

## Flujo
1. Frontend envía CUIT + consentimiento + PDF ARCA (opcional) al backend.
2. Backend devuelve score + `verificationHash` + firma Ed25519 del agente.
3. Frontend arma la tx `[Ed25519SigVerify, request_loan]` y el programa desembolsa USDC.

## Arranque rápido
```bash
# Programa
cd solana && anchor build && anchor test
anchor deploy --provider.cluster devnet
cp target/idl/microcredit_pool.json ../frontend/src/app/core/idl/

# Backend
cd backend && cp .env.example .env && npm install && npm run dev

# Frontend
cd frontend && npm install && npm start
```
