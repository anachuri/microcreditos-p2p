# 🚀 Contexto Técnico: Microcréditos P2P con Scoring IA en Solana

> **Propósito de este documento:** Servir como fuente única de verdad (*Single Source of Truth*) para el equipo de desarrollo y agentes autónomos (Devin / Copilot / Antigravity) durante el **Dev3pack Global Hackathon (Build Station San Salvador de Jujuy — FI-UNJu / JujuyDev / Superteam ARG)**.

## 1. Visión del Producto y Tracks Objetivo

### Problema
En Argentina, millones de monotributistas, freelancers y pequeños comercios operan diariamente pero quedan excluidos del crédito bancario tradicional por burocracia o tasas prohibitivas. Paralelamente, los protocolos DeFi actuales exigen **sobrecolateralización** (pedir $\$150$ en garantía para prestar $\$100$), lo cual no resuelve la falta de liquidez real.

### Solución
Una plataforma **Web2.5 de Microcréditos P2P en USDC sobre Solana** donde:
1. **Inversores (LPs)** depositan USDC en un pool comunitario para generar rendimiento (APY).
2. **Solicitantes (Monotributistas/Comercios)** conectan su wallet, aceptan el consentimiento de datos (Ley 25.326) y presentan su CUIT/CUIL junto con comprobantes opcionales de ARCA.
3. **Un Agente de IA (Risk Scorer)** consulta su historial crediticio real (BCRA + comprobantes ARCA + actividad on-chain), asigna un *Credit Score* (`0-100`), define el monto máximo aprobado y firma criptográficamente una autorización (`Ed25519`).
4. **Un Smart Contract en Solana (Anchor)** valida la firma del Agente de IA y desembolsa los USDC al instante sin requerir colateral previo.

### Tracks a los que aplica
* **Track Argentina ($\$500$ USDC):** Solución directa al acceso al crédito y ahorro productivo en dólares digitales para trabajadores independientes locales.
* **Mejor App con Agentes de IA ($\$250$ USDC):** Agente autónomo que evalúa riesgo crediticio real y emite pruebas criptográficas verificables on-chain.
* **Mejor App DeFi ($\$250$ USDC):** Pool de liquidez P2P con préstamos subcolateralizados respaldados por reputación on-chain.
* **Solana General ($\$2.500$ / $\$1.500$ / $\$1.000$ USDC).**

---

## 2. Arquitectura del Sistema

El sistema se divide en 3 capas desacopladas para facilitar el desarrollo en paralelo:

```text
+-------------------------------------------------------------------+
|                   FRONTEND (Angular 18+ / TS)                     |
|  - Wallet Connection (@heavy-duty/wallet-adapter / solana/web3)   |
|  - Consentimiento Ley 25.326 + Carga CUIT / PDF Monotributo ARCA  |
|  - Dashboard Inversor (Depósito / Retiro USDC / Métricas TVL)     |
|  - Dashboard Solicitante (Análisis IA -> Score -> Desembolso)     |
+---------------------------------+---------------------------------+
                                  |
            +---------------------+---------------------+
            | (1) Solicita análisis                     | (3) Envía Tx + Firma IA
            v                                           v
+-------------------------------+       +-----------------------------------+
|    BACKEND / AGENTE IA        |       |   SOLANA BLOCKCHAIN (Devnet)      |
|  - Node.js / Express o NestJS |       |  - Programa Anchor (Rust)         |
|  - API BCRA Central Deudores  |       |  - SPL Token (USDC Devnet Mint)   |
|  - Parser PDF ARCA + LLM API  |       |  - PDAs: PoolState, Vault,        |
|  - Firma resultado con        |       |    LoanAccount, UserReputation    |
|    Keypair del Oráculo/Agente |       |  - Guarda solo verification_hash  |
+---------------+---------------+       +-----------------------------------+
                |                                       ^
                +--- (2) Devuelve Score + Firma --------+
```

---

## 3. Motor de Historial Crediticio y Agente de IA (Arquitectura Progresiva)

Para equilibrar velocidad de implementación en el hackathon, privacidad on-chain y escalabilidad comercial en Argentina, el scoring utiliza un **embudo progresivo de 2 capas activas + 1 capa de expansión**:

### Capa 1: Filtro Base Gratuito — API Central de Deudores del BCRA (Obligatoria)
* **Endpoint oficial:** `GET https://api.bcra.gob.ar/centraldedeudores/v1.0/Deudas/{cuit_cuil}`
* **Datos obtenidos:** Situación crediticia oficial (`1` = Normal, `2` = Seguimiento especial, `3` a `6` = Problemas / Insolvencia / Irrecuperable), monto adeudado por entidad, historial de los últimos meses y cheques rechazados.
* **Ventaja:** Pública, gratuita y sin autenticación compleja.
* **Regla de negocio del Agente:**
  * Situación `3, 4, 5 o 6` o cheques rechazados sin levantar $\rightarrow$ **Rechazo automático** (`score < 40`).
  * Situación `1` (sin mora bancaria/fintech) $\rightarrow$ Aprueba línea inicial base (ej. hasta `$100` USDC).
