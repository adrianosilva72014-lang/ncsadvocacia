const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const { q, migrate, pool } = require('./src/db');
const S = require('./src/security');
const A = require('./src/analysis');
const ai = require('./src/ai');
const W = require('./src/whatsapp');
const { MODELOS_PADRAO, preencher, camposLivres, brl } = require('./src/modelos');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://cdn.jsdelivr.net', "'wasm-unsafe-eval'"],
      workerSrc: ["'self'", 'blob:', 'https://cdn.jsdelivr.net'],
      connectSrc: ["'self'", 'https://cdn.jsdelivr.net', 'https://tessdata.projectnaptha.com'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      frameAncestors: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(cookieParser());
app.use(express.json({ limit: '2mb', verify: (req, res, buf) => { req.rawBody = buf; } }));
app.use(S.sameOrigin);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });
const ah = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const staff = S.requireStaff();
const gestor = S.requireStaff('admin', 'advogado');
const admin = S.requireStaff('admin');
const fin = S.requireStaff('admin', 'advogado', 'financeiro');
const so = W.so;
const nn = v => (v === '' || v === undefined ? null : v);
const bool = v => v === true || v === 'true' || v === 'on' || v === 1 || v === '1';

class HttpErr extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpErr(status, msg); };

// Garante que um registro referenciado pertence ao mesmo escritório (isolamento entre escritórios)
async function own(table, id, esc) {
  if (id === null || id === undefined || id === '') return null;
  const { rows } = await q(`SELECT id FROM ${table} WHERE id=$1 AND escritorio_id=$2`, [Number(id), esc]);
  if (!rows[0]) fail(400, `Registro relacionado inválido (${table}).`);
  return Number(id);
}

// ------------------------------------------------------------------ AUTENTICAÇÃO
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { erro: 'Muitas tentativas. Aguarde alguns minutos.' } });

app.post('/api/auth/login', loginLimiter, ah(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const senha = String(req.body.senha || '');
  if (!email) fail(400, 'Informe o e-mail.');

  const u = (await q('SELECT * FROM usuarios WHERE lower(email)=$1', [email])).rows[0];
  if (u && u.ativo && u.senha_pendente) return res.status(409).json({ primeiro_acesso: true, nome: u.nome.split(' ')[0] });
  if (!senha) fail(400, 'Informe a senha.');
  if (u) {
    if (u.bloqueado_ate && new Date(u.bloqueado_ate) > new Date()) fail(423, 'Conta bloqueada temporariamente por tentativas inválidas. Tente em 15 minutos.');
    if (!u.ativo || !u.senha_hash || !(await bcrypt.compare(senha, u.senha_hash))) {
      const t = (u.tentativas || 0) + 1;
      await q('UPDATE usuarios SET tentativas=$2, bloqueado_ate=$3 WHERE id=$1', [u.id, t >= 5 ? 0 : t, t >= 5 ? new Date(Date.now() + 15 * 60000) : null]);
      req.esc = u.escritorio_id; await S.audit(req, 'login_falhou', 'usuario', u.id);
      fail(401, 'E-mail ou senha inválidos.');
    }
    await q('UPDATE usuarios SET tentativas=0, bloqueado_ate=NULL WHERE id=$1', [u.id]);
    const sess = { tipo: 'equipe', id: u.id, nome: u.nome, email: u.email, perfil: u.perfil, escritorio_id: u.escritorio_id };
    res.cookie(S.COOKIE, S.signSession(sess), S.cookieOpts);
    req.user = sess; req.esc = u.escritorio_id; await S.audit(req, 'login', 'usuario', u.id);
    return res.json({ ok: true, sessao: sess });
  }
  const c = (await q('SELECT * FROM clientes WHERE lower(portal_email)=$1 AND portal_ativo=true', [email])).rows[0];
  if (c && c.portal_senha_hash && await bcrypt.compare(senha, c.portal_senha_hash)) {
    const sess = { tipo: 'cliente', id: c.id, nome: c.nome, email: c.portal_email, escritorio_id: c.escritorio_id };
    res.cookie(S.COOKIE, S.signSession(sess), S.cookieOpts);
    req.cliente = sess; req.esc = c.escritorio_id; await S.audit(req, 'login_portal', 'cliente', c.id);
    return res.json({ ok: true, sessao: sess });
  }
  await new Promise(r => setTimeout(r, 400));
  fail(401, 'E-mail ou senha inválidos.');
}));

// Primeiro acesso: o usuário define a própria senha (só para contas marcadas como "senha pendente")
app.post('/api/auth/primeiro-acesso', loginLimiter, ah(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const { nova, confirma } = req.body;
  if (!S.senhaForte(nova)) fail(400, 'A senha precisa ter 8+ caracteres, com letras e números.');
  if (nova !== confirma) fail(400, 'As senhas não conferem.');
  const u = (await q('SELECT * FROM usuarios WHERE lower(email)=$1 AND ativo AND senha_pendente', [email])).rows[0];
  if (!u) fail(400, 'Este e-mail não tem primeiro acesso pendente.');
  await q('UPDATE usuarios SET senha_hash=$2, senha_pendente=false, tentativas=0, bloqueado_ate=NULL WHERE id=$1', [u.id, await bcrypt.hash(nova, 11)]);
  const sess = { tipo: 'equipe', id: u.id, nome: u.nome, email: u.email, perfil: u.perfil, escritorio_id: u.escritorio_id };
  res.cookie(S.COOKIE, S.signSession(sess), S.cookieOpts);
  req.user = sess; req.esc = u.escritorio_id; await S.audit(req, 'primeiro_acesso', 'usuario', u.id);
  res.json({ ok: true, sessao: sess });
}));

app.post('/api/auth/logout', (req, res) => { res.clearCookie(S.COOKIE, { ...S.cookieOpts, maxAge: undefined }); res.json({ ok: true }); });

app.get('/api/auth/me', ah(async (req, res) => {
  const s = S.readSession(req);
  if (!s) return res.status(401).json({ erro: 'Não autenticado' });
  const esc = (await q('SELECT nome, cidade FROM escritorios WHERE id=$1', [s.escritorio_id])).rows[0] || {};
  res.json({ sessao: s, escritorio: esc, ia_disponivel: ai.disponivel() });
}));

app.post('/api/auth/senha', ah(async (req, res) => {
  const s = S.readSession(req);
  if (!s) fail(401, 'Não autenticado');
  const { atual, nova } = req.body;
  if (!S.senhaForte(nova)) fail(400, 'A nova senha precisa ter 8+ caracteres, com letras e números.');
  const tbl = s.tipo === 'equipe' ? ['usuarios', 'senha_hash'] : ['clientes', 'portal_senha_hash'];
  const row = (await q(`SELECT ${tbl[1]} AS h FROM ${tbl[0]} WHERE id=$1`, [s.id])).rows[0];
  if (!row || !(await bcrypt.compare(String(atual || ''), row.h))) fail(400, 'Senha atual incorreta.');
  await q(`UPDATE ${tbl[0]} SET ${tbl[1]}=$2 WHERE id=$1`, [s.id, await bcrypt.hash(nova, 11)]);
  req.esc = s.escritorio_id; req[s.tipo === 'equipe' ? 'user' : 'cliente'] = s;
  await S.audit(req, 'senha_alterada', s.tipo, s.id);
  res.json({ ok: true });
}));

// ------------------------------------------------------------------ ESCRITÓRIO / USUÁRIOS
app.get('/api/escritorio', staff, ah(async (req, res) => {
  res.json((await q('SELECT id, nome, cidade FROM escritorios WHERE id=$1', [req.esc])).rows[0]);
}));
app.put('/api/escritorio', admin, ah(async (req, res) => {
  await q('UPDATE escritorios SET nome=$2, cidade=$3 WHERE id=$1', [req.esc, req.body.nome || 'Escritório', nn(req.body.cidade)]);
  await S.audit(req, 'atualizou', 'escritorio', req.esc);
  res.json({ ok: true });
}));

app.get('/api/usuarios', staff, ah(async (req, res) => {
  res.json((await q('SELECT id, nome, email, oab, perfil, ativo, senha_pendente, criado_em FROM usuarios WHERE escritorio_id=$1 ORDER BY nome', [req.esc])).rows);
}));
app.post('/api/usuarios', admin, ah(async (req, res) => {
  const { nome, email, oab, perfil, senha } = req.body;
  if (!nome || !email) fail(400, 'Nome e e-mail são obrigatórios.');
  if (senha && !S.senhaForte(senha)) fail(400, 'Senha precisa ter 8+ caracteres, com letras e números.');
  const em = String(email).trim().toLowerCase();
  if ((await q('SELECT 1 FROM usuarios WHERE lower(email)=$1 UNION SELECT 1 FROM clientes WHERE lower(portal_email)=$1', [em])).rows[0]) fail(409, 'E-mail já cadastrado.');
  const { rows } = await q('INSERT INTO usuarios (escritorio_id, nome, email, oab, perfil, senha_hash, senha_pendente) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',
    [req.esc, nome, em, nn(oab), perfil || 'advogado', senha ? await bcrypt.hash(senha, 11) : null, !senha]);
  await S.audit(req, 'criou', 'usuario', rows[0].id);
  res.json({ id: rows[0].id });
}));
app.put('/api/usuarios/:id', admin, ah(async (req, res) => {
  const id = await own('usuarios', req.params.id, req.esc);
  const { nome, oab, perfil, ativo, senha, redefinir } = req.body;
  if (id === req.user.id && (perfil !== 'admin' || !bool(ativo))) fail(400, 'Você não pode remover seu próprio acesso de administrador.');
  await q('UPDATE usuarios SET nome=$2, oab=$3, perfil=$4, ativo=$5 WHERE id=$1', [id, nome, nn(oab), perfil, bool(ativo)]);
  if (senha) {
    if (!S.senhaForte(senha)) fail(400, 'Senha precisa ter 8+ caracteres, com letras e números.');
    await q('UPDATE usuarios SET senha_hash=$2, senha_pendente=false, tentativas=0, bloqueado_ate=NULL WHERE id=$1', [id, await bcrypt.hash(senha, 11)]);
  } else if (bool(redefinir) && id !== req.user.id) {
    await q('UPDATE usuarios SET senha_hash=NULL, senha_pendente=true, tentativas=0, bloqueado_ate=NULL WHERE id=$1', [id]);
  }
  await S.audit(req, 'atualizou', 'usuario', id);
  res.json({ ok: true });
}));

// ------------------------------------------------------------------ CLIENTES
function clienteOut(c) {
  if (!c) return c;
  const { cpf_cnpj_enc, portal_senha_hash, whatsapp_digits, ...rest } = c;
  return { ...rest, cpf_cnpj: S.decrypt(cpf_cnpj_enc) || '' };
}

