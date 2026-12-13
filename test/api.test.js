// Testes dos fluxos principais. Requer um PostgreSQL de teste em TEST_DATABASE_URL.
// Execução: TEST_DATABASE_URL=postgres://... npm test
const test = require('node:test');
const assert = require('node:assert');

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
process.env.JWT_SECRET = 'teste-jwt';
process.env.ENCRYPTION_KEY = 'teste-enc';
process.env.ADMIN_EMAIL = 'admin@teste.com';
process.env.ADMIN_PASSWORD = 'Senha1234';
process.env.OFFICE_CITY = 'Belo Horizonte';

const bcrypt = require('bcryptjs');
const { pool, q } = require('../src/db');
const { app, bootstrap } = require('../server');

let base;
let server;

function agent() {
  let cookie = '';
  const call = async (method, path, body, extra = {}) => {
    const headers = { ...(extra.headers || {}) };
    if (cookie) headers.cookie = cookie;
    let payload;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    const r = await fetch(base + path, { method, headers, body: payload });
    const sc = r.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    const ct = r.headers.get('content-type') || '';
    return { status: r.status, body: ct.includes('json') ? await r.json() : await r.text(), headers: r.headers };
  };
  return { get: p => call('GET', p), post: (p, b, e) => call('POST', p, b, e), put: (p, b) => call('PUT', p, b), del: p => call('DELETE', p) };
}