* **Resiliencia Demo:** Implementar caché local y fallback controlado en el backend en caso de latencia o caída temporal del servidor del BCRA durante la presentación.

### Capa 2: Ampliación de Límite — Ingresos ARCA / Monotributo (Opcional para montos mayores)
* **Flujo:** Si el usuario solicita un monto superior al límite base (ej. `$100` a `$500` USDC), puede subir en Angular su **Constancia de Inscripción de Monotributo** o reporte de **Mis Comprobantes (PDF)** descargado de ARCA.
* **Procesamiento IA:** El backend extrae el texto del PDF (categoría A–K, antigüedad, actividad económica) y lo cruza con el historial de transacciones on-chain de su wallet en Solana (`getSignaturesForAddress`).
* **Nota de evolución:** Preparado para migrar a conectores directos bajo el esquema de **Finanzas Abiertas (Open Finance) del BCRA** mediante consentimiento OAuth del usuario.

### Capa 3: Roadmap Post-Hackathon — Scoring Fintech (Burós Privados vía API)
Para evaluar usuarios informales sin historial bancario ni facturación ARCA en milisegundos, la arquitectura contempla integrar por API REST burós comerciales argentinos:
* **Nosis (Score Fintech):** Modelo entrenado para originación digital y préstamos online en Argentina.
* **SIISA:** Especializado en fintech de microcréditos y BNPL, incluyendo segmentos como *"Score Joven"* para perfiles sin historial tradicional.
* **ModoScoring:** API consolidada que cruza BCRA, padrón de ARCA, IGJ y Boletín Oficial.

### Salida Estructurada del Agente de IA
El Agente toma el hash del mensaje (`borrower + approvedAmountUsdc + score + verificationHash + timestamp`), lo firma con `tweetnacl` (`nacl.sign.detached`) usando `AGENT_PRIVATE_KEY` y devuelve:
```json
{
  "score": 84,
  "riskLevel": "BAJO",
  "maxApprovedUsdc": 350,
  "bcraStatus": 1,
  "arcaCategory": "D",
  "reasoning": "Situación 1 en BCRA sin deudas en mora ni cheques rechazados. Categoría D de Monotributo verificada con actividad recurrente en Solana.",
  "verificationHash": "0x9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  "timestamp": 1732800000,
  "signature": "<base58_ed25519_signature>"
}
```

---

## 4. Privacidad y Cumplimiento Regulatorio (Argentina)

1. **Privacidad On-Chain (Zero-PII):** El CUIT/CUIL, la respuesta del BCRA y los PDFs de ARCA **nunca se almacenan en la blockchain**. Se procesan exclusivamente en memoria en el backend. En Solana solo se registra el `verification_hash` ($\text{SHA-256}(\text{cuit} + \text{score} + \text{timestamp})$) y el puntaje numérico.
2. **Protección de Datos Personales (Ley 25.326):** La interfaz en Angular incluye términos y condiciones con **consentimiento expreso** obligatorio (checkbox) antes de consultar datos crediticios y realizar scoring automatizado.
3. **Marco BCRA (PNFC):** Arquitectura diseñada contemplando la normativa de **Proveedores No Financieros de Crédito (PNFC)** del BCRA para el escalamiento comercial post-hackathon.

---

## 5. Especificación del Smart Contract (Solana / Anchor)

* **Framework:** Anchor (`v0.30.x`) en Rust.
* **Red:** Solana Devnet.
* **Token:** SPL Token (USDC de prueba / Mint creado en Devnet para el hackathon).

### Cuentas (PDAs - Program Derived Addresses)
1. **`PoolState` (Seeds: `["pool_state"]`)**
   * `authority`: `Pubkey` (Admin / creador del pool)
   * `agent_pubkey`: `Pubkey` (Clave pública del Agente de IA autorizado para aprobar scores)
   * `usdc_mint`: `Pubkey` (Mint del token USDC)
   * `total_liquidity`: `u64` (Total depositado en el pool)
   * `total_borrowed`: `u64` (Capital actualmente prestado)
   * `interest_rate_bps`: `u16` (Ej: `500` = 5% de interés fijo por ciclo)
   * `bump`: `u8`
2. **`PoolVault` (Seeds: `["pool_vault"]`)**
   * Token Account (ATA controlada por la PDA `PoolState`) que custodia los USDC reales del pool.