app.get('/api/clientes', staff, ah(async (req, res) => {
  const busca = `%${(req.query.q || '').toLowerCase()}%`;
  const { rows } = await q(`SELECT c.*, (SELECT count(*) FROM processos p WHERE p.cliente_id=c.id) AS qtd_processos
    FROM clientes c WHERE c.escritorio_id=$1 AND (lower(c.nome) LIKE $2 OR c.cpf_cnpj_final LIKE $2 OR c.whatsapp_digits LIKE $2 OR lower(coalesce(c.email,'')) LIKE $2)
    ORDER BY c.nome LIMIT 500`, [req.esc, busca]);
  res.json(rows.map(clienteOut));
}));

function clienteVals(b) {
  const doc = so(b.cpf_cnpj);
  if (doc && ![11, 14].includes(doc.length)) fail(400, 'CPF deve ter 11 dígitos ou CNPJ 14 dígitos.');
  if (!b.nome || !String(b.nome).trim()) fail(400, 'Nome é obrigatório.');
  return [String(b.nome).trim(), S.encrypt(b.cpf_cnpj ? String(b.cpf_cnpj).trim() : null), doc ? doc.slice(-4) : null,
    nn(b.telefone), nn(b.whatsapp), so(b.whatsapp || b.telefone) || null, nn(b.email), nn(b.endereco), nn(b.observacoes), bool(b.consentimento_lgpd)];
}

