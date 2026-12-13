// Integração opcional com IA generativa.
// GEMINI_API_KEY (Google AI Studio, tem plano gratuito) ou ANTHROPIC_API_KEY. Se as duas existirem, usa o Gemini.
const GEMINI = () => process.env.GEMINI_API_KEY;
const KEY = () => process.env.ANTHROPIC_API_KEY || GEMINI();
const MODEL = () => process.env.AI_MODEL || 'claude-haiku-5-5';
const GEMINI_MODEL = () => process.env.GEMINI_MODEL || 'gemini-flash-latest';

async function chamarGemini(system, user, maxTokens) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL()}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI() },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { maxOutputTokens: maxTokens, temperature: 0.2 },
    }),
  });
  if (!r.ok) {
    const det = (await r.text().catch(() => '')).slice(0, 300);
    if (r.status !== 429) console.error('Gemini', r.status, det);
    const e = new Error(r.status === 429 ? 'Limite gratuito da IA atingido. Tente novamente em alguns minutos.' : `Falha na IA (${r.status}): ${det}`);
    e.status = 502;
    throw e;
  }
  const j = await r.json();
  return ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(p => p.text || '').join('').trim();
}

const REGRAS = `Você é um assistente de um escritório de advocacia brasileiro.
Regras obrigatórias:
- NUNCA invente leis, artigos, súmulas, jurisprudência, decisões, números de processo ou fatos.
- Use apenas as informações fornecidas. Quando faltar algo, escreva [PREENCHER: descrição].
- Se mencionar fundamento legal, marque com [VERIFICAR] para conferência do advogado.
- O texto é um RASCUNHO que será revisado e aprovado por advogado antes de qualquer uso.
- Escreva em português do Brasil, de forma clara e formal.`;

function disponivel() { return !!KEY(); }

async function chamar(system, user, maxTokens = 1500) {
  if (!KEY()) {
    const e = new Error('IA generativa não configurada. Defina GEMINI_API_KEY (gratuita) ou ANTHROPIC_API_KEY nas variáveis de ambiente.');
    e.status = 503;
    throw e;
  }
  if (GEMINI()) return chamarGemini(system, user, maxTokens);
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': KEY(), 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL(), max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }),
  });
  if (!r.ok) {
    const e = new Error(`Falha na IA (${r.status}).`);
    e.status = 502;
    throw e;
  }
  const j = await r.json();
  return (j.content || []).map(c => c.text || '').join('').trim();
}

function resumir(texto) {
  return chamar(REGRAS, `Resuma o documento abaixo em até 8 tópicos objetivos (partes, pedidos, decisões, datas e valores citados). Não acrescente nada que não esteja no texto.\n\n---\n${texto.slice(0, 60000)}`, 900);
}

function rascunho(tipo, instrucoes, contexto) {
  return chamar(REGRAS, `Elabore um rascunho de: ${tipo}.\n\nInstruções do advogado:\n${instrucoes}\n\nDados disponíveis do sistema:\n${contexto}`, 3000);
}

module.exports = { disponivel, resumir, rascunho };
