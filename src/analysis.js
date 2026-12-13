// Análise de documentos: extração de texto, dados-chave, categoria e documentos faltantes.
// Funciona sem API externa (regras + regex). Se ANTHROPIC_API_KEY existir, o resumo usa IA.
const ai = require('./ai');

async function extrairTexto(buffer, mime, nome) {
  if (!buffer) return '';
  if (mime === 'application/pdf' || /\.pdf$/i.test(nome || '')) {
    try {
      const pdf = require('pdf-parse/lib/pdf-parse.js');
      const r = await pdf(buffer);
      return (r.text || '').trim();
    } catch (e) { return ''; }
  }
  if (/^text\//.test(mime || '') || /\.(txt|csv|md)$/i.test(nome || '')) return buffer.toString('utf8');
  return ''; // imagens: OCR é feito no navegador (Tesseract) e o texto é enviado junto
}

const RX = {
  processoCNJ: /\b\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}\b/g,
  cpf: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g,
  cnpj: /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g,
  data: /\b(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])\/(\d{4})\b/g,
  dataExtenso: /\b\d{1,2} de (janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro) de \d{4}\b/gi,
  valor: /R\$\s?\d{1,3}(?:\.\d{3})*(?:,\d{2})?/g,
  email: /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g,
  telefone: /\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b/g,
  oab: /\bOAB\s?\/?\s?[A-Z]{2}\s?n?º?\s?\d{3,6}\b/gi,
};

function uniq(a) { return [...new Set((a || []).map(s => s.trim()))].slice(0, 20); }