3. **`UserReputation` (Seeds: `["reputation", user_pubkey]`)**
   * `user`: `Pubkey`
   * `loans_repaid`: `u32` (Contador de préstamos pagados a tiempo)
   * `loans_defaulted`: `u32`
   * `current_score`: `u8` (`0` a `100`)
   * `bump`: `u8`
4. **`LoanAccount` (Seeds: `["loan", user_pubkey]`)**
   * `borrower`: `Pubkey`
   * `principal`: `u64` (Monto prestado)
   * `amount_to_repay`: `u64` (Principal + interés)
   * `credit_score`: `u8`
   * `verification_hash`: `[u8; 32]` (Hash SHA-256 de la verificación off-chain BCRA/ARCA)
   * `due_timestamp`: `i64` (Fecha límite de pago)
   * `status`: `LoanStatus` (`Active`, `Repaid`, `Defaulted`)
   * `bump`: `u8`

### Instrucciones del Programa
1. **`initialize_pool(interest_rate_bps: u16, agent_pubkey: Pubkey)`**: Inicializa `PoolState` y la bóveda `PoolVault`.
2. **`deposit_liquidity(amount: u64)`**: Transfiere `amount` USDC desde la wallet del inversor hacia `PoolVault`. Incrementa `total_liquidity`.
3. **`request_loan(amount: u64, score: u8, verification_hash: [u8; 32], expiry_ts: i64, signature: [u8; 64])`**:
   * Verifica mediante la instrucción nativa `Ed25519SigVerify` que `agent_pubkey` aprobó ese `borrower`, `amount`, `score` y `verification_hash`.
   * Verifica que `score >= 60` y que `PoolVault` tenga liquidez suficiente.
   * Crea `LoanAccount` con estado `Active` y transfiere `amount` USDC desde `PoolVault` al solicitante.
4. **`repay_loan()`**: Transfiere `amount_to_repay` USDC desde el solicitante hacia `PoolVault`. Marca `LoanAccount` como `Repaid` e incrementa `loans_repaid` y `current_score` en `UserReputation`.
5. **`withdraw_liquidity(amount: u64)`**: Permite al inversor retirar su liquidez disponible desde `PoolVault`.

---

## 6. Especificación del Frontend en Angular

* **Framework:** Angular 18+ (Standalone Components, Signals para estado reactivo, TailwindCSS para UI rápida y limpia).
* **Librerías Web3 para Angular:**
  * `@solana/web3.js`
  * `@solana/spl-token`
  * `@coral-xyz/anchor`
  * `@heavy-duty/wallet-adapter` o wrapper reactivo directo sobre `window.solana` (Phantom).

### Notas de Compatibilidad Angular + Solana
Angular requiere polyfills de Node (`Buffer`, `process`) para `@solana/web3.js` y `@coral-xyz/anchor`:
* Instalar: `npm install buffer process`
* Definir `(window as any).global = window;` y `(window as any).Buffer = Buffer;` en `src/polyfills.ts` o al inicio de `src/main.ts`.
* Configurar `tsconfig.json` con `"skipLibCheck": true`.

### Estructura de Carpetas (`src/app/`)
```text
src/app/
├── core/
│   ├── services/
│   │   ├── wallet.service.ts         # Conexión Phantom/Solflare, balance SOL y USDC (Signals)
│   │   ├── solana-program.service.ts # Carga IDL de Anchor, ejecuta deposit, request_loan, repay
│   │   └── ai-agent.service.ts       # Envía CUIT + PDF ARCA + Consentimiento al backend IA
│   └── idl/
│       └── microcredit_pool.json     # Archivo IDL exportado desde Anchor
├── features/
│   ├── dashboard/                    # Métricas globales del Pool (TVL, APY, Préstamos activos)
│   ├── borrower/                     # Flujo Monotributista: CUIT + Consentimiento + PDF -> Score IA -> Préstamo
│   └── lender/                       # Flujo Inversor: Depositar USDC / Retirar ganancias
└── shared/
    └── components/
        ├── navbar/                   # Botón Conectar Wallet + Badge Devnet + Faucet USDC
        └── tx-toast/                 # Notificación con enlace directo a Solana Explorer (Devnet)
```

---

## 7. Plan de Ejecución y Checklist Final

1. **Devin (Agente Autónomo en GitHub):** Inicializar workspace Anchor, programar las 5 instrucciones con validación `Ed25519` y `verification_hash`, correr `anchor test` y desplegar en Devnet exportando el IDL.
2. **Backend / Agente IA:** Implementar `POST /api/evaluate-credit` integrando consulta real a `api.bcra.gob.ar`, parser de PDF ARCA, análisis LLM y firma `Ed25519`.
3. **Frontend (Angular):** Construir vistas **Pedir Crédito** (con checkbox Ley 25.326, input CUIT, carga opcional de PDF ARCA y dictamen IA en vivo) e **Invertir USDC**, más botón de Faucet USDC para jueces.
## 8. Gestión de Riesgo de Default y Resolución en Cascada (Mora)