app.post('/api/clientes', staff, ah(async (req, res) => {
  const v = clienteVals(req.body);
  const { rows } = await q(`INSERT INTO clientes (escritorio_id, nome, cpf_cnpj_enc, cpf_cnpj_final, telefone, whatsapp, whatsapp_digits, email, endereco, observacoes, consentimento_lgpd)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [req.esc, ...v]);
  await S.audit(req, 'criou', 'cliente', rows[0].id);
  res.json({ id: rows[0].id });
}));
app.put('/api/clientes/:id', staff, ah(async (req, res) => {
  const id = await own('clientes', req.params.id, req.esc);
  const v = clienteVals(req.body);
  await q(`UPDATE clientes SET nome=$2, cpf_cnpj_enc=$3, cpf_cnpj_final=$4, telefone=$5, whatsapp=$6, whatsapp_digits=$7, email=$8, endereco=$9, observacoes=$10, consentimento_lgpd=$11 WHERE id=$1`, [id, ...v]);
  await S.audit(req, 'atualizou', 'cliente', id);
  res.json({ ok: true });
}));
app.delete('/api/clientes/:id', gestor, ah(async (req, res) => {
  const id = await own('clientes', req.params.id, req.esc);
  await q('DELETE FROM clientes WHERE id=$1', [id]);
  await S.audit(req, 'excluiu', 'cliente', id);
  res.json({ ok: true });
}));

app.post('/api/clientes/:id/portal', gestor, ah(async (req, res) => {
  const id = await own('clientes', req.params.id, req.esc);
  const email = String(req.body.email || '').trim().toLowerCase();
  const ativo = bool(req.body.ativo);
  if (ativo && !email) fail(400, 'Informe o e-mail de acesso.');
  if (email && (await q('SELECT 1 FROM usuarios WHERE lower(email)=$1 UNION SELECT 1 FROM clientes WHERE lower(portal_email)=$1 AND id<>$2', [email, id])).rows[0]) fail(409, 'E-mail já em uso.');
  await q('UPDATE clientes SET portal_email=$2, portal_ativo=$3 WHERE id=$1', [id, email || null, ativo]);
  if (req.body.senha) {
    if (!S.senhaForte(req.body.senha)) fail(400, 'Senha precisa ter 8+ caracteres, com letras e números.');
    await q('UPDATE clientes SET portal_senha_hash=$2 WHERE id=$1', [id, await bcrypt.hash(req.body.senha, 11)]);
  } else if (ativo) {
    const r = (await q('SELECT portal_senha_hash FROM clientes WHERE id=$1', [id])).rows[0];
    if (!r.portal_senha_hash) fail(400, 'Defina uma senha inicial para o portal.');
  }
  await S.audit(req, 'portal_acesso', 'cliente', id);
  res.json({ ok: true });
}));

const DOC_COLS = 'd.id, d.cliente_id, d.processo_id, d.nome, d.mime, d.tamanho, d.categoria, d.resumo, d.origem, d.status, d.compartilhado_cliente, d.criado_em';

app.get('/api/clientes/:id/ficha', staff, ah(async (req, res) => {
  const id = await own('clientes', req.params.id, req.esc);
  const [c, procs, docs, contratos, parcelas, atend, msgs, sols, evs] = await Promise.all([
    q('SELECT * FROM clientes WHERE id=$1', [id]),
    q('SELECT p.*, u.nome AS advogado FROM processos p LEFT JOIN usuarios u ON u.id=p.advogado_id WHERE p.cliente_id=$1 ORDER BY p.criado_em DESC', [id]),
    q(`SELECT ${DOC_COLS}, p.numero AS processo FROM documentos d LEFT JOIN processos p ON p.id=d.processo_id WHERE d.cliente_id=$1 ORDER BY d.criado_em DESC`, [id]),
    q('SELECT * FROM contratos WHERE cliente_id=$1 ORDER BY criado_em DESC', [id]),
    q('SELECT pa.* FROM parcelas pa JOIN contratos ct ON ct.id=pa.contrato_id WHERE ct.cliente_id=$1 ORDER BY pa.vencimento', [id]),
    q('SELECT a.*, u.nome AS usuario FROM atendimentos a LEFT JOIN usuarios u ON u.id=a.usuario_id WHERE a.cliente_id=$1 ORDER BY a.data DESC', [id]),
    q('SELECT * FROM mensagens WHERE cliente_id=$1 ORDER BY criado_em', [id]),
    q('SELECT * FROM solicitacoes WHERE cliente_id=$1 ORDER BY criado_em DESC', [id]),
    q('SELECT * FROM eventos WHERE cliente_id=$1 ORDER BY inicio DESC LIMIT 50', [id]),
  ]);
  const cats = docs.rows.map(d => d.categoria);
  const tipo = procs.rows[0] && procs.rows[0].tipo_acao;
  res.json({
    cliente: clienteOut(c.rows[0]), processos: procs.rows, documentos: docs.rows,
    contratos: contratos.rows.map(ct => ({ ...ct, parcelas: parcelas.rows.filter(p => p.contrato_id === ct.id) })),
    atendimentos: atend.rows, mensagens: msgs.rows, solicitacoes: sols.rows, eventos: evs.rows,
    documentos_faltantes: A.documentosFaltantes(tipo, cats),
  });
  await q("UPDATE mensagens SET lida=true WHERE cliente_id=$1 AND autor='cliente'", [id]);
}));

// LGPD: exportação e anonimização dos dados do titular
app.get('/api/clientes/:id/exportar', gestor, ah(async (req, res) => {
  const id = await own('clientes', req.params.id, req.esc);
  const c = clienteOut((await q('SELECT * FROM clientes WHERE id=$1', [id])).rows[0]);
  const dados = { cliente: c };
  for (const t of ['processos', 'atendimentos', 'mensagens', 'solicitacoes', 'contratos']) dados[t] = (await q(`SELECT * FROM ${t} WHERE cliente_id=$1`, [id])).rows;
  dados.documentos = (await q('SELECT id, nome, categoria, criado_em FROM documentos WHERE cliente_id=$1', [id])).rows;
  await S.audit(req, 'lgpd_exportou', 'cliente', id);
  res.setHeader('Content-Disposition', `attachment; filename="dados-cliente-${id}.json"`);
  res.json(dados);
}));
app.post('/api/clientes/:id/anonimizar', admin, ah(async (req, res) => {
  const id = await own('clientes', req.params.id, req.esc);
  await q(`UPDATE clientes SET nome=$2, cpf_cnpj_enc=NULL, cpf_cnpj_final=NULL, telefone=NULL, whatsapp=NULL, whatsapp_digits=NULL, email=NULL, endereco=NULL, observacoes=NULL, portal_email=NULL, portal_senha_hash=NULL, portal_ativo=false WHERE id=$1`, [id, `Titular anonimizado #${id}`]);
  await q('DELETE FROM mensagens WHERE cliente_id=$1', [id]);
  await S.audit(req, 'lgpd_anonimizou', 'cliente', id);
  res.json({ ok: true });
}));

app.post('/api/clientes/:id/atendimentos', staff, ah(async (req, res) => {
  const id = await own('clientes', req.params.id, req.esc);
  if (!req.body.descricao) fail(400, 'Descreva o atendimento.');
  await q('INSERT INTO atendimentos (escritorio_id, cliente_id, data, canal, descricao, usuario_id) VALUES ($1,$2,coalesce($3::timestamptz, now()),$4,$5,$6)',
    [req.esc, id, nn(req.body.data), nn(req.body.canal), req.body.descricao, req.user.id]);
  res.json({ ok: true });
}));

app.post('/api/clientes/:id/solicitacoes', staff, ah(async (req, res) => {
  const id = await own('clientes', req.params.id, req.esc);
  if (!req.body.descricao) fail(400, 'Descreva a solicitação.');
  await q('INSERT INTO solicitacoes (escritorio_id, cliente_id, descricao) VALUES ($1,$2,$3)', [req.esc, id, req.body.descricao]);
  res.json({ ok: true });
}));
app.put('/api/solicitacoes/:id', staff, ah(async (req, res) => {
  const id = await own('solicitacoes', req.params.id, req.esc);
  await q('UPDATE solicitacoes SET status=$2 WHERE id=$1', [id, req.body.status || 'Pendente']);
  res.json({ ok: true });
}));

// ------------------------------------------------------------------ PROCESSOS
app.get('/api/processos', staff, ah(async (req, res) => {
  const busca = `%${(req.query.q || '').toLowerCase()}%`;
  const params = [req.esc, busca];
  let filtro = '';
  if (req.query.status) { params.push(req.query.status); filtro = ` AND p.status=$${params.length}`; }
  const { rows } = await q(`SELECT p.*, c.nome AS cliente, u.nome AS advogado,
      (SELECT max(m.data) FROM movimentacoes m WHERE m.processo_id=p.id) AS ultima_mov
    FROM processos p LEFT JOIN clientes c ON c.id=p.cliente_id LEFT JOIN usuarios u ON u.id=p.advogado_id
    WHERE p.escritorio_id=$1 AND (lower(p.numero) LIKE $2 OR lower(coalesce(c.nome,'')) LIKE $2 OR lower(coalesce(p.parte_contraria,'')) LIKE $2 OR lower(coalesce(p.tipo_acao,'')) LIKE $2)${filtro}
    ORDER BY p.criado_em DESC LIMIT 500`, params);
  res.json(rows);
}));

async function processoVals(b, esc) {
  if (!b.numero || !String(b.numero).trim()) fail(400, 'Número do processo é obrigatório.');
  return [String(b.numero).trim(), await own('clientes', nn(b.cliente_id), esc), nn(b.tribunal), nn(b.vara), nn(b.comarca), nn(b.parte_contraria),
    await own('usuarios', nn(b.advogado_id), esc), nn(b.tipo_acao), b.status || 'Ativo', nn(b.data_abertura), nn(b.valor_causa), nn(b.observacoes)];
}
app.post('/api/processos', staff, ah(async (req, res) => {
  const v = await processoVals(req.body, req.esc);
  const { rows } = await q(`INSERT INTO processos (escritorio_id, numero, cliente_id, tribunal, vara, comarca, parte_contraria, advogado_id, tipo_acao, status, data_abertura, valor_causa, observacoes)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`, [req.esc, ...v]);
  await S.audit(req, 'criou', 'processo', rows[0].id);
  res.json({ id: rows[0].id });
}));
app.put('/api/processos/:id', staff, ah(async (req, res) => {
  const id = await own('processos', req.params.id, req.esc);
  const v = await processoVals(req.body, req.esc);
  await q(`UPDATE processos SET numero=$2, cliente_id=$3, tribunal=$4, vara=$5, comarca=$6, parte_contraria=$7, advogado_id=$8, tipo_acao=$9, status=$10, data_abertura=$11, valor_causa=$12, observacoes=$13 WHERE id=$1`, [id, ...v]);
  await S.audit(req, 'atualizou', 'processo', id);
  res.json({ ok: true });
}));
app.delete('/api/processos/:id', gestor, ah(async (req, res) => {
  const id = await own('processos', req.params.id, req.esc);
  await q('DELETE FROM processos WHERE id=$1', [id]);
  await S.audit(req, 'excluiu', 'processo', id);
  res.json({ ok: true });
}));
app.get('/api/processos/:id', staff, ah(async (req, res) => {
  const id = await own('processos', req.params.id, req.esc);
  const [p, movs, docs, evs, tars, cts] = await Promise.all([
    q('SELECT p.*, c.nome AS cliente, u.nome AS advogado FROM processos p LEFT JOIN clientes c ON c.id=p.cliente_id LEFT JOIN usuarios u ON u.id=p.advogado_id WHERE p.id=$1', [id]),
    q('SELECT m.*, u.nome AS usuario FROM movimentacoes m LEFT JOIN usuarios u ON u.id=m.usuario_id WHERE m.processo_id=$1 ORDER BY m.data DESC, m.id DESC', [id]),
    q(`SELECT ${DOC_COLS} FROM documentos d WHERE d.processo_id=$1 ORDER BY d.criado_em DESC`, [id]),
    q('SELECT * FROM eventos WHERE processo_id=$1 ORDER BY inicio', [id]),
    q('SELECT t.*, u.nome AS responsavel FROM tarefas t LEFT JOIN usuarios u ON u.id=t.responsavel_id WHERE t.processo_id=$1 ORDER BY t.vencimento NULLS LAST', [id]),
    q('SELECT * FROM contratos WHERE processo_id=$1', [id]),
  ]);
  res.json({ processo: p.rows[0], movimentacoes: movs.rows, documentos: docs.rows, eventos: evs.rows, tarefas: tars.rows, contratos: cts.rows,
    documentos_faltantes: A.documentosFaltantes(p.rows[0].tipo_acao, docs.rows.map(d => d.categoria)) });
}));
app.post('/api/processos/:id/movimentacoes', staff, ah(async (req, res) => {
  const id = await own('processos', req.params.id, req.esc);
  if (!req.body.descricao) fail(400, 'Descreva a movimentação.');
  await q('INSERT INTO movimentacoes (escritorio_id, processo_id, data, descricao, visivel_cliente, usuario_id) VALUES ($1,$2,coalesce($3::date, CURRENT_DATE),$4,$5,$6)',
    [req.esc, id, nn(req.body.data), req.body.descricao, bool(req.body.visivel_cliente), req.user.id]);
  await S.audit(req, 'movimentacao', 'processo', id);
  res.json({ ok: true });
}));
app.put('/api/movimentacoes/:id', staff, ah(async (req, res) => {
  const id = await own('movimentacoes', req.params.id, req.esc);
  await q('UPDATE movimentacoes SET visivel_cliente=$2 WHERE id=$1', [id, bool(req.body.visivel_cliente)]);
  res.json({ ok: true });
}));
app.delete('/api/movimentacoes/:id', gestor, ah(async (req, res) => {
  const id = await own('movimentacoes', req.params.id, req.esc);
  await q('DELETE FROM movimentacoes WHERE id=$1', [id]);
  res.json({ ok: true });
}));

// ------------------------------------------------------------------ DOCUMENTOS + IA
app.get('/api/documentos', staff, ah(async (req, res) => {
  const params = [req.esc];
  let f = '';
  if (req.query.status) { params.push(req.query.status); f += ` AND d.status=$${params.length}`; }
  if (req.query.cliente_id) { params.push(Number(req.query.cliente_id)); f += ` AND d.cliente_id=$${params.length}`; }
  const { rows } = await q(`SELECT ${DOC_COLS}, c.nome AS cliente, p.numero AS processo FROM documentos d
    LEFT JOIN clientes c ON c.id=d.cliente_id LEFT JOIN processos p ON p.id=d.processo_id
    WHERE d.escritorio_id=$1${f} ORDER BY d.criado_em DESC LIMIT 500`, params);
  res.json(rows);
}));

app.post('/api/documentos', staff, upload.single('arquivo'), ah(async (req, res) => {
  if (!req.file) fail(400, 'Selecione um arquivo.');
  const b = req.body;
  const cliente_id = await own('clientes', nn(b.cliente_id), req.esc);
  const processo_id = await own('processos', nn(b.processo_id), req.esc);
  const texto = b.texto_ocr || await A.extrairTexto(req.file.buffer, req.file.mimetype, req.file.originalname);
  const { rows } = await q(`INSERT INTO documentos (escritorio_id, cliente_id, processo_id, nome, mime, tamanho, categoria, conteudo, texto_extraido, resumo, origem, status, compartilhado_cliente)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'escritorio','conferido',$11) RETURNING id`,
  [req.esc, cliente_id, processo_id, b.nome || req.file.originalname, req.file.mimetype, req.file.size, b.categoria || 'Outros', req.file.buffer, texto || null, nn(b.resumo), bool(b.compartilhado_cliente)]);
  await S.audit(req, 'enviou', 'documento', rows[0].id);
  res.json({ id: rows[0].id });
}));

async function contextoAnalise(esc, processo_id, cliente_id) {
  let tipo = null; let cats = [];
  if (processo_id) {
    tipo = (await q('SELECT tipo_acao FROM processos WHERE id=$1 AND escritorio_id=$2', [processo_id, esc])).rows[0]?.tipo_acao;
    cats = (await q('SELECT categoria FROM documentos WHERE processo_id=$1', [processo_id])).rows.map(r => r.categoria);
  } else if (cliente_id) {
    cats = (await q('SELECT categoria FROM documentos WHERE cliente_id=$1 AND escritorio_id=$2', [cliente_id, esc])).rows.map(r => r.categoria);
  }
  return { tipo, cats };
}

async function sugerirVinculos(esc, dados) {
  const sug = { processo: null, cliente: null };
  for (const n of dados.numeros_processo) {
    const r = (await q('SELECT p.id, p.numero, p.cliente_id, c.nome AS cliente FROM processos p LEFT JOIN clientes c ON c.id=p.cliente_id WHERE p.escritorio_id=$1 AND p.numero=$2', [esc, n])).rows[0];
    if (r) { sug.processo = { id: r.id, numero: r.numero }; if (r.cliente_id) sug.cliente = { id: r.cliente_id, nome: r.cliente }; break; }
  }
  if (!sug.cliente) {
    const finais = [...dados.cpfs, ...dados.cnpjs].map(d => so(d).slice(-4));
    if (finais.length) {
      const cands = (await q('SELECT id, nome, cpf_cnpj_enc FROM clientes WHERE escritorio_id=$1 AND cpf_cnpj_final = ANY($2)', [esc, finais])).rows;
      const docs = new Set([...dados.cpfs, ...dados.cnpjs].map(so));
      const hit = cands.find(c => docs.has(so(S.decrypt(c.cpf_cnpj_enc))));
      if (hit) sug.cliente = { id: hit.id, nome: hit.nome };
    }
  }
  return sug;
}

// "Analisar com IA": analisa SEM salvar. O advogado confere e confirma depois.
app.post('/api/ia/analisar', staff, upload.single('arquivo'), ah(async (req, res) => {
  let texto = req.body.texto_ocr || '';
  let nome = req.body.nome;
  if (req.file) { nome = nome || req.file.originalname; if (!texto) texto = await A.extrairTexto(req.file.buffer, req.file.mimetype, nome); }
  else if (req.body.documento_id) {
    const id = await own('documentos', req.body.documento_id, req.esc);
    const d = (await q('SELECT nome, mime, conteudo, texto_extraido FROM documentos WHERE id=$1', [id])).rows[0];
    nome = d.nome;
    if (!texto) texto = d.texto_extraido || await A.extrairTexto(d.conteudo, d.mime, d.nome);
    if (texto && !d.texto_extraido) await q('UPDATE documentos SET texto_extraido=$2 WHERE id=$1', [id, texto]);
  }
  const processo_id = await own('processos', nn(req.body.processo_id), req.esc);
  const cliente_id = await own('clientes', nn(req.body.cliente_id), req.esc);
  const ctx = await contextoAnalise(req.esc, processo_id, cliente_id);
  const r = await A.analisar({ texto, nome, tipoAcao: ctx.tipo, categoriasExistentes: ctx.cats });
  r.vinculos_sugeridos = await sugerirVinculos(req.esc, r.dados);
  await S.audit(req, 'analise_ia', 'documento', req.body.documento_id || nome);
  res.json(r);
}));

app.put('/api/documentos/:id', staff, ah(async (req, res) => {
  const id = await own('documentos', req.params.id, req.esc);
  const b = req.body;
  await q('UPDATE documentos SET nome=$2, categoria=$3, cliente_id=$4, processo_id=$5, status=$6, compartilhado_cliente=$7, resumo=$8 WHERE id=$1',
    [id, b.nome, b.categoria || 'Outros', await own('clientes', nn(b.cliente_id), req.esc), await own('processos', nn(b.processo_id), req.esc), b.status || 'conferido', bool(b.compartilhado_cliente), nn(b.resumo)]);
  await S.audit(req, 'atualizou', 'documento', id);
  res.json({ ok: true });
}));
app.delete('/api/documentos/:id', gestor, ah(async (req, res) => {
  const id = await own('documentos', req.params.id, req.esc);
  await q('DELETE FROM documentos WHERE id=$1', [id]);
  await S.audit(req, 'excluiu', 'documento', id);
  res.json({ ok: true });
}));
function enviarArquivo(res, d, inline) {
  res.setHeader('Content-Type', d.mime || 'application/octet-stream');
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(d.nome)}`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(d.conteudo);
}
app.get('/api/documentos/:id/arquivo', staff, ah(async (req, res) => {
  const id = await own('documentos', req.params.id, req.esc);
  const d = (await q('SELECT nome, mime, conteudo FROM documentos WHERE id=$1', [id])).rows[0];
  await S.audit(req, 'baixou', 'documento', id);
  enviarArquivo(res, d, req.query.ver === '1' && /^(image\/|application\/pdf)/.test(d.mime || ''));
}));

// ------------------------------------------------------------------ HONORÁRIOS
app.get('/api/contratos', fin, ah(async (req, res) => {
  const { rows } = await q(`SELECT ct.*, c.nome AS cliente, p.numero AS processo,
      coalesce((SELECT sum(valor_pago) FROM parcelas WHERE contrato_id=ct.id AND pago_em IS NOT NULL),0) AS recebido,
      (SELECT count(*) FROM parcelas WHERE contrato_id=ct.id AND pago_em IS NULL AND vencimento < CURRENT_DATE) AS atrasadas
    FROM contratos ct JOIN clientes c ON c.id=ct.cliente_id LEFT JOIN processos p ON p.id=ct.processo_id
    WHERE ct.escritorio_id=$1 ORDER BY ct.criado_em DESC`, [req.esc]);
  res.json(rows);
}));

function addMeses(dataISO, n) {
  const [y, m, d] = dataISO.split('-').map(Number);
  const alvo = new Date(Date.UTC(y, m - 1 + n, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}

app.post('/api/contratos', fin, ah(async (req, res) => {
  const b = req.body;
  const cliente_id = await own('clientes', b.cliente_id, req.esc);
  if (!cliente_id) fail(400, 'Selecione o cliente.');
  const processo_id = await own('processos', nn(b.processo_id), req.esc);
  const total = Math.round(Number(b.valor_total) * 100);
  if (!(total > 0)) fail(400, 'Informe o valor total.');
  const n = b.forma === 'avista' ? 1 : Math.max(1, Math.min(120, parseInt(b.num_parcelas, 10) || 1));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.primeiro_vencimento || '')) fail(400, 'Informe o primeiro vencimento.');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`INSERT INTO contratos (escritorio_id, cliente_id, processo_id, descricao, valor_total, forma, num_parcelas, primeiro_vencimento)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, [req.esc, cliente_id, processo_id, b.descricao || 'Honorários advocatícios', total / 100, b.forma === 'avista' ? 'avista' : 'parcelado', n, b.primeiro_vencimento]);
    const base = Math.floor(total / n);
    for (let i = 0; i < n; i++) {
      const valor = (i === n - 1 ? total - base * (n - 1) : base) / 100;
      await client.query('INSERT INTO parcelas (escritorio_id, contrato_id, numero, valor, vencimento) VALUES ($1,$2,$3,$4,$5)', [req.esc, rows[0].id, i + 1, valor, addMeses(b.primeiro_vencimento, i)]);
    }
    await client.query('COMMIT');
    await S.audit(req, 'criou', 'contrato', rows[0].id);
    res.json({ id: rows[0].id });
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));
app.delete('/api/contratos/:id', S.requireStaff('admin', 'financeiro'), ah(async (req, res) => {
  const id = await own('contratos', req.params.id, req.esc);
  await q('DELETE FROM contratos WHERE id=$1', [id]);
  await S.audit(req, 'excluiu', 'contrato', id);
  res.json({ ok: true });
}));

