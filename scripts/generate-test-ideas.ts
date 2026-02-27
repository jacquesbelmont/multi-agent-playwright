#!/usr/bin/env ts-node

/**
 * generate-test-ideas.ts — Uso pragmático de IA para expansão de cobertura de testes
 *
 * Este script usa o Claude como co-piloto de QA:
 * em vez de pedir "escreve os testes", pedimos "que cenários complexos eu estou a perder?".
 * A lista gerada serve de input para o engenheiro decidir quais valem a pena implementar.
 *
 * Uso:
 *   npx ts-node scripts/generate-test-ideas.ts "POST /booking — cria reservas de hotel"
 *
 * Requer: ANTHROPIC_API_KEY no .env
 */

import Anthropic from '@anthropic-ai/sdk';
import * as dotenv from 'dotenv';

dotenv.config();

const client = new Anthropic();

async function generateTestIdeas(endpointDescription: string): Promise<void> {
  console.log(`\nA analisar: "${endpointDescription}"\n`);

  const message = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 1500,
    messages: [
      {
        role: 'user',
        content: `Actua como um Engenheiro de QA Sénior especialista em segurança e testes de edge cases.

Analisa o seguinte endpoint/funcionalidade e gera exactamente 10 cenários de teste negativos e complexos que um programador júnior provavelmente esqueceria de testar.

Foca em:
- Boundary Value Analysis (valores limite: min-1, min, max, max+1)
- Equivalence Partitioning (classes de equivalência inválidas)
- Conflitos de estado (concorrência, dupla submissão)
- Type mismatches (string onde espera número, null onde espera string)
- Ataques de segurança básicos (XSS, SQL Injection, overflow)
- Lógica de negócio violada (preço negativo, datas impossíveis)
- Comportamentos de encoding (Unicode, emoji, caracteres especiais)

Endpoint/Funcionalidade: ${endpointDescription}

Formata cada cenário assim:
[CATEGORIA] Cenário → Comportamento esperado`,
      },
    ],
  });

  const content = message.content[0];
  if (content.type === 'text') {
    console.log('═══════════════════════════════════════════════════════');
    console.log('  CENÁRIOS DE TESTE GERADOS POR IA (Claude Opus 4.6)   ');
    console.log('═══════════════════════════════════════════════════════');
    console.log(content.text);
    console.log('═══════════════════════════════════════════════════════');
    console.log('\nPróximo passo: selecionar os mais relevantes e implementar em Playwright.\n');
  }
}

const input = process.argv[2];

if (!input) {
  console.error(
    'Uso: npx ts-node scripts/generate-test-ideas.ts "<descrição do endpoint/funcionalidade>"',
  );
  console.error('Exemplo: npx ts-node scripts/generate-test-ideas.ts "POST /booking — cria reservas"');
  process.exit(1);
}

generateTestIdeas(input).catch((err) => {
  console.error('Erro:', err.message);
  process.exit(1);
});
