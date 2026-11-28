import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Item {
  title: string;
  text: string;
}

@Component({
  selector: 'app-como-funciona',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="relative mb-14">
      <div class="glow-violet"></div>
      <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-sol-soft">Cómo funciona</p>
      <h1 class="mb-4 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-4xl">
        Microcréditos en <span class="text-gradient-mint">Dólares Digitales</span>, evaluados por IA y liquidados en Solana
      </h1>
      <p class="max-w-3xl text-slate-400">
        Neoplus le da crédito a quienes el sistema bancario deja afuera: monotributistas, freelancers y pequeños
        comercios de Argentina, México, Brasil, Colombia, Bolivia y freelancers Web3 de todo el mundo. Un Agente de IA analiza
        tu historial según tu jurisdicción (BCRA + ARCA en vivo para Argentina; actividad on-chain y documentos fiscales
        para el resto), firma un dictamen y un programa en Solana desembolsa los USDC sin pedir el 150% de garantía
        que exige el DeFi tradicional.
      </p>
      <div class="mt-6 flex flex-wrap gap-3">
        <a routerLink="/pedir-credito" class="btn-primary">Pedir crédito</a>
        <a routerLink="/invertir" class="btn-ghost">Depositar en Tesorería</a>
      </div>
    </section>

    <section class="mb-14">
      <h2 class="mb-6 text-2xl font-bold">El flujo en 4 pasos</h2>
      <ol class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        @for (step of steps; track step.title; let i = $index) {
          <li class="glass-card p-5">
            <span class="mb-3 flex h-9 w-9 items-center justify-center rounded-2xl bg-mint/15 font-bold text-mint">{{ i + 1 }}</span>
            <h3 class="mb-2 font-semibold">{{ step.title }}</h3>
            <p class="text-sm text-slate-400">{{ step.text }}</p>
          </li>
        }
      </ol>
    </section>

    <section class="mb-14">
      <h2 class="mb-6 text-2xl font-bold">Arquitectura de tres capas</h2>
      <div class="grid gap-4 md:grid-cols-3">
        @for (layer of layers; track layer.title) {
          <div class="glass-card-inner p-5">
            <h3 class="mb-2 font-semibold text-sol-soft">{{ layer.title }}</h3>
            <p class="text-sm text-slate-400">{{ layer.text }}</p>
          </div>
        }
      </div>
    </section>

    <section class="mb-14">
      <h2 class="mb-4 text-2xl font-bold">Cuánto te podemos prestar</h2>
      <p class="mb-4 max-w-3xl text-slate-400">
        Tu cupo se calcula como <strong class="text-slate-200">Cupo Base BCRA/ARCA + hasta 2.5× de tu Ahorro en Neoplus</strong>.
        El score (0 a 100) define el riesgo; tu ahorro en la Tesorería define el multiplicador. Lo usado queda bloqueado
        como garantía parcial hasta que repagás.
      </p>
      <div class="glass-card overflow-x-auto p-2">
        <table class="w-full text-left text-sm">
          <thead class="text-xs uppercase tracking-wider text-slate-500">
            <tr class="border-b border-white/[0.06]"><th class="px-4 py-3">Situación</th><th class="px-4 py-3">Límite</th></tr>
          </thead>
          <tbody>
            @for (row of limits; track row.title) {
              <tr class="border-b border-white/[0.04] last:border-0">
                <td class="px-4 py-3 text-slate-300">{{ row.title }}</td>
                <td class="px-4 py-3 font-semibold text-mint">{{ row.text }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="mt-3 text-sm text-slate-500">
        Score menor a 60: rechazado. La porción sin garantía nunca supera el 5% de la liquidez total del pool.
      </p>
    </section>

    <section class="mb-14 grid gap-4 md:grid-cols-2">
      <div class="glass-card p-6">
        <h2 class="mb-3 text-xl font-semibold">Privacidad (Ley 25.326)</h2>
        <ul class="space-y-2.5 text-sm text-slate-300">
          @for (p of privacy; track p) {
            <li class="flex gap-2"><span class="text-mint">✓</span>{{ p }}</li>
          }
        </ul>
      </div>
      <div class="glass-card p-6">
        <h2 class="mb-3 text-xl font-semibold">Para quienes aportan liquidez</h2>
        <ul class="space-y-2.5 text-sm text-slate-300">
          @for (p of lenders; track p) {
            <li class="flex gap-2"><span class="text-mint">✓</span>{{ p }}</li>
          }
        </ul>
      </div>
    </section>

    <section class="mb-14">
      <h2 class="mb-4 text-2xl font-bold">¿Qué pasa si alguien no paga?</h2>
      <p class="mb-4 max-w-3xl text-slate-400">
        Cumplido el plazo de 30 días sin repago, cualquiera puede ejecutar la liquidación. La pérdida se absorbe en cascada:
      </p>
      <ol class="grid gap-4 md:grid-cols-3">
        @for (step of cascade; track step.title; let i = $index) {
          <li class="glass-card-inner p-5">
            <p class="mb-1 text-xs font-semibold uppercase tracking-wider text-ember">Nivel {{ i + 1 }}</p>
            <h3 class="mb-2 font-semibold">{{ step.title }}</h3>
            <p class="text-sm text-slate-400">{{ step.text }}</p>
          </li>
        }
      </ol>
      <p class="mt-3 text-sm text-slate-500">El default queda registrado en tu reputación on-chain y baja tu score futuro.</p>
    </section>

    <section class="mb-6">
      <h2 class="mb-6 text-2xl font-bold">Preguntas frecuentes</h2>
      <div class="space-y-3">
        @for (q of faq; track q.title) {
          <details class="glass-card group p-5">
            <summary class="cursor-pointer list-none font-medium transition-colors group-open:text-mint">{{ q.title }}</summary>
            <p class="mt-2 text-sm text-slate-400">{{ q.text }}</p>
          </details>
        }
      </div>
    </section>
  `,
})
export class ComoFuncionaComponent {
  readonly steps: Item[] = [
    { title: 'Elegís tu jurisdicción', text: 'Conectás tu billetera, elegís país (Argentina, México, Brasil, Colombia, Bolivia o Global) e ingresás tu identidad fiscal con consentimiento de datos.' },
    { title: 'El Agente IA te evalúa', text: 'En Argentina consulta en vivo la Central de Deudores del BCRA y tu Monotributo ARCA; en el resto combina comprobantes fiscales con tu actividad on-chain.' },
    { title: 'Firma un dictamen', text: 'Calcula un score de 0 a 100 y un monto máximo, y firma una autorización criptográfica válida por 10 minutos.' },
    { title: 'Solana desembolsa', text: 'El programa verifica la firma del agente on-chain y transfiere los USDC del pool a tu billetera en segundos.' },
  ];

  readonly layers: Item[] = [
    { title: 'Frontend · Angular', text: 'Pedir crédito, depositar en la Tesorería y ver métricas del pool. Conecta Phantom o Solflare y arma las transacciones.' },
    { title: 'Agente IA · Node.js', text: 'Junta datos de BCRA, ARCA y Solana, calcula el score y firma la autorización. No guarda documentos.' },
    { title: 'Programa · Anchor/Rust', text: 'Custodia el pool, valida la firma del agente, aplica límites y registra préstamos y reputación.' },
  ];

  readonly limits: Item[] = [
    { title: 'Sin ahorro en la Tesorería (onboarding)', text: 'Hasta 50 USDC' },
    { title: 'Score 60–74', text: '1.2× tu ahorro libre' },
    { title: 'Score 75–89', text: '1.8× tu ahorro libre' },
    { title: 'Score 90–100', text: '2.5× tu ahorro libre' },
  ];

  readonly privacy = [
    'Tu CUIT y tus documentos nunca se guardan en la blockchain.',
    'On-chain solo queda un hash del dictamen y tu score.',
    'El PDF de ARCA se procesa en memoria y se descarta.',
    'Sin consentimiento explícito no se consulta ningún dato.',
  ];

  readonly lenders = [
    'Depositás USDC en la Tesorería y recibís el interés de los créditos (5% por ciclo de 30 días).',
    'El 1% de cada interés va al Fondo de Reserva que cubre defaults.',
    'Podés retirar cuando quieras la parte de tu ahorro que no esté bloqueada como garantía.',
    'Todo es verificable: métricas, préstamos y reservas están on-chain.',
  ];

  readonly cascade: Item[] = [
    { title: 'Garantía del deudor', text: 'Se ejecuta el ahorro que el deudor tenía bloqueado en la Tesorería.' },
    { title: 'Fondo de Reserva', text: 'Si no alcanza, se cubre con el fondo acumulado por los intereses de créditos pagados.' },
    { title: 'Pool', text: 'El remanente se socializa entre los aportantes, compensado por la tasa del protocolo.' },
  ];

  readonly faq: Item[] = [
    { title: '¿Necesito cuenta bancaria?', text: 'No. Solo una billetera de Solana (Phantom o Solflare) y tu identidad fiscal (CUIT, RFC, CPF, NIT o alias de freelancer).' },
    { title: '¿Qué pasa si estoy en situación 3 o peor en el BCRA?', text: 'El agente rechaza la solicitud. Con situación 2 el score parte más bajo.' },
    { title: '¿Cómo subo mi límite?', text: 'Depositando ahorro en la Tesorería y repagando a tiempo: cada crédito pagado mejora tu reputación on-chain.' },
    { title: '¿Puede el agente aprobar cualquier monto?', text: 'No. El programa vuelve a aplicar los límites por ahorro y por exposición del pool aunque la firma sea válida.' },
    { title: '¿Es dinero real?', text: 'Por ahora Neoplus corre en Solana Devnet con USDC de prueba.' },
  ];
}