app.get('/api/parcelas', fin, ah(async (req, res) => {
  const f = { pendentes: 'pa.pago_em IS NULL', vencidas: 'pa.pago_em IS NULL AND pa.vencimento < CURRENT_DATE', pagas: 'pa.pago_em IS NOT NULL', proximas: "pa.pago_em IS NULL AND pa.vencimento BETWEEN CURRENT_DATE AND CURRENT_DATE + 7" }[req.query.filtro] || 'true';
  const { rows } = await q(`SELECT pa.*, ct.descricao AS contrato, ct.num_parcelas, c.nome AS cliente, c.id AS cliente_id, c.whatsapp
    FROM parcelas pa JOIN contratos ct ON ct.id=pa.contrato_id JOIN clientes c ON c.id=ct.cliente_id
    WHERE pa.escritorio_id=$1 AND ${f} ORDER BY ${req.query.filtro === 'pagas' ? 'pa.pago_em DESC' : 'pa.vencimento'} LIMIT 1000`, [req.esc]);
  res.json(rows);
}));
app.post('/api/parcelas/:id/pagar', fin, ah(async (req, res) => {
  const id = await own('parcelas', req.params.id, req.esc);
  const p = (await q('SELECT * FROM parcelas WHERE id=$1', [id])).rows[0];
  if (p.pago_em) fail(400, 'Parcela já está paga.');
  const ano = new Date().getFullYear();
  const seq = (await q("SELECT count(*)::int AS n FROM parcelas WHERE escritorio_id=$1 AND recibo_numero LIKE $2", [req.esc, `${ano}-%`])).rows[0].n + 1;
  await q('UPDATE parcelas SET pago_em=coalesce($2::date, CURRENT_DATE), valor_pago=$3, forma_pagamento=$4, recibo_numero=$5 WHERE id=$1',
    [id, nn(req.body.data), Number(req.body.valor) || p.valor, req.body.forma || 'Pix', `${ano}-${String(seq).padStart(4, '0')}`]);
  await S.audit(req, 'pagamento', 'parcela', id);
  res.json({ ok: true });
}));
app.post('/api/parcelas/:id/estornar', S.requireStaff('admin', 'financeiro'), ah(async (req, res) => {
  const id = await own('parcelas', req.params.id, req.esc);
  await q('UPDATE parcelas SET pago_em=NULL, valor_pago=NULL, forma_pagamento=NULL, recibo_numero=NULL WHERE id=$1', [id]);
  await S.audit(req, 'estorno', 'parcela', id);
  res.json({ ok: true });
}));

const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const dataBR = d => d ? new Date(d).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '';

function reciboHTML(p, escr) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Recibo ${esc(p.recibo_numero)}</title>
<style>body{font-family:Inter,system-ui,sans-serif;max-width:720px;margin:40px auto;color:#1a1a1a;padding:0 24px}
.box{border:1px solid #e6e6e6;border-radius:14px;padding:36px}.top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #F26B1D;padding-bottom:16px}
h1{font-size:22px;margin:0}.v{font-size:28px;font-weight:700;color:#F26B1D}p{line-height:1.7}.ass{margin-top:70px;text-align:center;border-top:1px solid #999;padding-top:6px;width:60%;margin-left:auto;margin-right:auto}
@media print{button{display:none}}</style></head><body><div class="box"><div class="top"><div><h1>RECIBO Nº ${esc(p.recibo_numero)}</h1><small>${esc(escr.nome)}</small></div><div class="v">${brl(p.valor_pago)}</div></div>
<p>Recebemos de <b>${esc(p.cliente)}</b>${p.cpf ? `, CPF/CNPJ ${esc(p.cpf)},` : ''} a importância de <b>${brl(p.valor_pago)}</b>, referente à parcela ${p.numero}/${p.num_parcelas} de <b>${esc(p.contrato)}</b>, paga em ${dataBR(p.pago_em)} via ${esc(p.forma_pagamento)}.</p>
<p>Para clareza, firmamos o presente.</p><p>${esc(escr.cidade || '')}${escr.cidade ? ', ' : ''}${dataBR(p.pago_em)}.</p><div class="ass">${esc(escr.nome)}</div></div>
<p style="text-align:center"><button onclick="print()">Imprimir / salvar PDF</button></p></body></html>`;
}
function sendRecibo(res, html) {
  res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'");
  res.type('html').send(html);
}
async function dadosRecibo(id) {
  return (await q(`SELECT pa.*, ct.descricao AS contrato, ct.num_parcelas, c.nome AS cliente, c.cpf_cnpj_enc, c.id AS cliente_id FROM parcelas pa JOIN contratos ct ON ct.id=pa.contrato_id JOIN clientes c ON c.id=ct.cliente_id WHERE pa.id=$1`, [id])).rows[0];
}
app.get('/api/parcelas/:id/recibo', fin, ah(async (req, res) => {
  const id = await own('parcelas', req.params.id, req.esc);
  const p = await dadosRecibo(id);
  if (!p.pago_em) fail(400, 'Parcela não paga.');
  p.cpf = S.decrypt(p.cpf_cnpj_enc);
  const escr = (await q('SELECT nome, cidade FROM escritorios WHERE id=$1', [req.esc])).rows[0];
  sendRecibo(res, reciboHTML(p, escr));
}));

app.get('/api/financeiro/relatorio', fin, ah(async (req, res) => {
  const ano = parseInt(req.query.ano, 10) || new Date().getFullYear();
  const mensal = (await q(`SELECT m::int AS mes,
      coalesce((SELECT sum(valor_pago) FROM parcelas WHERE escritorio_id=$1 AND extract(year FROM pago_em)=$2 AND extract(month FROM pago_em)=m),0)::float AS recebido,
      coalesce((SELECT sum(valor) FROM parcelas WHERE escritorio_id=$1 AND extract(year FROM vencimento)=$2 AND extract(month FROM vencimento)=m),0)::float AS previsto,
      coalesce((SELECT sum(valor) FROM parcelas WHERE escritorio_id=$1 AND pago_em IS NULL AND vencimento < CURRENT_DATE AND extract(year FROM vencimento)=$2 AND extract(month FROM vencimento)=m),0)::float AS em_atraso
    FROM generate_series(1,12) m ORDER BY m`, [req.esc, ano])).rows;
  const inad = (await q(`SELECT c.id, c.nome, c.whatsapp, count(*)::int AS parcelas, sum(pa.valor)::float AS total, min(pa.vencimento) AS desde
    FROM parcelas pa JOIN contratos ct ON ct.id=pa.contrato_id JOIN clientes c ON c.id=ct.cliente_id
    WHERE pa.escritorio_id=$1 AND pa.pago_em IS NULL AND pa.vencimento < CURRENT_DATE GROUP BY c.id ORDER BY total DESC`, [req.esc])).rows;
  const tot = mensal.reduce((a, m) => ({ recebido: a.recebido + m.recebido, previsto: a.previsto + m.previsto }), { recebido: 0, previsto: 0 });
  res.json({ ano, mensal, inadimplencia: inad, totais: { ...tot, inadimplente: inad.reduce((a, i) => a + i.total, 0) } });
}));

// ------------------------------------------------------------------ AGENDA
app.get('/api/eventos', staff, ah(async (req, res) => {
  const de = req.query.de || '1900-01-01'; const ate = req.query.ate || '2999-12-31';
  const { rows } = await q(`SELECT e.*, p.numero AS processo, c.nome AS cliente, u.nome AS responsavel FROM eventos e
    LEFT JOIN processos p ON p.id=e.processo_id LEFT JOIN clientes c ON c.id=e.cliente_id LEFT JOIN usuarios u ON u.id=e.responsavel_id
    WHERE e.escritorio_id=$1 AND e.inicio >= $2::date AND e.inicio < ($3::date + 1) ORDER BY e.inicio`, [req.esc, de, ate]);
  res.json(rows);
}));
async function eventoVals(b, e) {
  if (!b.titulo || !b.inicio) fail(400, 'Título e data/hora são obrigatórios.');
  return [b.tipo || 'Reunião', b.titulo, b.inicio, nn(b.fim), nn(b.local), await own('processos', nn(b.processo_id), e), await own('clientes', nn(b.cliente_id), e),
    await own('usuarios', nn(b.responsavel_id), e), nn(b.descricao), parseInt(b.lembrete_dias, 10) || 0, bool(b.prazo_validado), bool(b.visivel_cliente), bool(b.concluido)];
}
app.post('/api/eventos', staff, ah(async (req, res) => {
  const v = await eventoVals(req.body, req.esc);
  const { rows } = await q(`INSERT INTO eventos (escritorio_id, tipo, titulo, inicio, fim, local, processo_id, cliente_id, responsavel_id, descricao, lembrete_dias, prazo_validado, visivel_cliente, concluido)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`, [req.esc, ...v]);
  await S.audit(req, 'criou', 'evento', rows[0].id);
  res.json({ id: rows[0].id });
}));
app.put('/api/eventos/:id', staff, ah(async (req, res) => {
  const id = await own('eventos', req.params.id, req.esc);
  const v = await eventoVals(req.body, req.esc);
  if (v[0] === 'Prazo processual' && v[10] && !['admin', 'advogado'].includes(req.user.perfil)) fail(403, 'Somente advogado pode validar prazos.');
  await q(`UPDATE eventos SET tipo=$2, titulo=$3, inicio=$4, fim=$5, local=$6, processo_id=$7, cliente_id=$8, responsavel_id=$9, descricao=$10, lembrete_dias=$11, prazo_validado=$12, visivel_cliente=$13, concluido=$14 WHERE id=$1`, [id, ...v]);
  await S.audit(req, v[10] ? 'atualizou(prazo validado)' : 'atualizou', 'evento', id);
  res.json({ ok: true });
}));
app.delete('/api/eventos/:id', staff, ah(async (req, res) => {
  const id = await own('eventos', req.params.id, req.esc);
  await q('DELETE FROM eventos WHERE id=$1', [id]);
  await S.audit(req, 'excluiu', 'evento', id);
  res.json({ ok: true });
}));

// Feed iCalendar (assinatura no Google Calendar: "Adicionar agenda > Por URL")
const ICS_SECRET = () => (process.env.JWT_SECRET || 'ics') + ':ics';
app.get('/api/agenda/link-ics', staff, ah(async (req, res) => {
  const token = jwt.sign({ e: req.esc, t: 'ics' }, ICS_SECRET());
  res.json({ url: `${req.protocol}://${req.get('host')}/agenda.ics?t=${token}` });
}));
app.get('/agenda.ics', ah(async (req, res) => {
  let p; try { p = jwt.verify(String(req.query.t || ''), ICS_SECRET()); } catch { return res.status(401).send('token inválido'); }
  const { rows } = await q("SELECT e.*, p.numero FROM eventos e LEFT JOIN processos p ON p.id=e.processo_id WHERE e.escritorio_id=$1 AND e.inicio > now() - interval '60 days' ORDER BY e.inicio", [p.e]);
  const f = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const t = s => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NCS Advocacia Inteligente//PT-BR', 'X-WR-CALNAME:Agenda Jurídica NCS'];
  for (const e of rows) {
    linhas.push('BEGIN:VEVENT', `UID:ncs-${e.id}@advocacia`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(e.inicio)}`, `DTEND:${f(e.fim || new Date(new Date(e.inicio).getTime() + 3600000))}`,
      `SUMMARY:${t(`[${e.tipo}] ${e.titulo}${e.tipo === 'Prazo processual' && !e.prazo_validado ? ' (PRAZO NÃO VALIDADO)' : ''}`)}`,
      `DESCRIPTION:${t(`${e.numero ? 'Processo ' + e.numero + '\n' : ''}${e.descricao || ''}`)}`, `LOCATION:${t(e.local)}`);
    if (e.lembrete_dias > 0) linhas.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t(e.titulo)}`, `TRIGGER:-P${e.lembrete_dias}D`, 'END:VALARM');
    linhas.push('END:VEVENT');
  }
  linhas.push('END:VCALENDAR');
  res.type('text/calendar; charset=utf-8').send(linhas.join('\r\n'));
}));