Para proteger la solvencia de los proveedores de liquidez en préstamos subcolateralizados, el protocolo implementa **límites dinámicos**, **colateral parcial desde la tesorería** y un **mecanismo de absorción de pérdidas en cascada** ejecutado directamente en el Smart Contract.

### 8.1 Límites Escalonados y Colateral Parcial
* **Sin ahorro previo (Onboarding):** Tope inicial conservador de hasta `50 USDC` (sujeto a Situación 1 en BCRA).
* **Con ahorro en Tesorería (`locked_as_collateral`):** El contrato habilita un multiplicador dinámico sobre el saldo bloqueado según el Score asignado por el Agente de IA:
  * **Score 60–74:** Multiplicador `1.2x` (Ej. ahorra `$100` $\rightarrow$ pide hasta `$120`; riesgo descubierto: `$20`).
  * **Score 75–89:** Multiplicador `1.8x` (Ej. ahorra `$100` $\rightarrow$ pide hasta `$180`; riesgo descubierto: `$80`).
  * **Score 90–100:** Multiplicador `2.5x` (Ej. ahorra `$100` $\rightarrow$ pide hasta `$250`; riesgo descubierto: `$150`).
* **Cap de Exposición por Usuario (`MAX_UNSECURED_CAP`):** Ningún solicitante puede tener una porción descubierta superior al **5% de la liquidez total del pool** (`total_liquidity * 0.05`), evitando que un default individual comprometa el fondo general.

---

### 8.2 Resolución en Cascada ante Incumplimiento (Ejemplo: Préstamo de $250 USDC con $100 USDC de ahorro)

Si al vencer el plazo (`Clock::get()?.unix_timestamp > due_timestamp`) el deudor no salda su cuota, cualquier actor o keeper puede invocar la instrucción `liquidate_collateral()`, disparando el siguiente orden de absorción para cubrir los `$250 USDC` adeudados:

1. **Nivel 1 — Ejecución del Colateral Propio (`$100 USDC`):**
   * El Smart Contract transfiere automáticamente los `$100 USDC` bloqueados en la cuenta `LenderPosition` del deudor hacia la bóveda (`vault`) del pool.
   * *Saldo descubierto remanente:* **`$150 USDC`**.
2. **Nivel 2 — Absorción mediante Fondo de Reserva (`ReserveFund`):**
   * El `1%` de cada interés pagado por préstamos exitosos se acumula en una PDA `ReserveFund`.
   * El contrato debita de esta reserva hasta cubrir el saldo remanente (ej. si el `ReserveFund` dispone de `$50 USDC`, los transfiere al pool, reduciendo la pérdida neta a **`$100 USDC`**).
3. **Nivel 3 — Socialización en el Pool de Liquidez (Prima de Riesgo):**
   * Si el `ReserveFund` no alcanza a cubrir la totalidad del descubierto, el remanente se absorbe proporcionalmente contra los intereses acumulados (APY) del pool —y en última instancia contra el capital disponible—, compensado por la tasa activa del protocolo (ej. `4%` mensual).

---

### 8.3 Consecuencias On-Chain y Off-Chain para el Deudor Moroso
* **Bloqueo On-Chain Permanente:** La cuenta `LoanAccount` pasa a estado `Defaulted` y el score de la wallet cae a `0`, inhabilitando futuros préstamos en el protocolo y en cualquier dApp integrada a este historial crediticio.
* **Retención Automática de Flujos Futuros:** Si el comercio vuelve a recibir USDC en su billetera vinculada con reglas de tesorería activas, el contrato prioriza el saldado de la deuda vencida + intereses punitorios antes de liberar fondos.
* **Reporte a Burós Comerciales (Off-Chain):** Bajo el consentimiento expreso aceptado por el usuario (Ley 25.326), el incumplimiento asociado a su CUIT/CUIL se reporta a burós crediticios argentinos (**Nosis / SIISA**), impactando su calificación en el sistema financiero tradicional.

---

### 8.4 Actualización Sugerida en Anchor (Rust)
* **En `PoolState`:** Agregar `reserve_fund_balance: u64`, `max_unsecured_bps: u16` (ej. `500` = 5%) e `is_paused: bool`.
* **En `LenderPosition`:** Agregar `locked_as_collateral: u64` para impedir retiros mientras exista un préstamo activo respaldado por ese ahorro.
* **Nueva instrucción `liquidate_collateral(borrower)`:** Verifica `current_timestamp > loan.due_timestamp && loan.status == LoanStatus::Active`, ejecuta la cascada (Colateral $\rightarrow$ `ReserveFund` $\rightarrow$ Ajuste de `PoolState`) y marca `loan.status = LoanStatus::Defaulted`.