test.before(async () => {
  await q('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await bootstrap();
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => { server.close(); await pool.end(); });

const A = agent();
let clienteId; let processoId;

test('login inválido é recusado e válido cria sessão', async () => {
  assert.equal((await A.post('/api/auth/login', { email: 'admin@teste.com', senha: 'errada' })).status, 401);
  const r = await A.post('/api/auth/login', { email: 'admin@teste.com', senha: 'Senha1234' });
  assert.equal(r.status, 200);
  assert.equal(r.body.sessao.perfil, 'admin');
  assert.equal((await agent().get('/api/clientes')).status, 401, 'sem sessão não acessa');
});

test('cadastra cliente com CPF criptografado', async () => {
  const r = await A.post('/api/clientes', { nome: 'Maria Souza', cpf_cnpj: '123.456.789-09', whatsapp: '(31) 98888-7777', email: 'maria@ex.com' });
  assert.equal(r.status, 200);
  clienteId = r.body.id;
  const raw = (await q('SELECT cpf_cnpj_enc FROM clientes WHERE id=$1', [clienteId])).rows[0].cpf_cnpj_enc;
  assert.ok(raw.startsWith('v1:') && !raw.includes('123.456'), 'CPF não pode ficar em texto puro');
  const f = await A.get(`/api/clientes/${clienteId}/ficha`);
  assert.equal(f.body.cliente.cpf_cnpj, '123.456.789-09');
  assert.ok(f.body.documentos_faltantes.length > 0);
  assert.equal((await A.post('/api/clientes', { nome: 'X', cpf_cnpj: '123' })).status, 400);
});

test('cadastra processo, movimentação e tarefa com histórico de conclusão', async () => {
  const p = await A.post('/api/processos', { numero: '5001234-56.2026.8.13.0024', cliente_id: clienteId, tipo_acao: 'Trabalhista', tribunal: 'TRT3' });
  assert.equal(p.status, 200);
  processoId = p.body.id;
  assert.equal((await A.post(`/api/processos/${processoId}/movimentacoes`, { descricao: 'Audiência designada', visivel_cliente: true })).status, 200);
  assert.equal((await A.post(`/api/processos/${processoId}/movimentacoes`, { descricao: 'Nota interna sigilosa', visivel_cliente: false })).status, 200);
  const t = await A.post('/api/tarefas', { titulo: 'Preparar réplica', processo_id: processoId, vencimento: '2020-01-01' });
  const dash = await A.get('/api/dashboard');
  assert.equal(dash.body.kpis.tarefas_atrasadas, 1);
  await A.put(`/api/tarefas/${t.body.id}`, { titulo: 'Preparar réplica', processo_id: processoId, vencimento: '2020-01-01', status: 'Concluída' });
  const ts = (await A.get('/api/tarefas')).body;
  assert.ok(ts[0].concluida_em && ts[0].concluida_por_nome);
});

test('contrato gera parcelas exatas; pagamento gera recibo', async () => {
  const c = await A.post('/api/contratos', { cliente_id: clienteId, processo_id: processoId, descricao: 'Honorários', valor_total: 1000, forma: 'parcelado', num_parcelas: 3, primeiro_vencimento: '2026-01-31' });
  assert.equal(c.status, 200);
  const ps = (await q('SELECT valor, vencimento::text FROM parcelas WHERE contrato_id=$1 ORDER BY numero', [c.body.id])).rows;
  assert.equal(ps.length, 3);
  assert.equal(ps.reduce((a, p) => a + Number(p.valor), 0).toFixed(2), '1000.00');
  assert.deepEqual(ps.map(p => p.vencimento), ['2026-01-31', '2026-02-28', '2026-03-31']);
  const lista = (await A.get('/api/parcelas?filtro=pendentes')).body;
  const pid = lista[0].id;
  assert.equal((await A.post(`/api/parcelas/${pid}/pagar`, { valor: 333.33, forma: 'Pix', data: '2026-01-30' })).status, 200);
  const rec = await A.get(`/api/parcelas/${pid}/recibo`);
  assert.equal(rec.status, 200);
  assert.ok(rec.body.includes('Maria Souza') && rec.body.includes('RECIBO'));
  const rel = (await A.get('/api/financeiro/relatorio?ano=2026')).body;
  assert.equal(rel.totais.recebido, 333.33);
  assert.ok(rel.inadimplencia.length >= 1);
});

test('analisar documento extrai dados sem salvar e sugere vínculos', async () => {
  const antes = (await q('SELECT count(*)::int n FROM documentos')).rows[0].n;
  const fd = new FormData();
  fd.append('arquivo', new Blob(['EXCELENTÍSSIMO SENHOR JUIZ. Processo 5001234-56.2026.8.13.0024. Autora Maria Souza, CPF 123.456.789-09, vem respeitosamente requerer o pagamento de R$ 15.000,00. Audiência designada para 15/03/2026.'], { type: 'text/plain' }), 'peticao.txt');
  const r = await A.post('/api/ia/analisar', fd);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.dados.numeros_processo, ['5001234-56.2026.8.13.0024']);
  assert.ok(r.body.dados.valores.includes('R$ 15.000,00'));
  assert.ok(r.body.dados.datas.includes('15/03/2026'));
  assert.equal(r.body.categoria.sugerida, 'Petição');
  assert.equal(r.body.vinculos_sugeridos.processo.id, processoId);
  assert.equal(r.body.vinculos_sugeridos.cliente.id, clienteId);
  assert.equal((await q('SELECT count(*)::int n FROM documentos')).rows[0].n, antes, 'análise não pode salvar sozinha');
});

test('modelo só gera documento depois de aprovado', async () => {
  const ms = (await A.get('/api/modelos')).body;
  const proc = ms.find(m => m.tipo === 'Procuração');
  assert.equal((await A.post('/api/assistente/gerar', { modelo_id: proc.id, cliente_id: clienteId })).status, 400);
  await A.post(`/api/modelos/${proc.id}/aprovar`, { aprovado: true });
  const g = await A.post('/api/assistente/gerar', { modelo_id: proc.id, cliente_id: clienteId, campos: { finalidade: 'ação trabalhista' } });
  assert.equal(g.status, 200);
  assert.ok(g.body.conteudo.includes('Maria Souza') && g.body.conteudo.includes('123.456.789-09'));
  assert.equal((await A.post(`/api/rascunhos/${g.body.id}/aprovar`)).status, 400, 'com [PREENCHER] não pode aprovar');
});

test('portal do cliente vê só o que foi autorizado', async () => {
  assert.equal((await A.post(`/api/clientes/${clienteId}/portal`, { email: 'maria@portal.com', senha: 'Cliente123', ativo: true })).status, 200);
  const outro = await A.post('/api/clientes', { nome: 'João Outro' });
  await A.post('/api/processos', { numero: '0000001-00.2026.8.13.0001', cliente_id: outro.body.id });
  const C = agent();
  const l = await C.post('/api/auth/login', { email: 'maria@portal.com', senha: 'Cliente123' });
  assert.equal(l.body.sessao.tipo, 'cliente');
  const r = await C.get('/api/portal/resumo');
  assert.equal(r.body.processos.length, 1);
  assert.deepEqual(r.body.processos[0].movimentacoes.map(m => m.descricao), ['Audiência designada']);
  assert.equal((await C.get('/api/clientes')).status, 401, 'cliente não acessa área da equipe');
  assert.equal((await C.post('/api/portal/mensagens', { texto: 'Olá, doutor' })).status, 200);
});

test('isolamento entre escritórios', async () => {
  const e2 = (await q("INSERT INTO escritorios (nome) VALUES ('Outro Escritório') RETURNING id")).rows[0].id;
  await q("INSERT INTO usuarios (escritorio_id, nome, email, perfil, senha_hash) VALUES ($1,'B','b@outro.com','admin',$2)", [e2, await bcrypt.hash('Senha1234', 4)]);
  const B = agent();
  await B.post('/api/auth/login', { email: 'b@outro.com', senha: 'Senha1234' });
  assert.equal((await B.get('/api/clientes')).body.length, 0);
  assert.equal((await B.get(`/api/clientes/${clienteId}/ficha`)).status, 400);
  assert.equal((await B.put(`/api/clientes/${clienteId}`, { nome: 'Hack' })).status, 400);
  assert.equal((await B.post('/api/processos', { numero: '1', cliente_id: clienteId })).status, 400, 'não vincula cliente de outro escritório');
});

test('perfis e proteção de origem', async () => {
  await A.post('/api/usuarios', { nome: 'Assis', email: 'assis@teste.com', perfil: 'assistente', senha: 'Senha1234' });
  const S = agent();
  await S.post('/api/auth/login', { email: 'assis@teste.com', senha: 'Senha1234' });
  assert.equal((await S.get('/api/contratos')).status, 403, 'assistente não vê financeiro');
  assert.equal((await S.get('/api/auditoria')).status, 403);
  assert.equal((await A.post('/api/clientes', { nome: 'CSRF' }, { headers: { origin: 'https://site-malicioso.com' } })).status, 403);
  const aud = (await A.get('/api/auditoria')).body;
  assert.ok(aud.some(a => a.acao === 'login') && aud.some(a => a.acao === 'pagamento'));
});

test('WhatsApp não envia sem configuração', async () => {
  const r = await A.post('/api/whatsapp/enviar', { cliente_id: clienteId, texto: 'oi', motivo: 'pagamento' });
  assert.equal(r.status, 400);
  const ics = await A.get('/api/agenda/link-ics');
  const feed = await fetch(ics.body.url.replace(/^https?:\/\/[^/]+/, base));
  assert.ok((await feed.text()).startsWith('BEGIN:VCALENDAR'));
});

test('primeiro acesso: usuário sem senha cria a própria senha', async () => {
  assert.equal((await A.post('/api/usuarios', { nome: 'Jefferson Teste', email: 'jeff@teste.com', perfil: 'advogado' })).status, 200);
  const J = agent();
  const r = await J.post('/api/auth/login', { email: 'jeff@teste.com' });
  assert.equal(r.status, 409);
  assert.equal(r.body.primeiro_acesso, true);
  assert.equal((await J.post('/api/auth/primeiro-acesso', { email: 'jeff@teste.com', nova: 'Nova12345', confirma: 'Outra1234' })).status, 400);
  assert.equal((await J.post('/api/auth/primeiro-acesso', { email: 'jeff@teste.com', nova: 'Nova12345', confirma: 'Nova12345' })).status, 200);
  assert.equal((await J.get('/api/clientes')).status, 200, 'já entra logado');
  assert.equal((await agent().post('/api/auth/primeiro-acesso', { email: 'jeff@teste.com', nova: 'Hack12345', confirma: 'Hack12345' })).status, 400, 'não pode redefinir de novo');
  assert.equal((await agent().post('/api/auth/login', { email: 'jeff@teste.com', senha: 'Nova12345' })).status, 200);
});