// ------------------------------------------------------------------ TAREFAS
app.get('/api/tarefas', staff, ah(async (req, res) => {
  const { rows } = await q(`SELECT t.*, u.nome AS responsavel, p.numero AS processo, uc.nome AS concluida_por_nome FROM tarefas t
    LEFT JOIN usuarios u ON u.id=t.responsavel_id LEFT JOIN processos p ON p.id=t.processo_id LEFT JOIN usuarios uc ON uc.id=t.concluida_por
    WHERE t.escritorio_id=$1 ORDER BY (t.status='Concluída'), t.vencimento NULLS LAST, t.id DESC`, [req.esc]);
  res.json(rows);
}));
async function tarefaVals(b, e) {
  if (!b.titulo) fail(400, 'Título é obrigatório.');
  return [b.titulo, nn(b.descricao), await own('usuarios', nn(b.responsavel_id), e), await own('processos', nn(b.processo_id), e), b.prioridade || 'Média', nn(b.vencimento), b.status || 'A fazer'];
}
app.post('/api/tarefas', staff, ah(async (req, res) => {
  const v = await tarefaVals(req.body, req.esc);
  const { rows } = await q('INSERT INTO tarefas (escritorio_id, titulo, descricao, responsavel_id, processo_id, prioridade, vencimento, status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id', [req.esc, ...v]);
  res.json({ id: rows[0].id });
}));
app.put('/api/tarefas/:id', staff, ah(async (req, res) => {
  const id = await own('tarefas', req.params.id, req.esc);
  const v = await tarefaVals(req.body, req.esc);
  const antes = (await q('SELECT status FROM tarefas WHERE id=$1', [id])).rows[0];
  const concluindo = v[6] === 'Concluída' && antes.status !== 'Concluída';
  const reabrindo = v[6] !== 'Concluída' && antes.status === 'Concluída';
  await q(`UPDATE tarefas SET titulo=$2, descricao=$3, responsavel_id=$4, processo_id=$5, prioridade=$6, vencimento=$7, status=$8,
    concluida_em = CASE WHEN $9 THEN now() WHEN $10 THEN NULL ELSE concluida_em END,
    concluida_por = CASE WHEN $9 THEN $11::int WHEN $10 THEN NULL ELSE concluida_por END WHERE id=$1`, [id, ...v, concluindo, reabrindo, req.user.id]);
  await S.audit(req, concluindo ? 'concluiu' : 'atualizou', 'tarefa', id);
  res.json({ ok: true });
}));
app.delete('/api/tarefas/:id', staff, ah(async (req, res) => {
  const id = await own('tarefas', req.params.id, req.esc);
  await q('DELETE FROM tarefas WHERE id=$1', [id]);
  res.json({ ok: true });
}));

// ------------------------------------------------------------------ DASHBOARD + NOTIFICAÇÕES
async function notificacoes(e) {
  const out = [];
  const add = (nivel, texto, link) => out.push({ nivel, texto, link });
  const prazos = (await q(`SELECT id, titulo, inicio, prazo_validado FROM eventos WHERE escritorio_id=$1 AND tipo='Prazo processual' AND NOT concluido AND inicio < now() + interval '5 days' ORDER BY inicio`, [e])).rows;
  prazos.forEach(p => add(new Date(p.inicio) < new Date() ? 'critico' : 'alerta', `Prazo: ${p.titulo} — ${new Date(p.inicio).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}${p.prazo_validado ? '' : ' (não validado pelo advogado)'}`, '#/agenda'));
  const nv = (await q(`SELECT count(*)::int n FROM eventos WHERE escritorio_id=$1 AND tipo='Prazo processual' AND NOT prazo_validado AND NOT concluido`, [e])).rows[0].n;
  if (nv) add('alerta', `${nv} prazo(s) aguardando validação do advogado`, '#/agenda');
  const aud = (await q(`SELECT titulo, inicio FROM eventos WHERE escritorio_id=$1 AND tipo='Audiência' AND inicio BETWEEN now() AND now() + interval '7 days' ORDER BY inicio`, [e])).rows;
  aud.forEach(a => add('info', `Audiência: ${a.titulo} — ${new Date(a.inicio).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}`, '#/agenda'));
  const venc = (await q(`SELECT count(*)::int n, coalesce(sum(valor),0)::float v FROM parcelas WHERE escritorio_id=$1 AND pago_em IS NULL AND vencimento BETWEEN CURRENT_DATE AND CURRENT_DATE + 5`, [e])).rows[0];
  if (venc.n) add('info', `${venc.n} parcela(s) vencendo nos próximos 5 dias (${brl(venc.v)})`, '#/honorarios');
  const atr = (await q(`SELECT count(*)::int n, coalesce(sum(valor),0)::float v FROM parcelas WHERE escritorio_id=$1 AND pago_em IS NULL AND vencimento < CURRENT_DATE`, [e])).rows[0];
  if (atr.n) add('critico', `${atr.n} parcela(s) em atraso (${brl(atr.v)})`, '#/honorarios');
  const tar = (await q(`SELECT count(*)::int n FROM tarefas WHERE escritorio_id=$1 AND status<>'Concluída' AND vencimento < CURRENT_DATE`, [e])).rows[0].n;
  if (tar) add('alerta', `${tar} tarefa(s) atrasada(s)`, '#/tarefas');
  const docs = (await q(`SELECT count(*)::int n FROM documentos WHERE escritorio_id=$1 AND status='pendente_revisao'`, [e])).rows[0].n;
  if (docs) add('info', `${docs} documento(s) recebido(s) aguardando conferência`, '#/documentos');
  const msg = (await q(`SELECT count(*)::int n FROM mensagens WHERE escritorio_id=$1 AND autor='cliente' AND NOT lida`, [e])).rows[0].n;
  if (msg) add('info', `${msg} mensagem(ns) de cliente não lida(s)`, '#/mensagens');
  return out;
}
app.get('/api/notificacoes', staff, ah(async (req, res) => res.json(await notificacoes(req.esc))));

