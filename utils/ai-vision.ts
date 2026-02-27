import Anthropic from '@anthropic-ai/sdk';
import * as fs from 'fs';
import * as dotenv from 'dotenv';

// Safety net: ensure .env is loaded even when this module runs inside a
// Playwright worker process (which forks after the main process, so dotenv
// calls in playwright.config.ts are not guaranteed to propagate).
dotenv.config();

export interface VisualAnalysis {
  isBug: boolean;
  reason: string;
}

/**
 * Agente de Triagem Visual
 * Compara duas imagens usando o Claude para determinar se a diferença
 * é um bug estrutural/layout ou apenas uma mudança de dados dinâmicos.
 */
export async function analyzeVisualDiffWithAI(
  baselinePath: string, 
  actualPath: string
): Promise<VisualAnalysis> {
  
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY environment variable is required para a triagem visual.');
  }

  const client = new Anthropic();

  // Converter as imagens para Base64 (formato exigido pela API Vision)
  const baselineBase64 = fs.readFileSync(baselinePath).toString('base64');
  const actualBase64 = fs.readFileSync(actualPath).toString('base64');

  const response = await client.messages.create({
    // Usamos o modelo de visão mais recente da Anthropic
    model: 'claude-3-5-sonnet-latest', 
    max_tokens: 1024,
    system: "És um Senior QA Automation Engineer. A tua função é analisar falhas em testes de Regressão Visual.",
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Imagem 1: Baseline (Esperada)' },
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: baselineBase64 } },
          { type: 'text', text: 'Imagem 2: Atual (Resultado do Teste)' },
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: actualBase64 } },
          { 
            type: 'text', 
            text: 'Compara a Imagem 1 com a Imagem 2. Ignora mudanças em texto dinâmico (descrições longas, nomes, preços). Foca-te APENAS na estrutura: o layout quebrou? Há botões sobrepostos? Elementos chave desapareceram? \n\nResponde APENAS com um objeto JSON válido neste formato (sem formatação markdown):\n{ "isBug": boolean, "reason": "breve explicação técnica" }' 
          }
        ]
      }
    ]
  });

  const textResponse = response.content
    .filter(b => b.type === 'text')
    .map(b => (b as Anthropic.TextBlock).text)
    .join('');

  // Extrair e fazer parse do JSON
  try {
    const jsonMatch = textResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as VisualAnalysis;
    }
    throw new Error('Formato JSON não encontrado na resposta.');
  } catch (error) {
    console.error('Falha ao analisar a resposta do Claude:', textResponse);
    throw new Error('O Agente IA falhou ao determinar o resultado visual.');
  }
}