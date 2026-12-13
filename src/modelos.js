// Modelos iniciais. Entram como "não aprovados": o advogado revisa e aprova antes de usar.
const MODELOS_PADRAO = [
  {
    tipo: 'Procuração',
    nome: 'Procuração ad judicia et extra',
    conteudo: `PROCURAÇÃO

OUTORGANTE: {{cliente.nome}}, inscrito(a) no CPF/CNPJ sob o nº {{cliente.cpf_cnpj}}, residente e domiciliado(a) em {{cliente.endereco}}.

OUTORGADO(A): {{advogado.nome}}, advogado(a) inscrito(a) na {{advogado.oab}}, integrante do escritório {{escritorio.nome}}.

PODERES: pelo presente instrumento, o(a) outorgante nomeia e constitui o(a) outorgado(a) seu(sua) bastante procurador(a), conferindo-lhe os poderes da cláusula ad judicia et extra para o foro em geral, podendo propor ações, contestar, recorrer, transigir, desistir, receber e dar quitação, firmar compromissos e substabelecer, com ou sem reserva de poderes, especialmente para: {{campo.finalidade}}.

{{cidade}}, {{data_hoje}}.


_____________________________________
{{cliente.nome}}`,
  },
  {
    tipo: 'Contrato',
    nome: 'Contrato de prestação de serviços advocatícios',
    conteudo: `CONTRATO DE PRESTAÇÃO DE SERVIÇOS ADVOCATÍCIOS

CONTRATANTE: {{cliente.nome}}, CPF/CNPJ {{cliente.cpf_cnpj}}, endereço: {{cliente.endereco}}, e-mail: {{cliente.email}}, telefone: {{cliente.telefone}}.

CONTRATADO: {{escritorio.nome}}, neste ato representado por {{advogado.nome}} ({{advogado.oab}}).

CLÁUSULA 1ª – OBJETO: prestação de serviços advocatícios referentes a: {{campo.objeto}}. Processo vinculado (se houver): {{processo.numero}}.

CLÁUSULA 2ª – HONORÁRIOS: pelos serviços, o CONTRATANTE pagará o valor total de {{contrato.valor_total}}, na forma: {{contrato.forma_pagamento}}.

CLÁUSULA 3ª – DESPESAS: custas, emolumentos e demais despesas processuais não estão incluídos nos honorários e serão de responsabilidade do CONTRATANTE.

CLÁUSULA 4ª – OBRIGAÇÕES: o CONTRATANTE se compromete a fornecer documentos e informações verdadeiras e a manter seus dados de contato atualizados.

CLÁUSULA 5ª – DADOS PESSOAIS: os dados do CONTRATANTE serão tratados exclusivamente para a execução deste contrato e cumprimento de obrigações legais, conforme a LGPD.

CLÁUSULA 6ª – FORO: fica eleito o foro da comarca de {{cidade}}.

{{cidade}}, {{data_hoje}}.


_____________________________          _____________________________
CONTRATANTE                                    CONTRATADO`,
  },
  {
    tipo: 'Notificação extrajudicial',
    nome: 'Notificação extrajudicial',
    conteudo: `NOTIFICAÇÃO EXTRAJUDICIAL

NOTIFICANTE: {{cliente.nome}}, CPF/CNPJ {{cliente.cpf_cnpj}}, por seu(sua) advogado(a) {{advogado.nome}} ({{advogado.oab}}).

NOTIFICADO(A): {{processo.parte_contraria}} {{campo.dados_do_notificado}}

Prezado(a) Senhor(a),

Pela presente, o(a) NOTIFICANTE vem, respeitosamente, NOTIFICÁ-LO(A) acerca do seguinte:

{{campo.fatos}}

Diante do exposto, solicita-se que, no prazo de {{campo.prazo_em_dias}} dias contados do recebimento desta, {{campo.providencia_solicitada}}, sob pena da adoção das medidas cabíveis.

{{cidade}}, {{data_hoje}}.


_____________________________________
{{advogado.nome}} – {{advogado.oab}}`,
  },
  {
    tipo: 'Relatório de atendimento',
    nome: 'Relatório de atendimento ao cliente',
    conteudo: `RELATÓRIO DE ATENDIMENTO

Cliente: {{cliente.nome}}
Contato: {{cliente.telefone}} / {{cliente.email}}
Processo: {{processo.numero}} – {{processo.tipo_acao}} – Status: {{processo.status}}
Responsável: {{advogado.nome}}
Data: {{data_hoje}}

Assunto tratado:
{{campo.assunto}}

Orientações repassadas:
{{campo.orientacoes}}

Próximos passos:
{{campo.proximos_passos}}

Documentos pendentes:
{{documentos_faltantes}}`,
  },
];

function brl(v) {
  if (v === null || v === undefined || v === '') return '';
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function preencher(conteudo, ctx, campos = {}) {
  return conteudo.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, chave) => {
    if (chave.startsWith('campo.')) {
      const k = chave.slice(6);
      return (campos[k] && String(campos[k]).trim()) || `[PREENCHER: ${k.replace(/_/g, ' ')}]`;
    }
    const val = chave.split('.').reduce((o, k) => (o ? o[k] : undefined), ctx);
    if (val === null || val === undefined || val === '') return `[PREENCHER: ${chave}]`;
    return String(val);
  });
}

function camposLivres(conteudo) {
  const s = new Set();
  conteudo.replace(/\{\{\s*campo\.(\w+)\s*\}\}/g, (_, k) => s.add(k));
  return [...s];
}

module.exports = { MODELOS_PADRAO, preencher, camposLivres, brl };