function extrairNomes(texto) {
  // Heurística: sequências de palavras capitalizadas (2 a 6), filtrando termos comuns de documentos.
  const stop = /^(Poder|Judiciário|Tribunal|Justiça|Estado|Comarca|Vara|Processo|Excelentíssimo|Senhor|Doutor|Juiz|Direito|Classe|Assunto|Autor|Réu|Rua|Avenida|Bairro|Página|República|Federativa|Brasil|Ministério|Público|Secretaria|Cível|Criminal|Trabalho)$/i;
  const rx = /\b([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(?:\s(?:da|de|do|dos|das|e)?\s?[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+){1,5})\b/g;
  const out = [];
  let m;
  while ((m = rx.exec(texto))) {
    const partes = m[1].split(/\s+/).filter(p => !/^(da|de|do|dos|das|e)$/.test(p));
    if (partes.length >= 2 && !partes.some(p => stop.test(p))) out.push(m[1]);
  }
  // Também nomes em CAIXA ALTA (comuns em petições)
  const rxUp = /\b([A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}(?:\s(?:DA|DE|DO|DOS|DAS|E)?\s?[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,}){1,5})\b/g;
  while ((m = rxUp.exec(texto))) {
    const p = m[1].split(/\s+/);
    if (p.length >= 2 && p.length <= 6 && !p.some(x => stop.test(x))) out.push(m[1]);
  }
  return uniq(out).slice(0, 12);
}

const CATEGORIAS = [
  ['Documento pessoal', /\b(RG|registro geral|carteira de identidade|CNH|habilitação|CPF)\b/i],
  ['Comprovante de residência', /\b(comprovante de (residência|endereço)|conta de (luz|água|energia)|fatura)\b/i],
  ['Procuração', /\bprocuração\b|\bad judicia\b|\boutorgante\b/i],
  ['Contrato', /\bcontrato\b|\bcontratante\b|\bcláusula\b/i],
  ['Petição', /\bpetição|excelentíssimo|vem respeitosamente|requer a vossa\b/i],
  ['Decisão/Sentença', /\bsentença\b|\bdecisão\b|\bdespacho\b|\bjulgo (procedente|improcedente)\b|\bacórdão\b/i],
  ['Intimação/Citação', /\bintima(ção|do|da)\b|\bcita(ção|do|da)\b|\bmandado\b/i],
  ['Documento trabalhista', /\b(CTPS|carteira de trabalho|holerite|contracheque|TRCT|rescisão|FGTS)\b/i],
  ['Documento previdenciário', /\b(INSS|CNIS|benefício previdenciário|perícia|aposentadoria)\b/i],
  ['Laudo/Atestado médico', /\b(laudo|atestado|CID|médico|exame)\b/i],
  ['Certidão', /\bcertidão\b/i],
  ['Comprovante de pagamento', /\b(comprovante de pagamento|recibo|PIX|transferência|boleto)\b/i],
];

function sugerirCategoria(texto, nome) {
  const alvo = `${nome || ''}\n${texto || ''}`;
  const hits = CATEGORIAS.map(([cat, rx]) => [cat, (alvo.match(new RegExp(rx.source, 'gi')) || []).length])
    .filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  return { sugerida: hits[0] ? hits[0][0] : 'Outros', alternativas: hits.slice(1, 4).map(h => h[0]) };
}

const CHECKLISTS = {
  padrao: ['Documento pessoal', 'Comprovante de residência', 'Procuração', 'Contrato'],
  trabalhista: ['Documento pessoal', 'Comprovante de residência', 'Procuração', 'Contrato', 'Documento trabalhista'],
  previdenciario: ['Documento pessoal', 'Comprovante de residência', 'Procuração', 'Contrato', 'Documento previdenciário', 'Laudo/Atestado médico'],
  familia: ['Documento pessoal', 'Comprovante de residência', 'Procuração', 'Contrato', 'Certidão'],
  consumidor: ['Documento pessoal', 'Comprovante de residência', 'Procuração', 'Contrato', 'Comprovante de pagamento'],
};

const NOMES_DOC = {
  'Documento pessoal': 'RG/CNH e CPF',
  'Comprovante de residência': 'Comprovante de residência recente',
  'Procuração': 'Procuração assinada',
  'Contrato': 'Contrato de honorários assinado',
  'Documento trabalhista': 'CTPS, holerites e/ou TRCT',
  'Documento previdenciário': 'CNIS / carta de indeferimento do INSS',
  'Laudo/Atestado médico': 'Laudos e atestados médicos',
  'Certidão': 'Certidões (nascimento/casamento)',
  'Comprovante de pagamento': 'Comprovantes de pagamento / notas fiscais',
};

function checklistPorTipo(tipoAcao) {
  const t = (tipoAcao || '').toLowerCase();
  if (/trabalh/.test(t)) return CHECKLISTS.trabalhista;
  if (/previd|inss|aposent/.test(t)) return CHECKLISTS.previdenciario;
  if (/fam|divór|divor|aliment|guarda|invent/.test(t)) return CHECKLISTS.familia;
  if (/consum/.test(t)) return CHECKLISTS.consumidor;
  return CHECKLISTS.padrao;
}

function documentosFaltantes(tipoAcao, categoriasExistentes) {
  const tem = new Set(categoriasExistentes || []);
  return checklistPorTipo(tipoAcao).filter(c => !tem.has(c)).map(c => ({ categoria: c, descricao: NOMES_DOC[c] || c }));
}

function resumoExtrativo(texto, max = 5) {
  const frases = (texto || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).filter(f => f.length > 40 && f.length < 400);
  if (!frases.length) return '';
  const chave = /(requer|decid|julg|determin|intim|prazo|audiência|valor|condena|pagamento|contrat|sentença|pedido)/i;
  const pont = frases.map((f, i) => [f, (chave.test(f) ? 3 : 0) + (i < 3 ? 1 : 0) + Math.min(2, (f.match(/\d/g) || []).length / 5)]);
  const top = pont.map((p, i) => [...p, i]).sort((a, b) => b[1] - a[1]).slice(0, max).sort((a, b) => a[2] - b[2]);
  return top.map(t => t[0]).join(' ');
}

async function analisar({ texto, nome, tipoAcao, categoriasExistentes }) {
  const t = texto || '';
  const dados = {
    numeros_processo: uniq(t.match(RX.processoCNJ)),
    cpfs: uniq(t.match(RX.cpf)),
    cnpjs: uniq(t.match(RX.cnpj)),
    datas: uniq([...(t.match(RX.data) || []), ...(t.match(RX.dataExtenso) || [])]),
    valores: uniq(t.match(RX.valor)),
    emails: uniq(t.match(RX.email)),
    oab: uniq(t.match(RX.oab)),
    nomes: extrairNomes(t),
  };
  const categoria = sugerirCategoria(t, nome);
  let resumo = '';
  let resumo_fonte = 'regras';
  if (t.length > 200 && ai.disponivel()) {
    try { resumo = await ai.resumir(t); resumo_fonte = 'ia'; } catch (e) { resumo = ''; }
  }
  if (!resumo) resumo = resumoExtrativo(t) || (t.length ? t.slice(0, 600) : '');
  const faltantes = documentosFaltantes(tipoAcao, [...(categoriasExistentes || []), categoria.sugerida]);
  return {
    caracteres: t.length,
    texto_vazio: t.length < 20,
    dados,
    categoria,
    resumo,
    resumo_fonte,
    documentos_faltantes: faltantes,
    aviso: 'Resultado automático. Confira cada informação antes de salvar. Datas extraídas NÃO são prazos validados.',
  };
}

module.exports = { extrairTexto, analisar, documentosFaltantes, checklistPorTipo, NOMES_DOC };