app.get('/api/dashboard', staff, ah(async (req, res) => {
  const e = req.esc;
  const one = async (sql, p = [e]) => (await q(sql, p)).rows[0];
  const [cli, pa, pe, aud, prz, hp, hr, ta] = await Promise.all([
    one('SELECT count(*)::int n FROM clientes WHERE escritorio_id=$1'),
    one("SELECT count(*)::int n FROM processos WHERE escritorio_id=$1 AND status NOT IN ('Encerrado','Arquivado')"),
    one("SELECT count(*)::int n FROM processos WHERE escritorio_id=$1 AND status IN ('Encerrado','Arquivado')"),
    one("SELECT count(*)::int n FROM eventos WHERE escritorio_id=$1 AND tipo='Audiência' AND inicio BETWEEN now() AND now() + interval '30 days'"),
    one("SELECT count(*)::int n FROM eventos WHERE escritorio_id=$1 AND tipo='Prazo processual' AND NOT concluido AND inicio BETWEEN now() - interval '1 day' AND now() + interval '15 days'"),
    one('SELECT coalesce(sum(valor),0)::float v FROM parcelas WHERE escritorio_id=$1 AND pago_em IS NULL'),
    one("SELECT coalesce(sum(valor_pago),0)::float v FROM parcelas WHERE escritorio_id=$1 AND pago_em >= date_trunc('year', CURRENT_DATE)"),
    one("SELECT count(*)::int n FROM tarefas WHERE escritorio_id=$1 AND status<>'Concluída' AND vencimento < CURRENT_DATE"),
  ]);
  const receita = (await q(`SELECT to_char(m, 'YYYY-MM') AS mes,
      coalesce((SELECT sum(valor_pago) FROM parcelas WHERE escritorio_id=$1 AND date_trunc('month', pago_em)=m),0)::float AS recebido,
      coalesce((SELECT sum(valor) FROM parcelas WHERE escritorio_id=$1 AND date_trunc('month', vencimento)=m),0)::float AS previsto
    FROM generate_series(date_trunc('month', CURRENT_DATE) - interval '11 months', date_trunc('month', CURRENT_DATE), interval '1 month') m ORDER BY m`, [e])).rows;
  const status = (await q('SELECT status, count(*)::int n FROM processos WHERE escritorio_id=$1 GROUP BY status ORDER BY n DESC', [e])).rows;
  const produtividade = (await q(`SELECT to_char(w, 'DD/MM') AS semana,
      (SELECT count(*) FROM tarefas WHERE escritorio_id=$1 AND date_trunc('week', concluida_em)=w)::int AS concluidas,
      (SELECT count(*) FROM movimentacoes WHERE escritorio_id=$1 AND date_trunc('week', criado_em)=w)::int AS movimentacoes
    FROM generate_series(date_trunc('week', CURRENT_DATE) - interval '7 weeks', date_trunc('week', CURRENT_DATE), interval '1 week') w ORDER BY w`, [e])).rows;
  const proximos = (await q(`SELECT e.id, e.tipo, e.titulo, e.inicio, e.prazo_validado, p.numero FROM eventos e LEFT JOIN processos p ON p.id=e.processo_id
    WHERE e.escritorio_id=$1 AND NOT e.concluido AND e.inicio >= now() - interval '1 day' ORDER BY e.inicio LIMIT 8`, [e])).rows;
  res.json({
    kpis: { clientes: cli.n, processos_ativos: pa.n, processos_encerrados: pe.n, audiencias_proximas: aud.n, prazos_proximos: prz.n, honorarios_pendentes: hp.v, honorarios_recebidos_ano: hr.v, tarefas_atrasadas: ta.n },
    receita, status, produtividade, proximos, notificacoes: await notificacoes(e),
  });
}));

// ------------------------------------------------------------------ MENSAGENS (equipe)
app.get('/api/mensagens', staff, ah(async (req, res) => {
  const { rows } = await q(`SELECT c.id AS cliente_id, c.nome, max(m.criado_em) AS ultima,
      sum(CASE WHEN m.autor='cliente' AND NOT m.lida THEN 1 ELSE 0 END)::int AS nao_lidas,
      (SELECT texto FROM mensagens WHERE cliente_id=c.id ORDER BY criado_em DESC LIMIT 1) AS ultima_texto
    FROM mensagens m JOIN clientes c ON c.id=m.cliente_id WHERE m.escritorio_id=$1 GROUP BY c.id ORDER BY ultima DESC`, [req.esc]);
  res.json(rows);
}));
app.post('/api/mensagens/:clienteId', staff, ah(async (req, res) => {
  const cid = await own('clientes', req.params.clienteId, req.esc);
  if (!req.body.texto) fail(400, 'Mensagem vazia.');
  await q("INSERT INTO mensagens (escritorio_id, cliente_id, autor, texto, lida) VALUES ($1,$2,'escritorio',$3,true)", [req.esc, cid, req.body.texto]);
  res.json({ ok: true });
}));

// ------------------------------------------------------------------ ASSISTENTE JURÍDICO
app.get('/api/modelos', staff, ah(async (req, res) => {
  const { rows } = await q('SELECT * FROM modelos WHERE escritorio_id=$1 ORDER BY tipo, nome', [req.esc]);
  res.json(rows.map(m => ({ ...m, campos: camposLivres(m.conteudo) })));
}));
app.post('/api/modelos', gestor, ah(async (req, res) => {
  if (!req.body.nome || !req.body.conteudo) fail(400, 'Nome e conteúdo são obrigatórios.');
  const { rows } = await q('INSERT INTO modelos (escritorio_id, tipo, nome, conteudo, aprovado) VALUES ($1,$2,$3,$4,false) RETURNING id', [req.esc, req.body.tipo || 'Outro', req.body.nome, req.body.conteudo]);
  res.json({ id: rows[0].id });
}));
app.put('/api/modelos/:id', gestor, ah(async (req, res) => {
  const id = await own('modelos', req.params.id, req.esc);
  // Qualquer edição exige nova aprovação
  await q('UPDATE modelos SET tipo=$2, nome=$3, conteudo=$4, aprovado=false WHERE id=$1', [id, req.body.tipo, req.body.nome, req.body.conteudo]);
  res.json({ ok: true });
}));
app.post('/api/modelos/:id/aprovar', gestor, ah(async (req, res) => {
  const id = await own('modelos', req.params.id, req.esc);
  await q('UPDATE modelos SET aprovado=$2 WHERE id=$1', [id, req.body.aprovado !== false]);
  await S.audit(req, req.body.aprovado !== false ? 'aprovou' : 'reprovou', 'modelo', id);
  res.json({ ok: true });
}));
app.delete('/api/modelos/:id', gestor, ah(async (req, res) => {
  const id = await own('modelos', req.params.id, req.esc);
  await q('DELETE FROM modelos WHERE id=$1', [id]);
  res.json({ ok: true });
}));

async function contexto(req, { cliente_id, processo_id, contrato_id }) {
  const ctx = { data_hoje: new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }) };
  const escr = (await q('SELECT nome, cidade FROM escritorios WHERE id=$1', [req.esc])).rows[0];
  ctx.escritorio = escr; ctx.cidade = escr.cidade;
  const u = (await q('SELECT nome, oab FROM usuarios WHERE id=$1', [req.user.id])).rows[0];
  ctx.advogado = { nome: u.nome, oab: u.oab ? `OAB ${u.oab}` : '' };
  if (processo_id) {
    const p = (await q('SELECT * FROM processos WHERE id=$1', [processo_id])).rows[0];
    ctx.processo = p;
    if (!cliente_id && p.cliente_id) cliente_id = p.cliente_id;
    if (p.advogado_id) { const a = (await q('SELECT nome, oab FROM usuarios WHERE id=$1', [p.advogado_id])).rows[0]; ctx.advogado = { nome: a.nome, oab: a.oab ? `OAB ${a.oab}` : '' }; }
  }
  if (cliente_id) ctx.cliente = clienteOut((await q('SELECT * FROM clientes WHERE id=$1', [cliente_id])).rows[0]);
  if (contrato_id) {
    const ct = (await q('SELECT * FROM contratos WHERE id=$1', [contrato_id])).rows[0];
    ctx.contrato = { ...ct, valor_total: brl(ct.valor_total), forma_pagamento: ct.forma === 'avista' ? 'à vista' : `${ct.num_parcelas} parcelas mensais a partir de ${dataBR(ct.primeiro_vencimento)}` };
  }
  const cats = cliente_id ? (await q('SELECT categoria FROM documentos WHERE cliente_id=$1', [cliente_id])).rows.map(r => r.categoria) : [];
  ctx.documentos_faltantes = A.documentosFaltantes(ctx.processo && ctx.processo.tipo_acao, cats).map(d => '- ' + d.descricao).join('\n') || 'Nenhum';
  return ctx;
}

app.post('/api/assistente/gerar', staff, ah(async (req, res) => {
  const b = req.body;
  const mid = await own('modelos', b.modelo_id, req.esc);
  const m = (await q('SELECT * FROM modelos WHERE id=$1', [mid])).rows[0];
  if (!m.aprovado) fail(400, 'Este modelo ainda não foi aprovado por um advogado.');
  const ids = { cliente_id: await own('clientes', nn(b.cliente_id), req.esc), processo_id: await own('processos', nn(b.processo_id), req.esc), contrato_id: await own('contratos', nn(b.contrato_id), req.esc) };
  const texto = preencher(m.conteudo, await contexto(req, ids), b.campos || {});
  const { rows } = await q('INSERT INTO rascunhos (escritorio_id, titulo, conteudo, origem, cliente_id, processo_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
    [req.esc, `${m.nome}${ids.cliente_id ? ' — ' + (await q('SELECT nome FROM clientes WHERE id=$1', [ids.cliente_id])).rows[0].nome : ''}`, texto, 'modelo', ids.cliente_id, ids.processo_id]);
  await S.audit(req, 'gerou_documento', 'rascunho', rows[0].id);
  res.json({ id: rows[0].id, conteudo: texto, pendencias: (texto.match(/\[PREENCHER:[^\]]+\]/g) || []).length });
}));

app.post('/api/assistente/ia', gestor, ah(async (req, res) => {
  const b = req.body;
  if (!b.instrucoes) fail(400, 'Descreva o que precisa.');
  const ids = { cliente_id: await own('clientes', nn(b.cliente_id), req.esc), processo_id: await own('processos', nn(b.processo_id), req.esc) };
  const ctx = await contexto(req, ids);
  let movs = '';
  if (ids.processo_id) movs = (await q('SELECT data, descricao FROM movimentacoes WHERE processo_id=$1 ORDER BY data', [ids.processo_id])).rows.map(m => `${dataBR(m.data)}: ${m.descricao}`).join('\n');
  const dados = JSON.stringify({ cliente: ctx.cliente && { nome: ctx.cliente.nome, cpf_cnpj: ctx.cliente.cpf_cnpj, endereco: ctx.cliente.endereco }, processo: ctx.processo && { numero: ctx.processo.numero, tribunal: ctx.processo.tribunal, vara: ctx.processo.vara, comarca: ctx.processo.comarca, parte_contraria: ctx.processo.parte_contraria, tipo_acao: ctx.processo.tipo_acao, status: ctx.processo.status }, advogado: ctx.advogado, escritorio: ctx.escritorio }, null, 1) + (movs ? `\nMovimentações:\n${movs}` : '');
  const texto = await ai.rascunho(b.tipo || 'peça jurídica', b.instrucoes, dados);
  const { rows } = await q('INSERT INTO rascunhos (escritorio_id, titulo, conteudo, origem, cliente_id, processo_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
    [req.esc, `${b.tipo || 'Rascunho'} (IA)`, texto, 'ia', ids.cliente_id, ids.processo_id]);
  await S.audit(req, 'rascunho_ia', 'rascunho', rows[0].id);
  res.json({ id: rows[0].id, conteudo: texto });
}));

