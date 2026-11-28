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
    <section class="mb-12">
      <p class="mb-2 text-sm uppercase tracking-wide text-emerald-400">Cómo funciona</p>
      <h1 class="mb-4 text-3xl font-bold">Microcréditos P2P en USDC, evaluados por IA y liquidados en Solana</h1>
      <p class="max-w-3xl text-slate-300">
        Monotributistas, freelancers y pequeños comercios argentinos que el sistema bancario deja afuera piden
        microcréditos en USDC a un pool comunitario. Un agente de IA analiza su historial (BCRA, ARCA y actividad
        on-chain), firma un dictamen y un programa en Solana desembolsa sin pedir 150% de garantía como el DeFi
        tradicional.
      </p>
      <div class="mt-6 flex gap-3">
        <a routerLink="/pedir-credito" class="rounded bg-emerald-600 px-4 py-2">Pedir crédito</a>
        <a routerLink="/invertir" class="rounded bg-slate-700 px-4 py-2">Invertir USDC</a>
      </div>
    </section>

    <section class="mb-12">
      <h2 class="mb-6 text-2xl font-semibold">El flujo en 4 pasos</h2>
      <ol class="grid gap-4 md:grid-cols-4">
        @for (step of steps; track step.title; let i = $index) {
          <li class="rounded bg-slate-900 p-5">
            <span class="mb-3 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 font-bold">{{ i + 1 }}</span>
            <h3 class="mb-2 font-semibold">{{ step.title }}</h3>
            <p class="text-sm text-slate-300">{{ step.text }}</p>
          </li>
        }
      </ol>
    </section>

    <section class="mb-12">
      <h2 class="mb-6 text-2xl font-semibold">Arquitectura de tres capas</h2>
      <div class="grid gap-4 md:grid-cols-3">
        @for (layer of layers; track layer.title) {
          <div class="rounded border border-slate-800 p-5">
            <h3 class="mb-2 font-semibold text-emerald-400">{{ layer.title }}</h3>
            <p class="text-sm text-slate-300">{{ layer.text }}</p>
          </div>
        }
      </div>
    </section>

    <section class="mb-12">
      <h2 class="mb-6 text-2xl font-semibold">Cuánto te podemos prestar</h2>
      <p class="mb-4 max-w-3xl text-slate-300">
        El score (0 a 100) define el riesgo; tu ahorro en el pool define el monto. El ahorro usado queda bloqueado
        como colateral parcial hasta que repagás.
      </p>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="text-slate-400">
            <tr class="border-b border-slate-800"><th class="py-2">Situación</th><th class="py-2">Límite</th></tr>
          </thead>
          <tbody>
            @for (row of limits; track row.title) {
              <tr class="border-b border-slate-900"><td class="py-2">{{ row.title }}</td><td class="py-2">{{ row.text }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      <p class="mt-3 text-sm text-slate-400">
        Score menor a 60: rechazado. La porción sin colateral nunca supera el 5% de la liquidez total del pool.
      </p>
    </section>

    <section class="mb-12 grid gap-4 md:grid-cols-2">
      <div class="rounded bg-slate-900 p-5">
        <h2 class="mb-3 text-xl font-semibold">Privacidad (Ley 25.326)</h2>
        <ul class="list-disc space-y-2 pl-5 text-sm text-slate-300">
          @for (p of privacy; track p) {
            <li>{{ p }}</li>
          }
        </ul>
      </div>
      <div class="rounded bg-slate-900 p-5">
        <h2 class="mb-3 text-xl font-semibold">Para inversores</h2>
        <ul class="list-disc space-y-2 pl-5 text-sm text-slate-300">
          @for (p of lenders; track p) {
            <li>{{ p }}</li>
          }
        </ul>
      </div>
    </section>

    <section class="mb-12">
      <h2 class="mb-6 text-2xl font-semibold">¿Qué pasa si alguien no paga?</h2>
      <p class="mb-4 max-w-3xl text-slate-300">
        Cumplido el plazo de 30 días sin repago, cualquiera puede ejecutar la liquidación. La pérdida se absorbe en cascada:
      </p>
      <ol class="grid gap-4 md:grid-cols-3">
        @for (step of cascade; track step.title; let i = $index) {
          <li class="rounded border border-slate-800 p-5">
            <p class="mb-1 text-sm text-amber-300">Nivel {{ i + 1 }}</p>
            <h3 class="mb-2 font-semibold">{{ step.title }}</h3>
            <p class="text-sm text-slate-300">{{ step.text }}</p>
          </li>
        }
      </ol>
      <p class="mt-3 text-sm text-slate-400">El default queda registrado en tu reputación on-chain y baja tu score futuro.</p>
    </section>

    <section class="mb-6">
      <h2 class="mb-6 text-2xl font-semibold">Preguntas frecuentes</h2>
      <div class="space-y-3">
        @for (q of faq; track q.title) {
          <details class="rounded bg-slate-900 p-4">
            <summary class="cursor-pointer font-medium">{{ q.title }}</summary>
            <p class="mt-2 text-sm text-slate-300">{{ q.text }}</p>
          </details>
        }
      </div>
    </section>
  `,
})
export class ComoFuncionaComponent {
  readonly steps: Item[] = [
    { title: 'Ingresás tu CUIT/CUIL', text: 'Conectás tu wallet, indicás el monto y aceptás el consentimiento de uso de datos. Podés sumar tu constancia de ARCA en PDF.' },
    { title: 'El agente IA te evalúa', text: 'Consulta tu situación en la Central de Deudores del BCRA, lee tu categoría de Monotributo y mide tu actividad on-chain.' },
    { title: 'Firma un dictamen', text: 'Calcula un score de 0 a 100 y un monto máximo, y firma con Ed25519 una autorización válida por 10 minutos.' },
    { title: 'Solana desembolsa', text: 'El programa verifica la firma del agente on-chain y transfiere los USDC del pool a tu wallet en segundos.' },
  ];

  readonly layers: Item[] = [
    { title: 'Frontend · Angular', text: 'Pedir crédito, invertir y ver métricas del pool. Conecta Phantom o Solflare y arma las transacciones.' },
    { title: 'Agente IA · Node.js', text: 'Junta datos de BCRA, ARCA y Solana, calcula el score y firma la autorización. No guarda documentos.' },
    { title: 'Programa · Anchor/Rust', text: 'Custodia el pool en PDAs, valida la firma Ed25519, aplica límites y registra préstamos y reputación.' },
  ];

  readonly limits: Item[] = [
    { title: 'Sin ahorro en el pool (onboarding)', text: 'Hasta 50 USDC' },
    { title: 'Score 60–74', text: '1.2× tu ahorro libre' },
    { title: 'Score 75–89', text: '1.8× tu ahorro libre' },
    { title: 'Score 90–100', text: '2.5× tu ahorro libre' },
  ];

  readonly privacy = [
    'Tu CUIT y tus documentos nunca se guardan en la blockchain.',
    'On-chain solo queda un hash SHA-256 del dictamen y tu score.',
    'El PDF de ARCA se procesa en memoria y se descarta.',
    'Sin consentimiento explícito no se consulta ningún dato.',
  ];

  readonly lenders = [
    'Depositás USDC en el pool y recibís el interés de los préstamos (5% por ciclo de 30 días).',
    'El 1% de cada interés va al Fondo de Reserva que cubre defaults.',
    'Podés retirar cuando quieras la parte de tu ahorro que no esté bloqueada como colateral.',
    'Todo es verificable: métricas, préstamos y reservas están on-chain.',
  ];

  readonly cascade: Item[] = [
    { title: 'Colateral del deudor', text: 'Se ejecuta el ahorro que el deudor tenía bloqueado en el pool.' },
    { title: 'Fondo de Reserva', text: 'Si no alcanza, se cubre con el fondo acumulado por los intereses de préstamos pagados.' },
    { title: 'Pool', text: 'El remanente se socializa entre los inversores, compensado por la tasa del protocolo.' },
  ];

  readonly faq: Item[] = [
    { title: '¿Necesito cuenta bancaria?', text: 'No. Solo una wallet de Solana (Phantom o Solflare) y tu CUIT/CUIL.' },
    { title: '¿Qué pasa si estoy en situación 3 o peor en el BCRA?', text: 'El agente rechaza la solicitud. Con situación 2 el score parte más bajo.' },
    { title: '¿Cómo subo mi límite?', text: 'Depositando ahorro en el pool y repagando a tiempo: cada préstamo pagado mejora tu reputación on-chain.' },
    { title: '¿Puede el agente aprobar cualquier monto?', text: 'No. El programa vuelve a aplicar los límites por ahorro y por exposición del pool aunque la firma sea válida.' },
    { title: '¿Es dinero real?', text: 'Por ahora el protocolo corre en Solana Devnet con USDC de prueba.' },
  ];
}
