// Integração opcional com IA generativa (Anthropic). Depende da variável ANTHROPIC_API_KEY.
const KEY = () => process.env.ANTHROPIC_API_KEY;
const MODEL = () => process.env.AI_MODEL || 'claude-haiku-5-5';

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
    const e = new Error('IA generativa não configurada. Defina ANTHROPIC_API_KEY nas variáveis de ambiente.');
    e.status = 503;
    throw e;
  }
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