app.post('/api/assistente/resumir-processo/:id', staff, ah(async (req, res) => {
  const id = await own('processos', req.params.id, req.esc);
  const p = (await q('SELECT p.*, c.nome AS cliente FROM processos p LEFT JOIN clientes c ON c.id=p.cliente_id WHERE p.id=$1', [id])).rows[0];
  const movs = (await q('SELECT data, descricao FROM movimentacoes WHERE processo_id=$1 ORDER BY data', [id])).rows;
  const docs = (await q('SELECT nome, categoria, resumo FROM documentos WHERE processo_id=$1', [id])).rows;
  const prox = (await q("SELECT tipo, titulo, inicio, prazo_validado FROM eventos WHERE processo_id=$1 AND inicio >= now() AND NOT concluido ORDER BY inicio LIMIT 5", [id])).rows;
  const base = `Processo ${p.numero} — ${p.tipo_acao || 'tipo não informado'} (${p.status})
Cliente: ${p.cliente || '-'} | Parte contrária: ${p.parte_contraria || '-'}
Juízo: ${[p.vara, p.comarca, p.tribunal].filter(Boolean).join(' / ') || '-'}
Abertura: ${dataBR(p.data_abertura) || '-'}

Movimentações (${movs.length}):
${movs.map(m => `• ${dataBR(m.data)} — ${m.descricao}`).join('\n') || '• Nenhuma registrada'}

Documentos (${docs.length}): ${docs.map(d => `${d.nome} [${d.categoria}]`).join('; ') || 'nenhum'}

Próximos compromissos:
${prox.map(e => `• ${new Date(e.inicio).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })} — ${e.tipo}: ${e.titulo}${e.tipo === 'Prazo processual' && !e.prazo_validado ? ' (prazo não validado)' : ''}`).join('\n') || '• Nenhum'}`;
  if (!ai.disponivel()) return res.json({ resumo: base, fonte: 'sistema' });
  try {
    const r = await ai.resumir(base + '\n\nResumos dos documentos:\n' + docs.map(d => d.resumo).filter(Boolean).join('\n'));
    res.json({ resumo: r + '\n\n— Dados de origem —\n' + base, fonte: 'ia' });
  } catch { res.json({ resumo: base, fonte: 'sistema' }); }
}));

app.get('/api/assistente/documentos-necessarios', staff, (req, res) => {
  res.json(A.checklistPorTipo(req.query.tipo).map(c => ({ categoria: c, descricao: A.NOMES_DOC[c] || c })));
});

