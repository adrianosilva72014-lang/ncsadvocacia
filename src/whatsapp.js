// Integração WhatsApp Business (Cloud API da Meta).
// Depende de credenciais do escritório: Phone Number ID + Token de acesso (configurados na tela WhatsApp).
const crypto = require('crypto');
const { q } = require('./db');
const { encrypt, decrypt } = require('./security');
const ai = require('./ai');

const GRAPH = 'https://graph.facebook.com/v21.0';

const so = s => String(s || '').replace(/\D/g, '');

async function getConfig(esc) {
  const { rows } = await q('SELECT * FROM whatsapp_config WHERE escritorio_id=$1', [esc]);
  return rows[0] || null;
}

async function saveConfig(esc, b) {
  const atual = await getConfig(esc);
  const token_enc = b.token ? encrypt(b.token) : (atual ? atual.token_enc : null);
  const verify = b.verify_token || (atual && atual.verify_token) || crypto.randomBytes(12).toString('hex');
  await q(`INSERT INTO whatsapp_config (escritorio_id, phone_number_id, token_enc, verify_token, ativo, lembrete_audiencia, lembrete_pagamento, lembrete_documentos, atendimento_ia)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
    ON CONFLICT (escritorio_id) DO UPDATE SET phone_number_id=$2, token_enc=$3, verify_token=$4, ativo=$5, lembrete_audiencia=$6, lembrete_pagamento=$7, lembrete_documentos=$8, atendimento_ia=$9`,
  [esc, b.phone_number_id || null, token_enc, verify, !!b.ativo, !!b.lembrete_audiencia, !!b.lembrete_pagamento, !!b.lembrete_documentos, !!b.atendimento_ia]);
}

function publicConfig(c) {
  if (!c) return { configurado: false, ativo: false };
  return {
    configurado: !!(c.phone_number_id && c.token_enc),
    phone_number_id: c.phone_number_id,
    token_definido: !!c.token_enc,
    verify_token: c.verify_token,
    ativo: c.ativo,
    lembrete_audiencia: c.lembrete_audiencia,
    lembrete_pagamento: c.lembrete_pagamento,
    lembrete_documentos: c.lembrete_documentos,
    atendimento_ia: c.atendimento_ia,
  };
}

async function enviarTexto(cfg, telefone, texto) {
  const token = decrypt(cfg.token_enc);
  const to = so(telefone).length <= 11 ? '55' + so(telefone) : so(telefone);
  const r = await fetch(`${GRAPH}/${cfg.phone_number_id}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: texto } }),
  });
  const body = await r.text();
  return { ok: r.ok, status: r.status, body: body.slice(0, 500) };
}

// Localiza cliente pelo telefone (compara os últimos 8 dígitos, ignorando DDI e 9º dígito)
async function clientePorTelefone(esc, telefone) {
  const d = so(telefone);
  const fim = d.slice(-8);
  const { rows } = await q("SELECT id, nome FROM clientes WHERE escritorio_id=$1 AND right(whatsapp_digits, 8)=$2 LIMIT 1", [esc, fim]);
  return rows[0] || null;
}

async function baixarMidia(cfg, mediaId) {
  const token = decrypt(cfg.token_enc);
  const meta = await fetch(`${GRAPH}/${mediaId}`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json());
  if (!meta.url) throw new Error('mídia sem URL');
  const bin = await fetch(meta.url, { headers: { Authorization: `Bearer ${token}` } });
  const buf = Buffer.from(await bin.arrayBuffer());
  return { buf, mime: meta.mime_type || 'application/octet-stream' };
}

function assinaturaValida(req) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return true; // recomendado definir em produção
  const sig = req.get('x-hub-signature-256') || '';
  const esperado = 'sha256=' + crypto.createHmac('sha256', secret).update(req.rawBody || '').digest('hex');
  try { return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(esperado)); } catch { return false; }
}

async function processarWebhook(esc, body) {
  const cfg = await getConfig(esc);
  if (!cfg || !cfg.ativo || !cfg.token_enc) return;
  const entradas = (body.entry || []).flatMap(e => (e.changes || []).map(c => c.value || {}));
  for (const v of entradas) {
    for (const msg of v.messages || []) {
      const cliente = await clientePorTelefone(esc, msg.from);
      const cid = cliente ? cliente.id : null;
      const midia = msg.document || msg.image;
      if (midia) {
        try {
          const { buf, mime } = await baixarMidia(cfg, midia.id);
          const nome = (msg.document && msg.document.filename) || `whatsapp-${msg.id}.${(mime.split('/')[1] || 'bin').split(';')[0]}`;
          await q(`INSERT INTO documentos (escritorio_id, cliente_id, nome, mime, tamanho, conteudo, origem, status, categoria, resumo)
            VALUES ($1,$2,$3,$4,$5,$6,'whatsapp','pendente_revisao','A classificar',$7)`,
          [esc, cid, nome, mime, buf.length, buf, cid ? null : `Recebido de número não cadastrado: ${msg.from}`]);
          if (cfg.atendimento_ia) await enviarTexto(cfg, msg.from, 'Recebemos seu documento. Ele será conferido pela equipe do escritório. Obrigado!');
        } catch (e) { console.error('whatsapp mídia', e.message); }
      } else if (msg.text && cid) {
        await q("INSERT INTO mensagens (escritorio_id, cliente_id, autor, canal, texto) VALUES ($1,$2,'cliente','whatsapp',$3)", [esc, cid, msg.text.body]);
        if (cfg.atendimento_ia) {
          let resposta = 'Recebemos sua mensagem. Um(a) advogado(a) do escritório vai responder em breve.';
          if (ai.disponivel()) {
            try {
              const { rows } = await q(`SELECT numero, status FROM processos WHERE escritorio_id=$1 AND cliente_id=$2`, [esc, cid]);
              const r = await require('./ai').rascunho('resposta curta e cordial de WhatsApp (máx. 3 frases), sem orientação jurídica e informando que um advogado dará retorno',
                `Mensagem do cliente ${cliente.nome}: "${msg.text.body}"`, `Processos do cliente: ${rows.map(p => `${p.numero} (${p.status})`).join('; ') || 'nenhum'}`);
              if (r) resposta = r.replace(/\[[^\]]+\]/g, '').trim().slice(0, 600);
            } catch { /* mantém resposta padrão */ }
          }
          await enviarTexto(cfg, msg.from, resposta);
          await q("INSERT INTO mensagens (escritorio_id, cliente_id, autor, canal, texto, lida) VALUES ($1,$2,'escritorio','whatsapp',$3,true)", [esc, cid, `[Resposta automática] ${resposta}`]);
        }
      }
    }
  }
}

module.exports = { getConfig, saveConfig, publicConfig, enviarTexto, processarWebhook, assinaturaValida, so };