app.get('/api/rascunhos', staff, ah(async (req, res) => {
  res.json((await q(`SELECT r.*, c.nome AS cliente, u.nome AS aprovado_por_nome FROM rascunhos r LEFT JOIN clientes c ON c.id=r.cliente_id LEFT JOIN usuarios u ON u.id=r.aprovado_por WHERE r.escritorio_id=$1 ORDER BY r.criado_em DESC LIMIT 200`, [req.esc])).rows);
}));
app.put('/api/rascunhos/:id', staff, ah(async (req, res) => {
  const id = await own('rascunhos', req.params.id, req.esc);
  await q("UPDATE rascunhos SET conteudo=$2, titulo=$3, status='Rascunho - aguardando revisão', aprovado_por=NULL WHERE id=$1", [id, req.body.conteudo, req.body.titulo]);
  res.json({ ok: true });
}));
app.post('/api/rascunhos/:id/aprovar', gestor, ah(async (req, res) => {
  const id = await own('rascunhos', req.params.id, req.esc);
  const r = (await q('SELECT conteudo FROM rascunhos WHERE id=$1', [id])).rows[0];
  if (/\[PREENCHER:/.test(r.conteudo)) fail(400, 'Ainda há campos [PREENCHER] no documento.');
  await q("UPDATE rascunhos SET status='Aprovado pelo advogado', aprovado_por=$2 WHERE id=$1", [id, req.user.id]);
  await S.audit(req, 'aprovou', 'rascunho', id);
  res.json({ ok: true });
}));
app.delete('/api/rascunhos/:id', staff, ah(async (req, res) => {
  const id = await own('rascunhos', req.params.id, req.esc);
  await q('DELETE FROM rascunhos WHERE id=$1', [id]);
  res.json({ ok: true });
}));

// ------------------------------------------------------------------ WHATSAPP
app.get('/api/whatsapp/config', admin, ah(async (req, res) => {
  const c = W.publicConfig(await W.getConfig(req.esc));
  c.webhook_url = `${req.protocol}://${req.get('host')}/api/webhooks/whatsapp/${req.esc}`;
  c.assinatura_verificada = !!process.env.WHATSAPP_APP_SECRET;
  res.json(c);
}));
app.put('/api/whatsapp/config', admin, ah(async (req, res) => {
  await W.saveConfig(req.esc, req.body);
  await S.audit(req, 'config_whatsapp', 'whatsapp', req.esc);
  res.json({ ok: true });
}));
app.get('/api/whatsapp/sugestao', staff, ah(async (req, res) => {
  const { tipo, id } = req.query;
  const escr = (await q('SELECT nome FROM escritorios WHERE id=$1', [req.esc])).rows[0].nome;
  let cliente_id, texto;
  if (tipo === 'pagamento') {
    const pid = await own('parcelas', id, req.esc);
    const p = await dadosRecibo(pid);
    cliente_id = p.cliente_id;
    texto = `Olá, ${p.cliente.split(' ')[0]}! Aqui é do ${escr}. Lembramos que a parcela ${p.numero}/${p.num_parcelas} dos honorários (${brl(p.valor)}) vence em ${dataBR(p.vencimento)}. Se já efetuou o pagamento, desconsidere. Obrigado!`;
  } else if (tipo === 'evento') {
    const eid = await own('eventos', id, req.esc);
    const e = (await q('SELECT e.*, c.nome FROM eventos e LEFT JOIN clientes c ON c.id=e.cliente_id WHERE e.id=$1', [eid])).rows[0];
    if (!e.cliente_id) fail(400, 'Compromisso sem cliente vinculado.');
    cliente_id = e.cliente_id;
    texto = `Olá, ${e.nome.split(' ')[0]}! Aqui é do ${escr}. Lembrete: ${e.tipo.toLowerCase()} "${e.titulo}" em ${new Date(e.inicio).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'full', timeStyle: 'short' })}${e.local ? `, local: ${e.local}` : ''}. Qualquer dúvida, fale conosco.`;
  } else if (tipo === 'documentos') {
    cliente_id = await own('clientes', id, req.esc);
    const c = (await q('SELECT nome FROM clientes WHERE id=$1', [cliente_id])).rows[0];
    const sols = (await q("SELECT descricao FROM solicitacoes WHERE cliente_id=$1 AND status='Pendente'", [cliente_id])).rows;
    texto = `Olá, ${c.nome.split(' ')[0]}! Aqui é do ${escr}. Para darmos andamento, ainda precisamos de: ${sols.map(s => s.descricao).join('; ') || '[descreva os documentos]'}. Você pode enviar por aqui mesmo ou pelo portal do cliente.`;
  } else fail(400, 'Tipo inválido.');
  res.json({ cliente_id, texto });
}));
app.post('/api/whatsapp/enviar', gestor, ah(async (req, res) => {
  const cfg = await W.getConfig(req.esc);
  if (!cfg || !cfg.ativo || !cfg.token_enc || !cfg.phone_number_id) fail(400, 'WhatsApp não está configurado/ativado pelo administrador.');
  const perm = { pagamento: 'lembrete_pagamento', evento: 'lembrete_audiencia', documentos: 'lembrete_documentos' }[req.body.motivo];
  if (perm && !cfg[perm]) fail(403, 'Este tipo de envio não está autorizado nas configurações do WhatsApp.');
  const cid = await own('clientes', req.body.cliente_id, req.esc);
  const c = (await q('SELECT whatsapp, telefone FROM clientes WHERE id=$1', [cid])).rows[0];
  const tel = c.whatsapp || c.telefone;
  if (!tel) fail(400, 'Cliente sem WhatsApp cadastrado.');
  if (!req.body.texto) fail(400, 'Mensagem vazia.');
  let r;
  try { r = await W.enviarTexto(cfg, tel, req.body.texto); } catch (e) { r = { ok: false, body: e.message }; }
  await q('INSERT INTO whatsapp_envios (escritorio_id, cliente_id, telefone, texto, status, resposta, usuario_id) VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [req.esc, cid, tel, req.body.texto, r.ok ? 'enviado' : 'falhou', r.body, req.user.id]);
  if (r.ok) await q("INSERT INTO mensagens (escritorio_id, cliente_id, autor, canal, texto, lida) VALUES ($1,$2,'escritorio','whatsapp',$3,true)", [req.esc, cid, req.body.texto]);
  await S.audit(req, r.ok ? 'whatsapp_enviado' : 'whatsapp_falhou', 'cliente', cid);
  if (!r.ok) fail(502, `A API do WhatsApp recusou o envio: ${r.body}`);
  res.json({ ok: true });
}));
app.get('/api/whatsapp/envios', staff, ah(async (req, res) => {
  res.json((await q('SELECT w.*, c.nome AS cliente FROM whatsapp_envios w LEFT JOIN clientes c ON c.id=w.cliente_id WHERE w.escritorio_id=$1 ORDER BY w.criado_em DESC LIMIT 100', [req.esc])).rows);
}));
// Webhook público da Meta (verificação + recebimento)
app.get('/api/webhooks/whatsapp/:esc', ah(async (req, res) => {
  const cfg = await W.getConfig(Number(req.params.esc));
  if (cfg && req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === cfg.verify_token) return res.send(String(req.query['hub.challenge']));
  res.sendStatus(403);
}));
app.post('/api/webhooks/whatsapp/:esc', ah(async (req, res) => {
  if (!W.assinaturaValida(req)) return res.sendStatus(401);
  res.sendStatus(200);
  W.processarWebhook(Number(req.params.esc), req.body).catch(e => console.error('webhook', e.message));
}));

// ------------------------------------------------------------------ AUDITORIA / BACKUP
app.get('/api/ia/teste', admin, ah(async (req, res) => {
  if (!ai.disponivel()) return res.json({ ok: false, mensagem: 'Nenhuma chave de IA configurada.' });
  try {
    const r = await ai.resumir('Teste de conexão do sistema NCS Advocacia Inteligente. O cliente João enviou o contrato assinado em 10/12/2026 no valor de R$ 5.000,00.');
    res.json({ ok: true, provedor: process.env.GEMINI_API_KEY ? 'Google Gemini' : 'Anthropic', resposta: r.slice(0, 400) });
  } catch (e) { res.json({ ok: false, mensagem: e.message }); }
}));
app.get('/api/auditoria', admin, ah(async (req, res) => {
  res.json((await q('SELECT * FROM auditoria WHERE escritorio_id=$1 ORDER BY em DESC LIMIT 300', [req.esc])).rows);
}));
app.get('/api/backup', admin, ah(async (req, res) => {
  const out = { gerado_em: new Date().toISOString(), versao: 1 };
  for (const t of ['clientes', 'processos', 'movimentacoes', 'atendimentos', 'contratos', 'parcelas', 'eventos', 'tarefas', 'mensagens', 'solicitacoes', 'modelos', 'rascunhos']) {
    out[t] = (await q(`SELECT * FROM ${t} WHERE escritorio_id=$1`, [req.esc])).rows;
  }
  out.clientes = out.clientes.map(clienteOut);
  out.documentos = (await q('SELECT id, cliente_id, processo_id, nome, mime, tamanho, categoria, resumo, origem, status, criado_em, encode(conteudo, \'base64\') AS conteudo_base64 FROM documentos WHERE escritorio_id=$1', [req.esc])).rows;
  await S.audit(req, 'backup', 'escritorio', req.esc);
  res.setHeader('Content-Disposition', `attachment; filename="backup-ncs-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(out);
}));

// ------------------------------------------------------------------ PORTAL DO CLIENTE
const cli = S.requireClient;
app.get('/api/portal/resumo', cli, ah(async (req, res) => {
  const id = req.cliente.id;
  const [procs, movs, docs, parc, evs, sols, msgs, escr] = await Promise.all([
    q('SELECT id, numero, tipo_acao, status, tribunal, vara, comarca, data_abertura FROM processos WHERE cliente_id=$1 AND escritorio_id=$2 ORDER BY criado_em DESC', [id, req.esc]),
    q('SELECT m.processo_id, m.data, m.descricao FROM movimentacoes m JOIN processos p ON p.id=m.processo_id WHERE p.cliente_id=$1 AND m.visivel_cliente ORDER BY m.data DESC', [id]),
    q("SELECT id, nome, categoria, origem, status, criado_em FROM documentos WHERE cliente_id=$1 AND escritorio_id=$2 AND (compartilhado_cliente OR origem='portal') ORDER BY criado_em DESC", [id, req.esc]),
    q('SELECT pa.id, pa.numero, pa.valor, pa.vencimento, pa.pago_em, pa.valor_pago, ct.descricao, ct.num_parcelas FROM parcelas pa JOIN contratos ct ON ct.id=pa.contrato_id WHERE ct.cliente_id=$1 ORDER BY pa.vencimento', [id]),
    q('SELECT id, tipo, titulo, inicio, local FROM eventos WHERE cliente_id=$1 AND visivel_cliente AND inicio >= now() - interval \'1 day\' ORDER BY inicio', [id]),
    q('SELECT id, descricao, status, criado_em FROM solicitacoes WHERE cliente_id=$1 ORDER BY criado_em DESC', [id]),
    q('SELECT autor, texto, criado_em FROM mensagens WHERE cliente_id=$1 ORDER BY criado_em', [id]),
    q('SELECT nome FROM escritorios WHERE id=$1', [req.esc]),
  ]);
  res.json({ escritorio: escr.rows[0].nome, cliente: req.cliente.nome, processos: procs.rows.map(p => ({ ...p, movimentacoes: movs.rows.filter(m => m.processo_id === p.id) })),
    documentos: docs.rows, parcelas: parc.rows, eventos: evs.rows, solicitacoes: sols.rows, mensagens: msgs.rows });
}));
app.post('/api/portal/documentos', cli, upload.single('arquivo'), ah(async (req, res) => {
  if (!req.file) fail(400, 'Selecione um arquivo.');
  const ok = /^(application\/pdf|image\/(jpeg|png|webp|heic)|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/.test(req.file.mimetype);
  if (!ok) fail(400, 'Formato não aceito. Envie PDF, imagem ou Word.');
  const { rows } = await q(`INSERT INTO documentos (escritorio_id, cliente_id, nome, mime, tamanho, conteudo, origem, status, categoria, resumo)
    VALUES ($1,$2,$3,$4,$5,$6,'portal','pendente_revisao','A classificar',$7) RETURNING id`,
  [req.esc, req.cliente.id, req.file.originalname, req.file.mimetype, req.file.size, req.file.buffer, nn(req.body.observacao)]);
  await S.audit(req, 'enviou_portal', 'documento', rows[0].id);
  res.json({ id: rows[0].id });
}));
app.get('/api/portal/documentos/:id/arquivo', cli, ah(async (req, res) => {
  const d = (await q("SELECT nome, mime, conteudo FROM documentos WHERE id=$1 AND cliente_id=$2 AND escritorio_id=$3 AND (compartilhado_cliente OR origem='portal')", [Number(req.params.id), req.cliente.id, req.esc])).rows[0];
  if (!d) fail(404, 'Documento não encontrado.');
  enviarArquivo(res, d, false);
}));
app.get('/api/portal/recibo/:id', cli, ah(async (req, res) => {
  const p = await dadosRecibo(Number(req.params.id));
  if (!p || p.cliente_id !== req.cliente.id || !p.pago_em) fail(404, 'Recibo não encontrado.');
  p.cpf = S.decrypt(p.cpf_cnpj_enc);
  const escr = (await q('SELECT nome, cidade FROM escritorios WHERE id=$1', [req.esc])).rows[0];
  sendRecibo(res, reciboHTML(p, escr));
}));
app.post('/api/portal/mensagens', cli, ah(async (req, res) => {
  const t = String(req.body.texto || '').trim();
  if (!t) fail(400, 'Mensagem vazia.');
  await q("INSERT INTO mensagens (escritorio_id, cliente_id, autor, texto) VALUES ($1,$2,'cliente',$3)", [req.esc, req.cliente.id, t.slice(0, 4000)]);
  res.json({ ok: true });
}));

// ------------------------------------------------------------------ ESTÁTICOS + ERROS
app.get('/healthz', (req, res) => res.json({ ok: true }));
app.get('/vendor/chart.umd.js', (req, res) => res.sendFile(path.join(__dirname, 'node_modules/chart.js/dist/chart.umd.js'), { maxAge: '7d' }));
// index.html sempre atualizado e com versão nos arquivos (evita navegador mostrar versão antiga)
const VERSAO = (process.env.RENDER_GIT_COMMIT || String(Date.now())).slice(0, 10);
const INDEX = require('fs').readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8').replace(/__V__/g, VERSAO);
const enviarIndex = (req, res) => { res.set('Cache-Control', 'no-cache, no-store, must-revalidate'); res.type('html').send(INDEX); };
app.get(['/', '/index.html'], enviarIndex);
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '30d', etag: true, index: false }));
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));
app.use(enviarIndex);

app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ erro: 'Arquivo maior que 15 MB.' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  if (err.code === '22P02' || err.code === '22007' || err.code === '22008') return res.status(400).json({ erro: 'Dados inválidos.' });
  res.status(status).json({ erro: status >= 500 && !(err instanceof HttpErr) && status !== 503 && status !== 502 ? 'Erro interno. Tente novamente.' : err.message });
});

// ------------------------------------------------------------------ INICIALIZAÇÃO
async function bootstrap() {
  await migrate();
  const email = (process.env.ADMIN_EMAIL || 'admin@ncs.adv.br').toLowerCase();
  const { rows } = await q('SELECT count(*)::int n FROM escritorios');
  if (rows[0].n === 0) {
    const nome = process.env.OFFICE_NAME || 'NCS Advocacia';
    const senha = process.env.ADMIN_PASSWORD;
    const e = (await q('INSERT INTO escritorios (nome, cidade) VALUES ($1,$2) RETURNING id', [nome, process.env.OFFICE_CITY || null])).rows[0].id;
    await q("INSERT INTO usuarios (escritorio_id, nome, email, perfil, senha_hash, senha_pendente) VALUES ($1,$2,$3,'admin',$4,$5)",
      [e, process.env.ADMIN_NAME || 'Administrador', email, senha ? await bcrypt.hash(senha, 11) : null, !senha]);
    for (const m of MODELOS_PADRAO) await q('INSERT INTO modelos (escritorio_id, tipo, nome, conteudo, aprovado) VALUES ($1,$2,$3,$4,false)', [e, m.tipo, m.nome, m.conteudo]);
    console.log(`Escritório "${nome}" criado. Administrador: ${email}${senha ? '' : ' (senha criada no primeiro acesso)'}.`);
  } else if (process.env.ADMIN_EMAIL && !(await q('SELECT 1 FROM usuarios WHERE lower(email)=$1', [email])).rows[0]) {
    // Troca o e-mail do administrador padrão e pede senha nova no primeiro acesso
    const r = await q("UPDATE usuarios SET email=$1, nome=coalesce($2, nome), senha_hash=NULL, senha_pendente=true, tentativas=0 WHERE id=(SELECT id FROM usuarios WHERE perfil='admin' AND lower(email)='admin@ncs.adv.br' ORDER BY id LIMIT 1) RETURNING id",
      [email, process.env.ADMIN_NAME || null]);
    if (r.rows[0]) console.log(`Administrador alterado para ${email} (senha criada no primeiro acesso).`);
  }
  // Usuários extras: USUARIOS_EXTRA="email|Nome|perfil;email2|Nome2|perfil" — criados uma vez, com senha no primeiro acesso
  for (const item of String(process.env.USUARIOS_EXTRA || '').split(';').map(x => x.trim()).filter(Boolean)) {
    const [em, nome, perfil] = item.split('|').map(x => (x || '').trim());
    const e = em.toLowerCase();
    if (!e || (await q('SELECT 1 FROM usuarios WHERE lower(email)=$1 UNION SELECT 1 FROM clientes WHERE lower(portal_email)=$1', [e])).rows[0]) continue;
    const esc = (await q('SELECT id FROM escritorios ORDER BY id LIMIT 1')).rows[0].id;
    await q('INSERT INTO usuarios (escritorio_id, nome, email, perfil, senha_pendente) VALUES ($1,$2,$3,$4,true)',
      [esc, nome || e.split('@')[0], e, ['admin', 'advogado', 'assistente', 'financeiro'].includes(perfil) ? perfil : 'advogado']);
    console.log(`Usuário ${e} criado (senha criada no primeiro acesso).`);
  }
}

if (require.main === module) {
  bootstrap().then(() => {
    const port = process.env.PORT || 3000;
    app.listen(port, () => console.log(`Advocacia Inteligente rodando na porta ${port}`));
    if (ai.disponivel()) ai.resumir('Teste de inicialização: contrato assinado em 10/12/2026.').then(() => console.log('IA: conexão OK.')).catch(e => console.error('IA: falha no teste ->', e.message));
  }).catch(e => { console.error('Falha ao iniciar:', e); process.exit(1); });
}

module.exports = { app, bootstrap };
