/* NCS · Advocacia Inteligente — front-end (SPA sem build) */
'use strict';

// ------------------------------------------------------------ utilidades
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dt = d => d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';
const dth = d => d ? new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : '—';
const isoDate = d => d ? String(d).slice(0, 10) : '';
const localDT = d => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const hoje = () => { const x = new Date(); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const ini = n => String(n || '?').split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();
const mascaraDoc = d => { const s = String(d || '').replace(/\D/g, ''); if (s.length === 11) return `***.${s.slice(3, 6)}.***-${s.slice(9)}`; if (s.length === 14) return `**.${s.slice(2, 5)}.***/${s.slice(8, 12)}-**`; return d || '—'; };

const P = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I = {
  home: P('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  users: P('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.6.8 2.7 2.6 3 5.2"/>'),
  scale: P('<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3.5 3.5 0 0 0 6 0zM19 7l-3 7a3.5 3.5 0 0 0 6 0z"/>'),
  file: P('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
  money: P('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v5M18 9.5v5"/>'),
  cal: P('<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 3v3M16 3v3"/>'),
  check: P('<path d="M4 12.5 9 17.5 20 6.5"/>'),
  task: P('<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="m8 12 3 3 5-6"/>'),
  chat: P('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/>'),
  spark: P('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'),
  wpp: P('<path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3.3 3.2z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.5-1.5-2-1-1 1c-1-.4-1.8-1.2-2.2-2.2l1-1-1-2z"/>'),
  gear: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  plus: P('<path d="M12 5v14M5 12h14"/>'),
  search: P('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  x: P('<path d="M18 6 6 18M6 6l12 12"/>'),
  menu: P('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  moon: P('<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>'),
  sun: P('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  out: P('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>'),
  bell: P('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>'),
  upload: P('<path d="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
  alert: P('<path d="M12 3 2 20h20zM12 10v4M12 17.5v.5"/>'),
  info: P('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  shield: P('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>'),
  left: P('<path d="m15 18-6-6 6-6"/>'), right: P('<path d="m9 18 6-6-6-6"/>'),
  clock: P('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
};

const COLLAB = (cls = '') => `<div class="collab ${cls}" aria-label="NCS em parceria com Ultra Controle Pro"><img class="c-ncs" src="/logo.svg" alt="NCS"><span class="c-x" aria-hidden="true">×</span><span class="c-ultra"><img src="/ultra-controle-pro.png" alt="Ultra Controle Pro"></span></div>`;
const CREDITO = `<footer class="credito"><a href="https://ultraprocontrole.netlify.app" target="_blank" rel="noopener" title="Ultra Controle Pro"><span>Desenvolvido por</span><span class="chip-ultra"><img src="/ultra-controle-pro.png" alt="Ultra Controle Pro" loading="lazy"></span></a></footer>`;
const state = { me: null, esc: {}, ia: false, cache: {} };
const ACT = {};
let charts = [];

async function api(url, { method = 'GET', body, form } = {}) {
  const opt = { method, headers: {}, credentials: 'same-origin' };
  if (form) opt.body = form;
  else if (body !== undefined) { opt.headers['content-type'] = 'application/json'; opt.body = JSON.stringify(body); }
  const r = await fetch(url, opt);
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json() : await r.text();
  if (r.status === 401 && !url.includes('/auth/')) { state.me = null; renderLogin(); throw new Error('Sessão expirada.'); }
  if (!r.ok) throw new Error((data && data.erro) || 'Falha na operação.');
  return data;
}

function toast(msg, err) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}
const tryRun = fn => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message, true); } };

async function look(kind, force) {
  if (!force && state.cache[kind]) return state.cache[kind];
  const url = { clientes: '/api/clientes', processos: '/api/processos', usuarios: '/api/usuarios', contratos: '/api/contratos' }[kind];
  state.cache[kind] = await api(url).catch(() => []);
  return state.cache[kind];
}
const bust = (...k) => k.forEach(x => delete state.cache[x]);

// ------------------------------------------------------------ modal / formulários
function modal({ title, body, foot, wide, onClose }) {
  const o = document.createElement('div');
  o.className = 'ovl';
  o.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog"><div class="modal-h"><h3>${esc(title)}</h3><button class="btn ghost icon" data-x>${I.x}</button></div><div class="modal-b">${body}</div>${foot ? `<div class="modal-f">${foot}</div>` : ''}</div>`;
  const close = () => { o.remove(); onClose && onClose(); };
  o.addEventListener('mousedown', e => { if (e.target === o) close(); });
  $('[data-x]', o).onclick = close;
  document.body.appendChild(o);
  o.close = close;
  return o;
}

function fieldHTML(f, v) {
  const id = 'f_' + f.name;
  const req = f.required ? 'required' : '';
  const val = v ?? f.default ?? '';
  let inner;
  if (f.type === 'select') {
    inner = `<select class="input" name="${f.name}" id="${id}" ${req}>${f.empty !== false ? `<option value="">${esc(f.empty || '—')}</option>` : ''}${(f.options || []).map(o => {
      const [ov, ol] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(ov)}" ${String(ov) === String(val) ? 'selected' : ''}>${esc(ol)}</option>`;
    }).join('')}</select>`;
  } else if (f.type === 'textarea') {
    inner = `<textarea class="input" name="${f.name}" id="${id}" rows="${f.rows || 4}" ${req} placeholder="${esc(f.ph || '')}">${esc(val)}</textarea>`;
  } else if (f.type === 'checkbox') {
    return `<div class="field ${f.full ? 'full' : ''}"><label class="check"><input type="checkbox" name="${f.name}" ${val === true || val === 'true' ? 'checked' : ''}> ${esc(f.label)}</label>${f.help ? `<div class="faint small" style="margin:4px 0 0 25px">${esc(f.help)}</div>` : ''}</div>`;
  } else if (f.type === 'html') {
    return `<div class="field full">${f.html}</div>`;
  } else {
    inner = `<input class="input" type="${f.type || 'text'}" name="${f.name}" id="${id}" value="${esc(val)}" ${req} ${f.step ? `step="${f.step}"` : ''} ${f.min !== undefined ? `min="${f.min}"` : ''} placeholder="${esc(f.ph || '')}" ${f.auto ? `autocomplete="${f.auto}"` : ''}>`;
  }
  return `<div class="field ${f.full ? 'full' : ''}"><label class="f" for="${id}">${esc(f.label)}${f.required ? ' *' : ''}</label>${inner}${f.help ? `<div class="faint small" style="margin-top:4px">${esc(f.help)}</div>` : ''}</div>`;
}

function readForm(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type !== 'file') o[el.name] = el.value;
  }
  return o;
}

function formModal({ title, fields, values = {}, submit = 'Salvar', onSubmit, wide, extraFoot = '', top = '' }) {
  const m = modal({
    title, wide,
    body: `${top}<form class="form-grid" id="mf">${fields.map(f => fieldHTML(f, values[f.name])).join('')}<button type="submit" hidden></button></form>`,
    foot: `${extraFoot}<button class="btn" data-cancel>Cancelar</button><button class="btn primary" data-ok>${esc(submit)}</button>`,
  });
  const form = $('#mf', m);
  $('[data-cancel]', m).onclick = m.close;
  const go = async e => {
    e && e.preventDefault();
    if (!form.reportValidity()) return;
    const b = $('[data-ok]', m); b.disabled = true;
    try { await onSubmit(readForm(form), m); m.close(); } catch (err) { toast(err.message, true); } finally { b.disabled = false; }
  };
  form.onsubmit = go;
  $('[data-ok]', m).onclick = go;
  setTimeout(() => { const f = $('input,select,textarea', form); f && f.focus(); }, 50);
  return m;
}

function confirmar(texto, okLabel = 'Confirmar') {
  return new Promise(res => {
    const m = modal({ title: 'Confirmação', body: `<p style="margin:0;line-height:1.6">${esc(texto)}</p>`, foot: `<button class="btn" data-n>Cancelar</button><button class="btn primary" data-s>${esc(okLabel)}</button>`, onClose: () => res(false) });
    $('[data-n]', m).onclick = () => m.close();
    $('[data-s]', m).onclick = () => { res(true); m.remove(); };
  });
}

const empty = (icon, titulo, texto, btn = '') => `<div class="empty">${I[icon] || ''}<b>${esc(titulo)}</b><div>${esc(texto)}</div>${btn ? `<div style="margin-top:14px">${btn}</div>` : ''}</div>`;
const pillStatus = s => {
  const m = { Ativo: 'ok', 'Em andamento': 'info', Suspenso: 'warn', Encerrado: '', Arquivado: '', Recurso: 'brand', 'A fazer': '', 'Concluída': 'ok', Alta: 'bad', 'Média': 'warn', Baixa: '', Pendente: 'warn', Atendida: 'ok', pendente_revisao: 'warn', conferido: 'ok' };
  const lbl = { pendente_revisao: 'Aguardando conferência', conferido: 'Conferido' }[s] || s;
  return `<span class="pill ${m[s] ?? ''}">${esc(lbl)}</span>`;
};

// ------------------------------------------------------------ campos reutilizáveis
const STATUS_PROC = ['Ativo', 'Em andamento', 'Suspenso', 'Recurso', 'Encerrado', 'Arquivado'];
const TIPOS_EVENTO = ['Audiência', 'Prazo processual', 'Reunião', 'Consulta', 'Retorno de cliente', 'Compromisso interno'];
const CATEGORIAS = ['Documento pessoal', 'Comprovante de residência', 'Procuração', 'Contrato', 'Petição', 'Decisão/Sentença', 'Intimação/Citação', 'Documento trabalhista', 'Documento previdenciário', 'Laudo/Atestado médico', 'Certidão', 'Comprovante de pagamento', 'Outros'];
const optCli = async () => (await look('clientes')).map(c => [c.id, c.nome]);
const optProc = async () => (await look('processos')).map(p => [p.id, `${p.numero}${p.cliente ? ' — ' + p.cliente : ''}`]);
const optUsr = async () => (await look('usuarios')).filter(u => u.ativo).map(u => [u.id, u.nome]);

// ------------------------------------------------------------ LOGIN
function renderLogin() {
  document.title = 'Entrar · NCS Advocacia Inteligente';
  $('#app').innerHTML = `<div class="login">
    <div class="login-art">
      ${COLLAB()}
      <div><h1>O centro de operações do seu escritório.</h1><p>Processos, clientes, documentos, prazos, agenda e honorários em um só lugar — com automação e IA revisada pelo advogado.</p></div>
      <div class="login-feats"><span>Dados criptografados</span><span>Controle por perfil</span><span>Adequado à LGPD</span></div>
    </div>
    <div class="login-form"><form class="login-card" id="lf">
      ${COLLAB('mobile-logo')}
      <h2>Entrar</h2><p class="sub">Acesso da equipe e portal do cliente.</p>
      <div class="field"><label class="f" for="le">E-mail</label><input class="input" id="le" type="email" name="email" required autocomplete="username" placeholder="voce@escritorio.com.br"></div>
      <div class="field"><label class="f" for="ls">Senha</label><input class="input" id="ls" type="password" name="senha" autocomplete="current-password" placeholder="••••••••"></div>
      <button class="btn primary block" type="submit">Entrar</button>
      <p class="faint small" style="margin-top:18px;line-height:1.6">${I.shield.replace('<svg', '<svg style="width:14px;height:14px;vertical-align:-2px"')} Conexão protegida. Após 5 tentativas incorretas o acesso é bloqueado por 15 minutos.</p>
    </form>${CREDITO}</div></div>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    const b = $('#lf button'); b.disabled = true; b.innerHTML = '<span class="spin"></span>';
    const dados = readForm(e.target);
    try {
      const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dados) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 409 && j.primeiro_acesso) return renderPrimeiroAcesso(dados.email, j.nome);
      if (!r.ok) throw new Error(j.erro || 'Falha no login.');
      await boot();
    } catch (err) { toast(err.message, true); b.disabled = false; b.textContent = 'Entrar'; }
  };
}

function renderPrimeiroAcesso(email, nome) {
  const card = $('.login-card');
  card.innerHTML = `${COLLAB('mobile-logo')}<h2>Bem-vindo${nome ? ', ' + esc(nome) : ''}!</h2><p class="sub">Primeiro acesso de <b>${esc(email)}</b>. Crie sua senha para entrar.</p>
    <div class="field"><label class="f" for="pn">Nova senha</label><input class="input" id="pn" type="password" name="nova" required minlength="8" autocomplete="new-password" placeholder="Mínimo 8 caracteres, letras e números"></div>
    <div class="field"><label class="f" for="pc">Confirme a senha</label><input class="input" id="pc" type="password" name="confirma" required autocomplete="new-password"></div>
    <button class="btn primary block" type="submit">Criar senha e entrar</button>
    <p style="margin-top:14px"><a href="/" class="faint small">Voltar</a></p>`;
  card.onsubmit = async e => {
    e.preventDefault();
    const b = $('button', card); b.disabled = true;
    try { await api('/api/auth/primeiro-acesso', { method: 'POST', body: { email, ...readForm(card) } }); await boot(); }
    catch (err) { toast(err.message, true); b.disabled = false; }
  };
  setTimeout(() => $('#pn').focus(), 50);
}

// ------------------------------------------------------------ SHELL
const NAV = [
  ['Visão geral'],
  ['dashboard', 'Dashboard', 'home'],
  ['Operação'],
  ['clientes', 'Clientes', 'users'],
  ['processos', 'Processos', 'scale'],
  ['documentos', 'Documentos & IA', 'file', 'docs'],
  ['agenda', 'Agenda jurídica', 'cal'],
  ['tarefas', 'Tarefas', 'task', 'tar'],
  ['mensagens', 'Mensagens', 'chat', 'msg'],
  ['Gestão'],
  ['honorarios', 'Honorários', 'money', null, ['admin', 'advogado', 'financeiro']],
  ['assistente', 'Assistente jurídico', 'spark'],
  ['whatsapp', 'WhatsApp', 'wpp', null, ['admin']],
  ['configuracoes', 'Configurações', 'gear'],
];

function renderShell() {
  const s = state.me;
  $('#app').innerHTML = `<div class="shell">
    <aside class="side" id="side">
      <div class="side-head"><img src="/logo.svg" alt="NCS"><div class="t">Advocacia Inteligente<small>${esc(state.esc.nome || '')}</small></div></div>
      <nav class="nav">${NAV.map(n => n.length === 1 ? `<div class="nav-sec">${esc(n[0])}</div>` : (n[4] && !n[4].includes(s.perfil) ? '' : `<a href="#/${n[0]}" data-nav="${n[0]}">${I[n[2]]}<span>${esc(n[1])}</span>${n[3] ? `<span class="badge" data-badge="${n[3]}" hidden></span>` : ''}</a>`)).join('')}</nav>
      <div class="side-foot"><div class="avatar">${esc(ini(s.nome))}</div><div class="who"><b>${esc(s.nome)}</b><span>${esc(s.perfil)}</span></div>
        <button class="btn ghost icon" data-act="tema" title="Tema">${document.documentElement.dataset.theme === 'dark' ? I.sun : I.moon}</button>
        <button class="btn ghost icon" data-act="sair" title="Sair">${I.out}</button></div>
    </aside>
    <div class="scrim" id="scrim"></div>
    <div class="main"><header class="top"><button class="btn ghost icon menu-btn" data-act="menu">${I.menu}</button><h1 id="ttl"></h1><div class="sp"></div><div id="topact" style="display:flex;gap:8px"></div>
      <button class="btn ghost icon" data-act="notifs" title="Notificações" style="position:relative">${I.bell}<span class="badge" id="nb" hidden style="position:absolute;top:-2px;right:-4px;transform:scale(.85)"></span></button></header>
      <main class="content" id="view"></main>${CREDITO}</div></div>`;
  $('#scrim').onclick = () => { $('#side').classList.remove('open'); $('#scrim').classList.remove('open'); };
  atualizarBadges();
}

async function atualizarBadges() {
  try {
    const n = await api('/api/notificacoes');
    state.notifs = n;
    const nb = $('#nb'); if (nb) { nb.hidden = !n.length; nb.textContent = n.length; }
    const map = { docs: /documento/, tar: /tarefa/, msg: /mensage/ };
    for (const [k, rx] of Object.entries(map)) {
      const it = n.find(x => rx.test(x.texto));
      const el = $(`[data-badge=${k}]`);
      if (el) { const num = it ? (it.texto.match(/^\d+/) || [''])[0] : ''; el.hidden = !num; el.textContent = num; }
    }
  } catch { /* silencioso */ }
}

ACT.imprimir = () => print();
document.addEventListener('focusin', e => { if (e.target.matches('[data-sel]')) e.target.select(); });
ACT.menu = () => { $('#side').classList.toggle('open'); $('#scrim').classList.toggle('open'); };
ACT.tema = () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('ncs-tema', t); } catch { }
  $$('[data-act=tema]').forEach(b => b.innerHTML = t === 'dark' ? I.sun : I.moon);
  if (location.hash.includes('dashboard') || location.hash.includes('honorarios')) route();
};
ACT.sair = async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => { }); state.me = null; state.cache = {}; location.hash = ''; renderLogin(); };
ACT.notifs = () => {
  const n = state.notifs || [];
  const m = modal({ title: 'Notificações', body: n.length ? n.map(x => `<a class="list-item" href="${x.link}" data-close><span class="dot ${x.nivel}"></span><div>${esc(x.texto)}</div></a>`).join('') : empty('bell', 'Tudo em dia', 'Nenhuma notificação no momento.') });
  $$('[data-close]', m).forEach(a => a.addEventListener('click', () => m.close()));
};

document.addEventListener('click', e => {
  const h = e.target.closest('[data-href]');
  if (h && !e.target.closest('a,button,input,label')) { location.hash = h.dataset.href; return; }
  const a = e.target.closest('[data-act]');
  if (a && ACT[a.dataset.act]) { e.preventDefault(); tryRun(ACT[a.dataset.act])(a.dataset, a, e); }
});

function setTitle(t, actions = '') {
  $('#ttl').textContent = t;
  $('#topact').innerHTML = actions;
  document.title = `${t} · NCS`;
}

// ------------------------------------------------------------ ROTEADOR
const ROUTES = {};
async function route() {
  if (!state.me) return;
  charts.forEach(c => c.destroy()); charts = [];
  if (state.me.tipo === 'cliente') return viewPortal();
  const [, name = 'dashboard', id] = (location.hash || '#/dashboard').split('/');
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === name));
  $('#side') && $('#side').classList.remove('open'); $('#scrim') && $('#scrim').classList.remove('open');
  const v = $('#view');
  v.innerHTML = '<div style="padding:60px;text-align:center"><span class="spin"></span></div>';
  v.style.animation = 'none'; void v.offsetWidth; v.style.animation = '';
  try { await (ROUTES[name] || ROUTES.dashboard)(v, id); } catch (e) { v.innerHTML = empty('alert', 'Não foi possível carregar', e.message); }
}
window.addEventListener('hashchange', route);

// ------------------------------------------------------------ DASHBOARD
function chartColors() {
  const dark = document.documentElement.dataset.theme === 'dark';
  return { grid: dark ? '#26262D' : '#EFEFF3', text: dark ? '#A0A0AB' : '#6B6B76', brand: '#F26B1D', brand2: 'rgba(242,107,29,.18)', blue: '#3B82F6', gray: dark ? '#3A3A44' : '#D9D9E0' };
}
function mkChart(el, cfg) {
  if (!window.Chart) { el.parentElement.innerHTML = '<div class="faint small">Gráfico indisponível (sem conexão com a biblioteca de gráficos).</div>'; return; }
  const c = chartColors();
  Chart.defaults.font.family = 'Inter, system-ui, sans-serif'; Chart.defaults.color = c.text;
  cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } } } }, cfg.options || {});
  if (cfg.type !== 'doughnut') cfg.options.scales = { x: { grid: { display: false } }, y: { grid: { color: c.grid }, border: { display: false }, beginAtZero: true, ...(cfg.yfmt ? { ticks: { callback: cfg.yfmt } } : {}) } };
  charts.push(new Chart(el, cfg));
}

ROUTES.dashboard = async v => {
  setTitle('Dashboard', `<a class="btn primary sm" href="#/processos/novo">${I.plus} Novo processo</a>`);
  const d = await api('/api/dashboard');
  const k = d.kpis;
  const kp = (l, val, icon, s = '', alert) => `<div class="card kpi ${alert ? 'alert' : ''}"><div class="l"><i>${I[icon]}</i>${l}</div><div class="v">${val}</div><div class="s">${s}</div></div>`;
  const meses = d.receita.map(r => { const [y, m] = r.mes.split('-'); return new Date(y, m - 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''); });
  v.innerHTML = `
  <div class="grid g4">
    ${kp('Clientes', k.clientes, 'users', 'cadastrados')}
    ${kp('Processos ativos', k.processos_ativos, 'scale', `${k.processos_encerrados} encerrados`)}
    ${kp('Audiências', k.audiencias_proximas, 'cal', 'nos próximos 30 dias')}
    ${kp('Prazos próximos', k.prazos_proximos, 'clock', 'nos próximos 15 dias', k.prazos_proximos > 0)}
    ${kp('Honorários a receber', brl(k.honorarios_pendentes), 'money', 'parcelas em aberto')}
    ${kp('Recebido no ano', brl(k.honorarios_recebidos_ano), 'check', String(new Date().getFullYear()))}
    ${kp('Tarefas atrasadas', k.tarefas_atrasadas, 'task', 'vencidas e não concluídas', k.tarefas_atrasadas > 0)}
    ${kp('Notificações', d.notificacoes.length, 'bell', 'itens que pedem atenção', d.notificacoes.some(n => n.nivel === 'critico'))}
  </div>
  <div class="grid g3" style="margin-top:16px">
    <div class="card span2"><div class="card-h"><h3>Honorários — recebido × previsto</h3><span class="sp"></span><span class="faint small">últimos 12 meses</span></div><div class="card-b" style="height:290px"><canvas id="c1"></canvas></div></div>
    <div class="card"><div class="card-h"><h3>Processos por status</h3></div><div class="card-b" style="height:290px">${d.status.length ? '<canvas id="c2"></canvas>' : empty('scale', 'Sem processos', 'Cadastre o primeiro processo.')}</div></div>
  </div>
  <div class="grid g3" style="margin-top:16px">
    <div class="card"><div class="card-h"><h3>Produtividade</h3><span class="sp"></span><span class="faint small">8 semanas</span></div><div class="card-b" style="height:250px"><canvas id="c3"></canvas></div></div>
    <div class="card"><div class="card-h"><h3>Próximos compromissos</h3><span class="sp"></span><a class="btn ghost sm" href="#/agenda">Agenda</a></div><div class="card-b" style="padding-top:4px">${d.proximos.length ? d.proximos.map(e => `<div class="list-item"><span class="dot ${e.tipo === 'Prazo processual' ? 'critico' : e.tipo === 'Audiência' ? 'alerta' : ''}"></span><div style="flex:1;min-width:0"><b>${esc(e.titulo)}</b><div class="faint small">${esc(e.tipo)} · ${dth(e.inicio)}${e.numero ? ' · ' + esc(e.numero) : ''}</div></div>${e.tipo === 'Prazo processual' && !e.prazo_validado ? '<span class="pill warn">não validado</span>' : ''}</div>`).join('') : empty('cal', 'Agenda livre', 'Nenhum compromisso próximo.')}</div></div>
    <div class="card"><div class="card-h"><h3>Notificações importantes</h3></div><div class="card-b" style="padding-top:4px">${d.notificacoes.length ? d.notificacoes.slice(0, 8).map(n => `<a class="list-item" href="${n.link}"><span class="dot ${n.nivel}"></span><div class="small">${esc(n.texto)}</div></a>`).join('') : empty('check', 'Tudo em dia', 'Nada pendente agora.')}</div></div>
  </div>`;
  const c = chartColors();
  mkChart($('#c1'), { type: 'bar', data: { labels: meses, datasets: [{ label: 'Recebido', data: d.receita.map(r => r.recebido), backgroundColor: c.brand, borderRadius: 6, maxBarThickness: 26 }, { label: 'Previsto', data: d.receita.map(r => r.previsto), backgroundColor: c.gray, borderRadius: 6, maxBarThickness: 26 }] }, yfmt: v => 'R$ ' + Number(v).toLocaleString('pt-BR', { notation: 'compact' }) });
  if (d.status.length) mkChart($('#c2'), { type: 'doughnut', data: { labels: d.status.map(s => s.status), datasets: [{ data: d.status.map(s => s.n), backgroundColor: ['#F26B1D', '#3B82F6', '#F59E0B', '#8B5CF6', '#9CA3AF', '#D1D5DB'], borderWidth: 0 }] }, options: { cutout: '68%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true } } } } });
  mkChart($('#c3'), { type: 'line', data: { labels: d.produtividade.map(p => p.semana), datasets: [{ label: 'Tarefas concluídas', data: d.produtividade.map(p => p.concluidas), borderColor: c.brand, backgroundColor: c.brand2, fill: true, tension: .35, pointRadius: 2 }, { label: 'Movimentações', data: d.produtividade.map(p => p.movimentacoes), borderColor: c.blue, tension: .35, pointRadius: 2 }] } });
};

// ------------------------------------------------------------ CLIENTES
const CLI_FIELDS = [
  { name: 'nome', label: 'Nome completo / Razão social', required: true, full: true },
  { name: 'cpf_cnpj', label: 'CPF ou CNPJ', ph: '000.000.000-00', help: 'Armazenado com criptografia.' },
  { name: 'email', label: 'E-mail', type: 'email' },
  { name: 'telefone', label: 'Telefone', ph: '(31) 0000-0000' },
  { name: 'whatsapp', label: 'WhatsApp', ph: '(31) 90000-0000', help: 'Usado para identificar documentos recebidos.' },
  { name: 'endereco', label: 'Endereço completo', full: true },
  { name: 'observacoes', label: 'Observações internas', type: 'textarea', full: true, rows: 3 },
  { name: 'consentimento_lgpd', label: 'Cliente autorizou o tratamento de dados (LGPD) e o contato por WhatsApp/e-mail', type: 'checkbox', full: true },
];
ACT.novoCliente = () => formModal({
  title: 'Novo cliente', fields: CLI_FIELDS, wide: true,
  onSubmit: async b => { const r = await api('/api/clientes', { method: 'POST', body: b }); bust('clientes'); toast('Cliente cadastrado.'); location.hash = `#/clientes/${r.id}`; },
});

ROUTES.clientes = async (v, id) => {
  if (id) return viewCliente(v, id);
  setTitle('Clientes', `<button class="btn primary sm" data-act="novoCliente">${I.plus} Novo cliente</button>`);
  v.innerHTML = `<div class="toolbar"><div class="search">${I.search}<input class="input" id="qc" placeholder="Buscar por nome, e-mail, telefone ou final do CPF"></div></div><div class="card"><div class="tw" id="lc"></div></div>`;
  const load = async () => {
    const rows = await api('/api/clientes?q=' + encodeURIComponent($('#qc').value));
    $('#lc').innerHTML = rows.length ? `<table class="t"><thead><tr><th>Cliente</th><th class="hide-m">CPF/CNPJ</th><th class="hide-m">WhatsApp</th><th class="hide-m">E-mail</th><th>Processos</th><th class="hide-m">Portal</th></tr></thead><tbody>${rows.map(c => `<tr class="click" data-href="#/clientes/${c.id}"><td><div style="display:flex;align-items:center;gap:10px"><div class="avatar" style="width:30px;height:30px;font-size:11px">${esc(ini(c.nome))}</div><b>${esc(c.nome)}</b></div></td><td class="hide-m muted">${esc(mascaraDoc(c.cpf_cnpj))}</td><td class="hide-m">${esc(c.whatsapp || '—')}</td><td class="hide-m muted">${esc(c.email || '—')}</td><td>${c.qtd_processos}</td><td class="hide-m">${c.portal_ativo ? '<span class="pill ok">Ativo</span>' : '<span class="pill">—</span>'}</td></tr>`).join('')}</tbody></table>`
      : empty('users', 'Nenhum cliente encontrado', 'Cadastre seu primeiro cliente para começar.', `<button class="btn primary" data-act="novoCliente">${I.plus} Novo cliente</button>`);
  };
  let t; $('#qc').oninput = () => { clearTimeout(t); t = setTimeout(load, 250); };
  await load();
};

async function viewCliente(v, id) {
  const d = await api(`/api/clientes/${id}/ficha`);
  const c = d.cliente;
  setTitle(c.nome, `<a class="btn sm" href="#/clientes">${I.left} Clientes</a>`);
  const tab = sessionStorage.getItem('tabcli') || 'resumo';
  const parcelas = d.contratos.flatMap(ct => ct.parcelas.map(p => ({ ...p, contrato: ct.descricao })));
  const aberto = parcelas.filter(p => !p.pago_em).reduce((a, p) => a + Number(p.valor), 0);
  v.innerHTML = `
  <div class="card" style="margin-bottom:16px"><div class="card-b" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
    <div class="avatar" style="width:54px;height:54px;font-size:18px">${esc(ini(c.nome))}</div>
    <div style="flex:1;min-width:220px"><div style="font-size:20px;font-weight:700;letter-spacing:-.02em">${esc(c.nome)}</div>
    <div class="muted small" style="margin-top:3px">${esc(c.cpf_cnpj || 'CPF/CNPJ não informado')} · ${esc(c.whatsapp || c.telefone || 'sem telefone')} · ${esc(c.email || 'sem e-mail')}</div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn sm" data-act="editCliente" data-id="${c.id}">Editar</button>
      <button class="btn sm" data-act="atendimento" data-id="${c.id}">Registrar atendimento</button>
      <button class="btn sm" data-act="solicitar" data-id="${c.id}">Solicitar documento</button>
      <button class="btn sm" data-act="portalCli" data-id="${c.id}">Portal do cliente</button>
      <button class="btn sm" data-act="maisCli" data-id="${c.id}">Mais…</button>
    </div></div></div>
  <div class="grid g4" style="margin-bottom:16px">
    <div class="card kpi"><div class="l">Processos</div><div class="v">${d.processos.length}</div></div>
    <div class="card kpi"><div class="l">Documentos</div><div class="v">${d.documentos.length}</div></div>
    <div class="card kpi"><div class="l">Honorários em aberto</div><div class="v">${brl(aberto)}</div></div>
    <div class="card kpi ${d.documentos_faltantes.length ? 'alert' : ''}"><div class="l">Documentos faltantes</div><div class="v">${d.documentos_faltantes.length}</div></div>
  </div>
  <div class="tabs" id="tb">${[['resumo', 'Ficha'], ['processos', 'Processos'], ['documentos', 'Documentos'], ['honorarios', 'Honorários'], ['atendimentos', 'Atendimentos'], ['mensagens', 'Mensagens'], ['solicitacoes', 'Solicitações']].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div id="tc"></div>`;
  const T = {
    resumo: () => `<div class="grid g2"><div class="card"><div class="card-h"><h3>Dados cadastrais</h3></div><div class="card-b"><dl class="kv">
      <dt>Nome</dt><dd>${esc(c.nome)}</dd><dt>CPF/CNPJ</dt><dd>${esc(c.cpf_cnpj || '—')}</dd><dt>Telefone</dt><dd>${esc(c.telefone || '—')}</dd><dt>WhatsApp</dt><dd>${esc(c.whatsapp || '—')}</dd>
      <dt>E-mail</dt><dd>${esc(c.email || '—')}</dd><dt>Endereço</dt><dd>${esc(c.endereco || '—')}</dd><dt>Consentimento LGPD</dt><dd>${c.consentimento_lgpd ? '<span class="pill ok">Registrado</span>' : '<span class="pill warn">Não registrado</span>'}</dd>
      <dt>Portal</dt><dd>${c.portal_ativo ? `<span class="pill ok">Ativo</span> <span class="faint small">${esc(c.portal_email)}</span>` : '<span class="pill">Desativado</span>'}</dd><dt>Cliente desde</dt><dd>${dt(c.criado_em)}</dd>
      <dt>Observações</dt><dd style="white-space:pre-wrap">${esc(c.observacoes || '—')}</dd></dl></div></div>
      <div class="card"><div class="card-h"><h3>Documentos faltantes</h3><span class="sp"></span>${d.documentos_faltantes.length ? `<button class="btn sm" data-act="wppEnviar" data-tipo="documentos" data-id="${c.id}">${I.wpp} Lembrar cliente</button>` : ''}</div><div class="card-b">
      ${d.documentos_faltantes.length ? `<p class="muted small" style="margin-top:0">Com base no tipo de ação e nos documentos já cadastrados:</p>${d.documentos_faltantes.map(f => `<div class="list-item"><span class="dot alerta"></span><div style="flex:1">${esc(f.descricao)}</div><button class="btn ghost sm" data-act="solicitar" data-id="${c.id}" data-desc="${esc(f.descricao)}">Solicitar</button></div>`).join('')}` : empty('check', 'Documentação completa', 'Todos os documentos básicos foram recebidos.')}</div></div></div>`,
    processos: () => `<div class="card"><div class="card-h"><h3>Processos vinculados</h3><span class="sp"></span><a class="btn primary sm" href="#/processos/novo?cliente=${c.id}">${I.plus} Novo processo</a></div><div class="tw">${d.processos.length ? `<table class="t"><thead><tr><th>Número</th><th>Tipo</th><th class="hide-m">Responsável</th><th>Status</th></tr></thead><tbody>${d.processos.map(p => `<tr class="click" data-href="#/processos/${p.id}"><td><b>${esc(p.numero)}</b></td><td>${esc(p.tipo_acao || '—')}</td><td class="hide-m">${esc(p.advogado || '—')}</td><td>${pillStatus(p.status)}</td></tr>`).join('')}</tbody></table>` : empty('scale', 'Sem processos', 'Nenhum processo vinculado a este cliente.')}</div></div>`,
    documentos: () => docsCard(d.documentos, { cliente_id: c.id }),
    honorarios: () => `<div class="card"><div class="card-h"><h3>Contratos e parcelas</h3><span class="sp"></span><button class="btn primary sm" data-act="novoContrato" data-cliente="${c.id}">${I.plus} Novo contrato</button></div><div class="tw">${parcelas.length ? parcelasTable(parcelas) : empty('money', 'Sem contratos', 'Nenhum contrato de honorários.')}</div></div>`,
    atendimentos: () => `<div class="card"><div class="card-h"><h3>Histórico de atendimentos</h3><span class="sp"></span><button class="btn primary sm" data-act="atendimento" data-id="${c.id}">${I.plus} Registrar</button></div><div class="card-b">${d.atendimentos.length ? `<div class="timeline">${d.atendimentos.map(a => `<div class="tl"><div class="d">${dth(a.data)} · ${esc(a.canal || 'Atendimento')} · ${esc(a.usuario || '')}</div><div style="white-space:pre-wrap">${esc(a.descricao)}</div></div>`).join('')}</div>` : empty('chat', 'Nenhum atendimento', 'Registre reuniões, ligações e consultas.')}</div></div>`,
    mensagens: () => chatCard(d.mensagens, c.id),
    solicitacoes: () => `<div class="card"><div class="card-h"><h3>Solicitações ao cliente</h3><span class="sp"></span><button class="btn primary sm" data-act="solicitar" data-id="${c.id}">${I.plus} Nova</button></div><div class="tw">${d.solicitacoes.length ? `<table class="t"><tbody>${d.solicitacoes.map(s => `<tr><td>${esc(s.descricao)}<div class="faint small">${dt(s.criado_em)}</div></td><td>${pillStatus(s.status)}</td><td class="num"><button class="btn ghost sm" data-act="solStatus" data-id="${s.id}" data-st="${s.status === 'Pendente' ? 'Atendida' : 'Pendente'}">${s.status === 'Pendente' ? 'Marcar atendida' : 'Reabrir'}</button></td></tr>`).join('')}</tbody></table>` : empty('file', 'Nenhuma solicitação', 'Solicitações aparecem no portal do cliente.')}</div></div>`,
  };
  const show = k => { sessionStorage.setItem('tabcli', k); $$('#tb button').forEach(b => b.classList.toggle('on', b.dataset.t === k)); $('#tc').innerHTML = T[k](); bindChat(); bindDrop(); };
  $$('#tb button').forEach(b => b.onclick = () => show(b.dataset.t));
  show(T[tab] ? tab : 'resumo');
  ACT.editCliente = () => formModal({ title: 'Editar cliente', fields: CLI_FIELDS, values: c, wide: true, onSubmit: async b => { await api(`/api/clientes/${c.id}`, { method: 'PUT', body: b }); bust('clientes'); toast('Salvo.'); route(); } });
  atualizarBadges();
}

ACT.atendimento = ({ id }) => formModal({
  title: 'Registrar atendimento', fields: [
    { name: 'data', label: 'Data e hora', type: 'datetime-local', default: localDT(new Date()) },
    { name: 'canal', label: 'Canal', type: 'select', options: ['Presencial', 'Telefone', 'WhatsApp', 'E-mail', 'Videochamada'], default: 'Presencial' },
    { name: 'descricao', label: 'O que foi tratado', type: 'textarea', required: true, full: true, rows: 5 }],
  onSubmit: async b => { if (b.data) b.data = new Date(b.data).toISOString(); await api(`/api/clientes/${id}/atendimentos`, { method: 'POST', body: b }); sessionStorage.setItem('tabcli', 'atendimentos'); toast('Atendimento registrado.'); route(); },
});
ACT.solicitar = ({ id, desc }) => formModal({
  title: 'Solicitar documento ao cliente', fields: [{ name: 'descricao', label: 'O que o cliente precisa enviar', required: true, full: true, default: desc || '' }],
  top: '<div class="notice info">' + I.info + '<div>A solicitação aparece no portal do cliente. O envio por WhatsApp só acontece se você clicar em "Lembrar cliente".</div></div>',
  onSubmit: async b => { await api(`/api/clientes/${id}/solicitacoes`, { method: 'POST', body: b }); toast('Solicitação criada.'); route(); },
});
ACT.solStatus = async ({ id, st }) => { await api(`/api/solicitacoes/${id}`, { method: 'PUT', body: { status: st } }); route(); };
ACT.portalCli = async ({ id }) => {
  const d = await api(`/api/clientes/${id}/ficha`);
  formModal({
    title: 'Acesso ao portal do cliente', values: { email: d.cliente.portal_email || d.cliente.email, ativo: d.cliente.portal_ativo },
    top: '<div class="notice info">' + I.info + '<div>O cliente verá somente os próprios processos (atualizações marcadas como visíveis), documentos compartilhados, pagamentos, compromissos liberados e mensagens.</div></div>',
    fields: [{ name: 'email', label: 'E-mail de acesso', type: 'email', full: true }, { name: 'senha', label: d.cliente.portal_ativo ? 'Nova senha (deixe em branco para manter)' : 'Senha inicial', type: 'text', full: true, help: '8+ caracteres, com letras e números. Envie ao cliente por um canal seguro.' }, { name: 'ativo', label: 'Acesso ativo', type: 'checkbox', full: true }],
    onSubmit: async b => { await api(`/api/clientes/${id}/portal`, { method: 'POST', body: b }); toast('Acesso atualizado.'); route(); },
  });
};
ACT.maisCli = ({ id }) => {
  const m = modal({ title: 'Mais ações', body: `<div style="display:grid;gap:10px">
    <a class="btn" href="/api/clientes/${id}/exportar" target="_blank">Exportar dados do titular (LGPD)</a>
    <button class="btn" data-a="anon">Anonimizar dados (LGPD — somente admin)</button>
    <button class="btn danger" data-a="del">Excluir cliente</button></div>` });
  $('[data-a=anon]', m).onclick = tryRun(async () => { m.close(); if (await confirmar('Anonimizar remove nome, documentos de identificação, contatos e mensagens deste cliente. Processos e valores ficam preservados para fins legais. Continuar?', 'Anonimizar')) { await api(`/api/clientes/${id}/anonimizar`, { method: 'POST' }); bust('clientes'); toast('Dados anonimizados.'); route(); } });
  $('[data-a=del]', m).onclick = tryRun(async () => { m.close(); if (await confirmar('Excluir o cliente e seus atendimentos, mensagens e contratos? Processos e documentos ficam sem vínculo.', 'Excluir')) { await api(`/api/clientes/${id}`, { method: 'DELETE' }); bust('clientes'); toast('Cliente excluído.'); location.hash = '#/clientes'; } });
};

function chatCard(msgs, clienteId) {
  return `<div class="card"><div class="card-h"><h3>Conversa</h3><span class="sp"></span><span class="faint small">Portal e WhatsApp</span></div><div class="card-b"><div class="chat" id="chatbox">${msgs.length ? msgs.map(m => `<div class="bubble ${m.autor === 'escritorio' ? 'me' : 'them'}">${esc(m.texto)}<small>${dth(m.criado_em)}${m.canal === 'whatsapp' ? ' · WhatsApp' : ''}</small></div>`).join('') : '<div class="faint small" style="text-align:center;padding:20px">Nenhuma mensagem ainda.</div>'}</div>
  <form id="chatf" data-cli="${clienteId}" style="display:flex;gap:8px;margin-top:12px"><input class="input" name="texto" placeholder="Escreva uma resposta (visível no portal do cliente)" required><button class="btn primary">Enviar</button></form></div></div>`;
}
function bindChat() {
  const f = $('#chatf'); if (!f) return;
  const box = $('#chatbox'); box.scrollTop = box.scrollHeight;
  f.onsubmit = tryRun(async e => { e.preventDefault(); await api(`/api/mensagens/${f.dataset.cli}`, { method: 'POST', body: readForm(f) }); route(); });
}

// ------------------------------------------------------------ PROCESSOS
async function procFields() {
  return [
    { name: 'numero', label: 'Número do processo', required: true, ph: '0000000-00.0000.0.00.0000' },
    { name: 'cliente_id', label: 'Cliente', type: 'select', options: await optCli(), empty: 'Selecione' },
    { name: 'tribunal', label: 'Tribunal', ph: 'Ex.: TJMG' },
    { name: 'vara', label: 'Vara' },
    { name: 'comarca', label: 'Comarca' },
    { name: 'parte_contraria', label: 'Parte contrária' },
    { name: 'advogado_id', label: 'Advogado responsável', type: 'select', options: await optUsr() },
    { name: 'tipo_acao', label: 'Tipo de ação', ph: 'Ex.: Trabalhista, Previdenciário, Família…' },
    { name: 'status', label: 'Status', type: 'select', options: STATUS_PROC, empty: false, default: 'Ativo' },
    { name: 'data_abertura', label: 'Data de abertura', type: 'date' },
    { name: 'valor_causa', label: 'Valor da causa (R$)', type: 'number', step: '0.01' },
    { name: 'observacoes', label: 'Observações internas', type: 'textarea', full: true, rows: 3 },
  ];
}
ACT.novoProcesso = async (ds = {}) => formModal({
  title: 'Novo processo', wide: true, fields: await procFields(), values: { cliente_id: ds.cliente, advogado_id: state.me.id },
  onSubmit: async b => { const r = await api('/api/processos', { method: 'POST', body: b }); bust('processos'); toast('Processo cadastrado.'); location.hash = `#/processos/${r.id}`; },
});

ROUTES.processos = async (v, id) => {
  if (id && id.startsWith('novo')) {
    const cli = new URLSearchParams(id.split('?')[1] || '').get('cliente');
    history.replaceState(null, '', '#/processos'); await ROUTES.processos(v); return ACT.novoProcesso({ cliente: cli });
  }
  if (id) return viewProcesso(v, id);
  setTitle('Processos', `<button class="btn primary sm" data-act="novoProcesso">${I.plus} Novo processo</button>`);
  v.innerHTML = `<div class="toolbar"><div class="search">${I.search}<input class="input" id="qp" placeholder="Número, cliente, parte contrária ou tipo"></div><select class="input" id="sp" style="width:180px"><option value="">Todos os status</option>${STATUS_PROC.map(s => `<option>${s}</option>`).join('')}</select></div><div class="card"><div class="tw" id="lp"></div></div>`;
  const load = async () => {
    const rows = await api(`/api/processos?q=${encodeURIComponent($('#qp').value)}&status=${encodeURIComponent($('#sp').value)}`);
    $('#lp').innerHTML = rows.length ? `<table class="t"><thead><tr><th>Processo</th><th>Cliente</th><th class="hide-m">Tribunal / Vara</th><th class="hide-m">Tipo</th><th class="hide-m">Responsável</th><th class="hide-m">Última mov.</th><th>Status</th></tr></thead><tbody>${rows.map(p => `<tr class="click" data-href="#/processos/${p.id}"><td><b>${esc(p.numero)}</b><div class="faint small">vs. ${esc(p.parte_contraria || '—')}</div></td><td>${esc(p.cliente || '—')}</td><td class="hide-m muted">${esc([p.tribunal, p.vara].filter(Boolean).join(' · ') || '—')}</td><td class="hide-m">${esc(p.tipo_acao || '—')}</td><td class="hide-m">${esc(p.advogado || '—')}</td><td class="hide-m muted">${dt(p.ultima_mov)}</td><td>${pillStatus(p.status)}</td></tr>`).join('')}</tbody></table>`
      : empty('scale', 'Nenhum processo', 'Cadastre processos para acompanhar movimentações, prazos e documentos.', `<button class="btn primary" data-act="novoProcesso">${I.plus} Novo processo</button>`);
  };
  let t; $('#qp').oninput = () => { clearTimeout(t); t = setTimeout(load, 250); }; $('#sp').onchange = load;
  await load();
};

async function viewProcesso(v, id) {
  const d = await api(`/api/processos/${id}`);
  const p = d.processo;
  setTitle(`Processo ${p.numero}`, `<a class="btn sm" href="#/processos">${I.left} Processos</a>`);
  const tab = sessionStorage.getItem('tabproc') || 'mov';
  v.innerHTML = `
  <div class="grid g3" style="margin-bottom:16px">
    <div class="card span2"><div class="card-h"><h3>${esc(p.numero)}</h3>${pillStatus(p.status)}<span class="sp"></span><button class="btn sm" data-act="resumirProc" data-id="${p.id}">${I.spark} Resumir</button><button class="btn sm" data-act="editProc">Editar</button><button class="btn ghost sm danger" data-act="delProc">Excluir</button></div>
      <div class="card-b"><dl class="kv"><dt>Cliente</dt><dd>${p.cliente_id ? `<a href="#/clientes/${p.cliente_id}" style="color:var(--brand);font-weight:600">${esc(p.cliente)}</a>` : '—'}</dd>
      <dt>Parte contrária</dt><dd>${esc(p.parte_contraria || '—')}</dd><dt>Tribunal</dt><dd>${esc(p.tribunal || '—')}</dd><dt>Vara / Comarca</dt><dd>${esc([p.vara, p.comarca].filter(Boolean).join(' — ') || '—')}</dd>
      <dt>Tipo de ação</dt><dd>${esc(p.tipo_acao || '—')}</dd><dt>Responsável</dt><dd>${esc(p.advogado || '—')}</dd><dt>Abertura</dt><dd>${dt(p.data_abertura)}</dd><dt>Valor da causa</dt><dd>${p.valor_causa ? brl(p.valor_causa) : '—'}</dd>
      <dt>Observações</dt><dd style="white-space:pre-wrap">${esc(p.observacoes || '—')}</dd></dl></div></div>
    <div class="card"><div class="card-h"><h3>Documentos faltantes</h3></div><div class="card-b">${d.documentos_faltantes.length ? d.documentos_faltantes.map(f => `<div class="list-item"><span class="dot alerta"></span><div>${esc(f.descricao)}</div></div>`).join('') : empty('check', 'Completo', 'Checklist básico atendido.')}</div></div>
  </div>
  <div class="tabs" id="tb">${[['mov', `Movimentações (${d.movimentacoes.length})`], ['docs', `Documentos (${d.documentos.length})`], ['agenda', `Agenda e prazos (${d.eventos.length})`], ['tarefas', `Tarefas (${d.tarefas.length})`]].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="tc"></div>`;
  const T = {
    mov: () => `<div class="card"><div class="card-h"><h3>Histórico de movimentações</h3><span class="sp"></span><button class="btn primary sm" data-act="novaMov">${I.plus} Registrar movimentação</button></div><div class="card-b">${d.movimentacoes.length ? `<div class="timeline">${d.movimentacoes.map(m => `<div class="tl"><div class="d">${dt(m.data)} · ${esc(m.usuario || '')} <label class="check" style="display:inline-flex;margin-left:10px;font-size:12px"><input type="checkbox" data-vis="${m.id}" ${m.visivel_cliente ? 'checked' : ''}> visível ao cliente</label></div><div style="white-space:pre-wrap">${esc(m.descricao)}</div></div>`).join('')}</div>` : empty('clock', 'Sem movimentações', 'Registre andamentos, decisões e publicações.')}</div></div>`,
    docs: () => docsCard(d.documentos, { processo_id: p.id, cliente_id: p.cliente_id }),
    agenda: () => `<div class="card"><div class="card-h"><h3>Compromissos e prazos</h3><span class="sp"></span><button class="btn sm" data-act="novoEvento" data-proc="${p.id}" data-cli="${p.cliente_id || ''}" data-tipo="Audiência">${I.plus} Audiência</button><button class="btn primary sm" data-act="novoEvento" data-proc="${p.id}" data-cli="${p.cliente_id || ''}" data-tipo="Prazo processual">${I.plus} Prazo</button></div><div class="tw">${d.eventos.length ? eventosTable(d.eventos) : empty('cal', 'Sem compromissos', 'Cadastre audiências e prazos deste processo.')}</div></div>`,
    tarefas: () => `<div class="card"><div class="card-h"><h3>Tarefas</h3><span class="sp"></span><button class="btn primary sm" data-act="novaTarefa" data-proc="${p.id}">${I.plus} Nova tarefa</button></div><div class="tw">${d.tarefas.length ? `<table class="t"><tbody>${d.tarefas.map(t => `<tr class="click" data-act="editTarefa" data-id="${t.id}"><td><b>${esc(t.titulo)}</b><div class="faint small">${esc(t.responsavel || 'sem responsável')}</div></td><td>${pillStatus(t.prioridade)}</td><td>${dt(t.vencimento)}</td><td>${pillStatus(t.status)}</td></tr>`).join('')}</tbody></table>` : empty('task', 'Sem tarefas', 'Crie tarefas vinculadas a este processo.')}</div></div>`,
  };
  const show = k => {
    sessionStorage.setItem('tabproc', k); $$('#tb button').forEach(b => b.classList.toggle('on', b.dataset.t === k)); $('#tc').innerHTML = T[k](); bindDrop();
    $$('[data-vis]').forEach(cb => cb.onchange = tryRun(async () => { await api(`/api/movimentacoes/${cb.dataset.vis}`, { method: 'PUT', body: { visivel_cliente: cb.checked } }); toast(cb.checked ? 'Visível no portal do cliente.' : 'Oculto do cliente.'); }));
  };
  $$('#tb button').forEach(b => b.onclick = () => show(b.dataset.t));
  show(T[tab] ? tab : 'mov');
  ACT.editProc = async () => formModal({ title: 'Editar processo', wide: true, fields: await procFields(), values: { ...p, data_abertura: isoDate(p.data_abertura) }, onSubmit: async b => { await api(`/api/processos/${p.id}`, { method: 'PUT', body: b }); bust('processos'); toast('Salvo.'); route(); } });
  ACT.delProc = async () => { if (await confirmar(`Excluir o processo ${p.numero} e suas movimentações?`, 'Excluir')) { await api(`/api/processos/${p.id}`, { method: 'DELETE' }); bust('processos'); toast('Processo excluído.'); location.hash = '#/processos'; } };
  ACT.novaMov = () => formModal({
    title: 'Registrar movimentação', fields: [{ name: 'data', label: 'Data', type: 'date', default: hoje() }, { name: 'visivel_cliente', label: 'Mostrar ao cliente no portal', type: 'checkbox' }, { name: 'descricao', label: 'Descrição', type: 'textarea', required: true, full: true, rows: 5 }],
    onSubmit: async b => { await api(`/api/processos/${p.id}/movimentacoes`, { method: 'POST', body: b }); toast('Movimentação registrada.'); route(); },
  });
}

ACT.resumirProc = async ({ id }) => {
  const m = modal({ title: 'Resumo do processo', wide: true, body: '<div style="text-align:center;padding:30px"><span class="spin"></span></div>' });
  try {
    const r = await api(`/api/assistente/resumir-processo/${id}`, { method: 'POST' });
    $('.modal-b', m).innerHTML = `<div class="notice ${r.fonte === 'ia' ? 'brand' : 'info'}">${I.info}<div>${r.fonte === 'ia' ? 'Resumo gerado por IA a partir dos dados do sistema. Confira antes de usar.' : 'Resumo consolidado a partir dos dados cadastrados (IA generativa não configurada).'}</div></div><pre class="doc">${esc(r.resumo)}</pre>`;
  } catch (e) { $('.modal-b', m).innerHTML = `<div class="notice">${esc(e.message)}</div>`; }
};

// ------------------------------------------------------------ DOCUMENTOS + ANALISAR COM IA
function docsCard(docs, ctx) {
  return `<div class="card"><div class="card-h"><h3>Documentos</h3><span class="sp"></span></div><div class="card-b">
    <div class="drop" data-drop='${esc(JSON.stringify(ctx))}'>${I.upload}<div><b>Arraste arquivos ou clique para enviar</b></div><div class="small">PDF, imagens ou documentos · até 15 MB · a IA analisa antes de salvar</div><input type="file" hidden></div>
    <div class="tw" style="margin-top:14px">${docs.length ? docsTable(docs) : ''}</div></div></div>`;
}
function docsTable(docs, showCli) {
  return `<table class="t"><thead><tr><th>Arquivo</th>${showCli ? '<th class="hide-m">Cliente / Processo</th>' : ''}<th class="hide-m">Categoria</th><th class="hide-m">Origem</th><th>Status</th><th></th></tr></thead><tbody>${docs.map(d => `<tr>
    <td><a href="/api/documentos/${d.id}/arquivo?ver=1" target="_blank" style="font-weight:600">${esc(d.nome)}</a><div class="faint small">${dt(d.criado_em)}${d.tamanho ? ' · ' + (d.tamanho / 1024).toFixed(0) + ' KB' : ''}${d.compartilhado_cliente ? ' · compartilhado' : ''}</div>${d.resumo ? `<div class="muted small" style="max-width:520px;margin-top:3px">${esc(d.resumo.slice(0, 180))}${d.resumo.length > 180 ? '…' : ''}</div>` : ''}</td>
    ${showCli ? `<td class="hide-m small">${esc(d.cliente || '—')}<div class="faint">${esc(d.processo || '')}</div></td>` : ''}
    <td class="hide-m"><span class="pill">${esc(d.categoria)}</span></td><td class="hide-m small muted">${esc({ escritorio: 'Escritório', portal: 'Portal', whatsapp: 'WhatsApp' }[d.origem] || d.origem)}</td>
    <td>${pillStatus(d.status)}</td><td class="num" style="white-space:nowrap"><button class="btn sm" data-act="analisarDoc" data-id="${d.id}">${I.spark} Analisar com IA</button> <button class="btn ghost sm" data-act="editDoc" data-id="${d.id}">Editar</button></td></tr>`).join('')}</tbody></table>`;
}
function bindDrop() {
  $$('[data-drop]').forEach(dz => {
    const inp = $('input', dz);
    const ctx = JSON.parse(dz.dataset.drop || '{}');
    dz.onclick = () => inp.click();
    inp.onchange = () => inp.files[0] && analisarArquivo(inp.files[0], ctx);
    dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
    dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); e.dataTransfer.files[0] && analisarArquivo(e.dataTransfer.files[0], ctx); };
  });
}

let tessP;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve();
  if (!tessP) tessP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; s.onload = res; s.onerror = () => rej(new Error('Não foi possível carregar o OCR.')); document.head.appendChild(s); });
  return tessP;
}
async function ocrImagem(blob, onProg) {
  await loadTesseract();
  const r = await Tesseract.recognize(blob, 'por', { logger: m => m.status === 'recognizing text' && onProg && onProg(m.progress) });
  return r.data.text || '';
}

async function analisarArquivo(file, ctx = {}, docExistente) {
  const m = modal({ title: 'Analisar com IA', wide: true, body: `<div style="padding:24px;text-align:center"><span class="spin"></span><div id="stp" class="muted" style="margin-top:12px">Lendo documento…</div><div class="progress" style="max-width:300px;margin:14px auto 0" hidden id="pg"><i style="width:0"></i></div></div>` });
  try {
    let texto = '';
    const img = /^image\//.test(file ? file.type : (docExistente && docExistente.mime) || '');
    if (img) {
      $('#stp', m).textContent = 'Fazendo OCR (leitura da imagem)… pode levar alguns segundos.';
      $('#pg', m).hidden = false;
      const blob = file || await fetch(`/api/documentos/${docExistente.id}/arquivo`).then(r => r.blob());
      texto = await ocrImagem(blob, p => { const b = $('#pg i', m); if (b) b.style.width = Math.round(p * 100) + '%'; });
    }
    $('#stp', m).textContent = 'Identificando informações…';
    const fd = new FormData();
    if (file) fd.append('arquivo', file);
    if (docExistente) fd.append('documento_id', docExistente.id);
    if (texto) fd.append('texto_ocr', texto);
    if (ctx.processo_id) fd.append('processo_id', ctx.processo_id);
    if (ctx.cliente_id) fd.append('cliente_id', ctx.cliente_id);
    const r = await api('/api/ia/analisar', { method: 'POST', form: fd });
    m.close();
    revisarAnalise(r, { file, texto, ctx, docExistente });
  } catch (e) { m.close(); toast(e.message, true); }
}

async function revisarAnalise(r, { file, texto, ctx, docExistente }) {
  const [clis, procs] = await Promise.all([optCli(), optProc()]);
  const cli = ctx.cliente_id || (docExistente && docExistente.cliente_id) || (r.vinculos_sugeridos.cliente && r.vinculos_sugeridos.cliente.id) || '';
  const proc = ctx.processo_id || (docExistente && docExistente.processo_id) || (r.vinculos_sugeridos.processo && r.vinculos_sugeridos.processo.id) || '';
  const chips = (t, arr, act) => arr.length ? `<div class="field"><label class="f">${t}</label><div class="chips">${arr.map(x => `<span class="chip" ${act ? `data-act="${act}" data-v="${esc(x)}"` : ''} title="${act ? 'Clique para criar um prazo (não validado)' : ''}">${esc(x)}</span>`).join('')}</div></div>` : '';
  const D = r.dados;
  const nada = !Object.values(D).some(a => a.length);
  const body = `
  <div class="notice">${I.alert}<div><b>Confira antes de salvar.</b> ${esc(r.aviso)}</div></div>
  ${r.texto_vazio ? `<div class="notice info">${I.info}<div>Não foi possível extrair texto deste arquivo (pode ser PDF digitalizado). Para OCR, envie a página como imagem (JPG/PNG). O arquivo ainda pode ser salvo e classificado manualmente.</div></div>` : ''}
  <div class="grid g2">
    <div>
      <h4 style="margin:0 0 12px">Informações identificadas</h4>
      ${chips('Números de processo', D.numeros_processo)}${chips('Nomes', D.nomes)}${chips('CPF', D.cpfs)}${chips('CNPJ', D.cnpjs)}
      ${chips('Datas (clique para lançar prazo)', D.datas, 'prazoDeData')}${chips('Valores', D.valores)}${chips('OAB', D.oab)}${chips('E-mails', D.emails)}
      ${nada ? '<p class="muted small">Nenhum dado estruturado identificado.</p>' : ''}
      ${r.documentos_faltantes.length ? `<h4 style="margin:18px 0 8px">Documentos possivelmente faltantes</h4>${r.documentos_faltantes.map(f => `<div class="small" style="padding:3px 0">• ${esc(f.descricao)}</div>`).join('')}` : ''}
    </div>
    <form id="rf">
      ${fieldHTML({ name: 'nome', label: 'Nome do arquivo' }, docExistente ? docExistente.nome : file.name)}
      ${fieldHTML({ name: 'categoria', label: `Categoria (sugerida: ${r.categoria.sugerida})`, type: 'select', options: CATEGORIAS, empty: false }, r.categoria.sugerida)}
      ${fieldHTML({ name: 'cliente_id', label: 'Cliente' + (r.vinculos_sugeridos.cliente ? ' (identificado no documento)' : ''), type: 'select', options: clis }, cli)}
      ${fieldHTML({ name: 'processo_id', label: 'Processo' + (r.vinculos_sugeridos.processo ? ' (identificado no documento)' : ''), type: 'select', options: procs }, proc)}
      ${fieldHTML({ name: 'resumo', label: `Resumo ${r.resumo_fonte === 'ia' ? '(gerado por IA)' : '(extraído automaticamente)'}`, type: 'textarea', rows: 7 }, r.resumo)}
      ${fieldHTML({ name: 'compartilhado_cliente', label: 'Disponibilizar no portal do cliente', type: 'checkbox' }, docExistente && docExistente.compartilhado_cliente)}
    </form>
  </div>`;
  const m = modal({ title: 'Resultado da análise — conferência do advogado', wide: true, body, foot: `<button class="btn" data-n>Descartar</button><button class="btn primary" data-s>${I.check} Conferido — salvar</button>` });
  $('[data-n]', m).onclick = m.close;
  ACT.prazoDeData = ({ v }) => {
    const [dd, mm, yy] = v.includes('/') ? v.split('/') : [null];
    const f = readForm($('#rf', m));
    ACT.novoEvento({ tipo: 'Prazo processual', proc: f.processo_id, cli: f.cliente_id, data: dd ? `${yy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}T17:00` : '', titulo: `Prazo — ${f.nome}` });
  };
  $('[data-s]', m).onclick = tryRun(async () => {
    const f = readForm($('#rf', m));
    if (docExistente) {
      await api(`/api/documentos/${docExistente.id}`, { method: 'PUT', body: { ...f, status: 'conferido' } });
    } else {
      const fd = new FormData();
      fd.append('arquivo', file);
      Object.entries(f).forEach(([k, val]) => fd.append(k, val));
      if (texto) fd.append('texto_ocr', texto);
      await api('/api/documentos', { method: 'POST', form: fd });
    }
    m.close(); toast('Documento salvo e organizado.'); route();
  });
}

ACT.analisarDoc = async ({ id }) => {
  const docs = await api('/api/documentos');
  const d = docs.find(x => String(x.id) === String(id));
  if (d) analisarArquivo(null, {}, d);
};
ACT.editDoc = async ({ id }) => {
  const docs = await api('/api/documentos');
  const d = docs.find(x => String(x.id) === String(id));
  formModal({
    title: 'Editar documento', wide: true, values: d,
    fields: [{ name: 'nome', label: 'Nome', full: true }, { name: 'categoria', label: 'Categoria', type: 'select', options: CATEGORIAS, empty: false },
      { name: 'status', label: 'Status', type: 'select', options: [['conferido', 'Conferido'], ['pendente_revisao', 'Aguardando conferência']], empty: false },
      { name: 'cliente_id', label: 'Cliente', type: 'select', options: await optCli() }, { name: 'processo_id', label: 'Processo', type: 'select', options: await optProc() },
      { name: 'resumo', label: 'Resumo / observação', type: 'textarea', full: true }, { name: 'compartilhado_cliente', label: 'Disponibilizar no portal do cliente', type: 'checkbox', full: true }],
    extraFoot: `<button class="btn danger" style="margin-right:auto" id="deldoc">Excluir</button>`,
    onSubmit: async b => { await api(`/api/documentos/${id}`, { method: 'PUT', body: b }); toast('Salvo.'); route(); },
  });
  $('#deldoc').onclick = tryRun(async () => { if (await confirmar('Excluir este documento definitivamente?', 'Excluir')) { await api(`/api/documentos/${id}`, { method: 'DELETE' }); $$('.ovl').forEach(o => o.remove()); toast('Excluído.'); route(); } });
};

ROUTES.documentos = async v => {
  setTitle('Documentos & IA');
  const [pend, todos] = await Promise.all([api('/api/documentos?status=pendente_revisao'), api('/api/documentos')]);
  v.innerHTML = `
  <div class="grid g3" style="margin-bottom:16px">
    <div class="card span2"><div class="card-h"><h3>${I.spark.replace('<svg', '<svg style="width:16px;height:16px;color:var(--brand)"')} Analisar com IA</h3></div><div class="card-b">
      <div class="drop" data-drop="{}">${I.upload}<div><b>Envie um PDF, foto ou documento</b></div><div class="small">OCR, extração de nomes, datas, números de processo e valores, resumo, categoria e vínculo automático ao cliente/processo.</div><input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx" hidden></div>
      <p class="faint small" style="margin:12px 0 0">Nada é salvo sem sua conferência. ${state.ia ? 'IA generativa ativa para resumos.' : 'Resumos por extração automática (configure GEMINI_API_KEY (grátis) para resumos por IA generativa).'}</p></div></div>
    <div class="card"><div class="card-h"><h3>Aguardando conferência</h3><span class="sp"></span><span class="badge" ${pend.length ? '' : 'hidden'}>${pend.length}</span></div><div class="card-b">${pend.length ? pend.slice(0, 6).map(d => `<div class="list-item"><span class="dot alerta"></span><div style="flex:1;min-width:0"><b class="small">${esc(d.nome)}</b><div class="faint small">${esc(d.cliente || 'Cliente não identificado')} · ${esc({ portal: 'Portal', whatsapp: 'WhatsApp' }[d.origem] || d.origem)}</div></div><button class="btn sm" data-act="analisarDoc" data-id="${d.id}">Conferir</button></div>`).join('') : empty('check', 'Nada pendente', 'Documentos recebidos pelo portal ou WhatsApp aparecem aqui.')}</div></div>
  </div>
  <div class="toolbar"><div class="search">${I.search}<input class="input" id="qd" placeholder="Filtrar por nome, cliente ou categoria"></div></div>
  <div class="card"><div class="tw" id="ld"></div></div>`;
  const render = () => { const qq = $('#qd').value.toLowerCase(); const f = todos.filter(d => !qq || [d.nome, d.cliente, d.categoria, d.processo].join(' ').toLowerCase().includes(qq)); $('#ld').innerHTML = f.length ? docsTable(f, true) : empty('file', 'Nenhum documento', 'Envie documentos acima.'); };
  $('#qd').oninput = render; render(); bindDrop();
};

// ------------------------------------------------------------ HONORÁRIOS
function parcelasTable(rows, opts = {}) {
  const hj = hoje();
  return `<table class="t"><thead><tr>${opts.cli ? '<th>Cliente</th>' : ''}<th>Contrato</th><th>Parcela</th><th>Vencimento</th><th class="num">Valor</th><th>Situação</th><th></th></tr></thead><tbody>${rows.map(p => {
    const atras = !p.pago_em && isoDate(p.vencimento) < hj;
    return `<tr>${opts.cli ? `<td><a href="#/clientes/${p.cliente_id}" style="font-weight:600">${esc(p.cliente)}</a></td>` : ''}<td class="small">${esc(p.contrato)}</td><td>${p.numero}${p.num_parcelas ? '/' + p.num_parcelas : ''}</td><td>${dt(p.vencimento)}</td><td class="num">${brl(p.valor)}</td>
    <td>${p.pago_em ? `<span class="pill ok">Pago ${dt(p.pago_em)}</span>` : atras ? '<span class="pill bad">Em atraso</span>' : '<span class="pill warn">Em aberto</span>'}</td>
    <td class="num" style="white-space:nowrap">${p.pago_em ? `<a class="btn sm" target="_blank" href="/api/parcelas/${p.id}/recibo">Recibo</a> <button class="btn ghost sm" data-act="estornar" data-id="${p.id}">Estornar</button>` : `<button class="btn primary sm" data-act="pagar" data-id="${p.id}" data-valor="${p.valor}">Registrar pagamento</button> <button class="btn ghost sm" data-act="wppEnviar" data-tipo="pagamento" data-id="${p.id}" title="Lembrete por WhatsApp">${I.wpp}</button>`}</td></tr>`;
  }).join('')}</tbody></table>`;
}
ACT.pagar = ({ id, valor }) => formModal({
  title: 'Registrar pagamento', fields: [{ name: 'data', label: 'Data do pagamento', type: 'date', default: hoje(), required: true }, { name: 'valor', label: 'Valor pago (R$)', type: 'number', step: '0.01', default: valor, required: true }, { name: 'forma', label: 'Forma', type: 'select', options: ['Pix', 'Dinheiro', 'Transferência', 'Boleto', 'Cartão', 'Cheque'], empty: false, full: true }],
  onSubmit: async b => { await api(`/api/parcelas/${id}/pagar`, { method: 'POST', body: b }); toast('Pagamento registrado. Recibo disponível.'); route(); },
});
ACT.estornar = async ({ id }) => { if (await confirmar('Estornar este pagamento? A parcela volta a ficar em aberto e o recibo é invalidado.', 'Estornar')) { await api(`/api/parcelas/${id}/estornar`, { method: 'POST' }); toast('Pagamento estornado.'); route(); } };
ACT.novoContrato = async ({ cliente }) => formModal({
  title: 'Novo contrato de honorários', wide: true, values: { cliente_id: cliente },
  fields: [{ name: 'cliente_id', label: 'Cliente', type: 'select', options: await optCli(), required: true, empty: 'Selecione' }, { name: 'processo_id', label: 'Processo (opcional)', type: 'select', options: await optProc() },
    { name: 'descricao', label: 'Descrição', full: true, default: 'Honorários advocatícios', required: true }, { name: 'valor_total', label: 'Valor total contratado (R$)', type: 'number', step: '0.01', min: 0, required: true },
    { name: 'forma', label: 'Pagamento', type: 'select', options: [['parcelado', 'Parcelado'], ['avista', 'À vista']], empty: false }, { name: 'num_parcelas', label: 'Nº de parcelas', type: 'number', default: 1, min: 1 },
    { name: 'primeiro_vencimento', label: '1º vencimento', type: 'date', required: true, default: hoje() }],
  onSubmit: async b => { await api('/api/contratos', { method: 'POST', body: b }); bust('contratos'); toast('Contrato criado com parcelas.'); route(); },
});

ROUTES.honorarios = async v => {
  setTitle('Honorários', `<button class="btn primary sm" data-act="novoContrato">${I.plus} Novo contrato</button>`);
  const ano = Number(sessionStorage.getItem('anofin')) || new Date().getFullYear();
  const tab = sessionStorage.getItem('tabfin') || 'parcelas';
  const rel = await api(`/api/financeiro/relatorio?ano=${ano}`);
  v.innerHTML = `<div class="grid g4" style="margin-bottom:16px">
    <div class="card kpi"><div class="l"><i>${I.check}</i>Recebido em ${ano}</div><div class="v">${brl(rel.totais.recebido)}</div></div>
    <div class="card kpi"><div class="l"><i>${I.money}</i>Previsto em ${ano}</div><div class="v">${brl(rel.totais.previsto)}</div></div>
    <div class="card kpi alert"><div class="l"><i>${I.alert}</i>Inadimplência total</div><div class="v">${brl(rel.totais.inadimplente)}</div><div class="s">${rel.inadimplencia.length} cliente(s)</div></div>
    <div class="card kpi"><div class="l"><i>${I.clock}</i>Taxa de recebimento</div><div class="v">${rel.totais.previsto ? Math.round(rel.totais.recebido / rel.totais.previsto * 100) : 0}%</div><div class="s">recebido ÷ previsto no ano</div></div></div>
  <div class="tabs" id="tb">${[['parcelas', 'Parcelas'], ['contratos', 'Contratos'], ['fluxo', 'Fluxo de caixa'], ['inad', 'Inadimplência']].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="tc"></div>`;
  const T = {
    parcelas: async () => {
      const f = sessionStorage.getItem('filfin') || 'pendentes';
      $('#tc').innerHTML = `<div class="toolbar"><div class="chips">${[['proximas', 'Vencendo em 7 dias'], ['vencidas', 'Em atraso'], ['pendentes', 'Em aberto'], ['pagas', 'Pagas'], ['', 'Todas']].map(([k, l]) => `<span class="chip" style="${k === f ? 'border-color:var(--brand);color:var(--brand)' : ''}" data-f="${k}">${l}</span>`).join('')}</div></div><div class="card"><div class="tw" id="lpar"><div style="padding:30px;text-align:center"><span class="spin"></span></div></div></div>`;
      $$('[data-f]').forEach(c => c.onclick = () => { sessionStorage.setItem('filfin', c.dataset.f); T.parcelas(); });
      const rows = await api('/api/parcelas?filtro=' + f);
      $('#lpar').innerHTML = rows.length ? parcelasTable(rows, { cli: true }) : empty('money', 'Nenhuma parcela', 'Nada neste filtro.');
    },
    contratos: async () => {
      const rows = await api('/api/contratos');
      $('#tc').innerHTML = `<div class="card"><div class="tw">${rows.length ? `<table class="t"><thead><tr><th>Cliente</th><th>Descrição</th><th class="hide-m">Processo</th><th class="num">Total</th><th class="num">Recebido</th><th>Progresso</th><th></th></tr></thead><tbody>${rows.map(c => `<tr><td><a href="#/clientes/${c.cliente_id}" style="font-weight:600">${esc(c.cliente)}</a></td><td>${esc(c.descricao)}<div class="faint small">${c.forma === 'avista' ? 'À vista' : c.num_parcelas + 'x'} · desde ${dt(c.primeiro_vencimento)}</div></td><td class="hide-m small">${esc(c.processo || '—')}</td><td class="num">${brl(c.valor_total)}</td><td class="num">${brl(c.recebido)}</td><td style="min-width:120px"><div class="progress"><i style="width:${Math.min(100, c.recebido / c.valor_total * 100)}%"></i></div>${Number(c.atrasadas) ? `<span class="pill bad" style="margin-top:6px">${c.atrasadas} em atraso</span>` : ''}</td><td class="num"><button class="btn ghost sm danger" data-act="delContrato" data-id="${c.id}">Excluir</button></td></tr>`).join('')}</tbody></table>` : empty('money', 'Nenhum contrato', 'Cadastre contratos de honorários para controlar parcelas.', `<button class="btn primary" data-act="novoContrato">${I.plus} Novo contrato</button>`)}</div></div>`;
    },
    fluxo: () => {
      const nomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      $('#tc').innerHTML = `<div class="toolbar"><button class="btn sm" data-ano="${ano - 1}">${I.left}</button><b>${ano}</b><button class="btn sm" data-ano="${ano + 1}">${I.right}</button><span class="sp"></span><button class="btn sm" data-act="imprimir">Imprimir relatório</button></div>
      <div class="card" style="margin-bottom:16px"><div class="card-b" style="height:300px"><canvas id="cf"></canvas></div></div>
      <div class="card"><div class="tw"><table class="t"><thead><tr><th>Mês</th><th class="num">Previsto</th><th class="num">Recebido</th><th class="num">Em atraso</th><th class="num">Saldo acumulado recebido</th></tr></thead><tbody>${(() => { let ac = 0; return rel.mensal.map(m => { ac += m.recebido; return `<tr><td>${nomes[m.mes - 1]}</td><td class="num">${brl(m.previsto)}</td><td class="num">${brl(m.recebido)}</td><td class="num" style="color:${m.em_atraso ? 'var(--bad)' : ''}">${brl(m.em_atraso)}</td><td class="num">${brl(ac)}</td></tr>`; }).join(''); })()}
      <tr style="font-weight:700"><td>Total ${ano}</td><td class="num">${brl(rel.totais.previsto)}</td><td class="num">${brl(rel.totais.recebido)}</td><td class="num">${brl(rel.mensal.reduce((a, m) => a + m.em_atraso, 0))}</td><td></td></tr></tbody></table></div></div>`;
      $$('[data-ano]').forEach(b => b.onclick = () => { sessionStorage.setItem('anofin', b.dataset.ano); route(); });
      const c = chartColors();
      mkChart($('#cf'), { type: 'bar', data: { labels: nomes, datasets: [{ label: 'Recebido', data: rel.mensal.map(m => m.recebido), backgroundColor: c.brand, borderRadius: 6, maxBarThickness: 28 }, { label: 'Previsto', data: rel.mensal.map(m => m.previsto), backgroundColor: c.gray, borderRadius: 6, maxBarThickness: 28 }, { label: 'Em atraso', data: rel.mensal.map(m => m.em_atraso), type: 'line', borderColor: '#DC2626', pointRadius: 2, tension: .3 }] }, yfmt: v => 'R$ ' + Number(v).toLocaleString('pt-BR', { notation: 'compact' }) });
    },
    inad: () => {
      $('#tc').innerHTML = `<div class="card"><div class="card-h"><h3>Relatório de inadimplência</h3><span class="sp"></span><button class="btn sm" data-act="imprimir">Imprimir</button></div><div class="tw">${rel.inadimplencia.length ? `<table class="t"><thead><tr><th>Cliente</th><th>Parcelas em atraso</th><th>Desde</th><th class="num">Total devido</th><th></th></tr></thead><tbody>${rel.inadimplencia.map(i => `<tr><td><a href="#/clientes/${i.id}" style="font-weight:600">${esc(i.nome)}</a><div class="faint small">${esc(i.whatsapp || '')}</div></td><td>${i.parcelas}</td><td>${dt(i.desde)}</td><td class="num" style="color:var(--bad);font-weight:600">${brl(i.total)}</td><td class="num"><a class="btn sm" href="#/clientes/${i.id}">Ver ficha</a></td></tr>`).join('')}</tbody></table>` : empty('check', 'Sem inadimplência', 'Nenhuma parcela em atraso.')}</div></div>`;
    },
  };
  const show = k => { sessionStorage.setItem('tabfin', k); $$('#tb button').forEach(b => b.classList.toggle('on', b.dataset.t === k)); charts.forEach(c => c.destroy()); charts = []; tryRun(T[k])(); };
  $$('#tb button').forEach(b => b.onclick = () => show(b.dataset.t));
  show(T[tab] ? tab : 'parcelas');
};
ACT.delContrato = async ({ id }) => { if (await confirmar('Excluir o contrato e todas as suas parcelas (inclusive pagas)?', 'Excluir')) { await api(`/api/contratos/${id}`, { method: 'DELETE' }); toast('Contrato excluído.'); route(); } };

// ------------------------------------------------------------ AGENDA
function eventosTable(evs) {
  return `<table class="t"><tbody>${evs.map(e => `<tr class="click" data-act="editEvento" data-id="${e.id}"><td style="width:150px">${dth(e.inicio)}</td><td><b>${esc(e.titulo)}</b><div class="faint small">${esc(e.tipo)}${e.local ? ' · ' + esc(e.local) : ''}</div></td><td>${e.tipo === 'Prazo processual' ? (e.prazo_validado ? '<span class="pill ok">Prazo validado</span>' : '<span class="pill warn">Não validado</span>') : ''} ${e.concluido ? '<span class="pill">Concluído</span>' : ''}</td></tr>`).join('')}</tbody></table>`;
}
async function eventoFields() {
  return [
    { name: 'tipo', label: 'Tipo', type: 'select', options: TIPOS_EVENTO, empty: false },
    { name: 'titulo', label: 'Título', required: true },
    { name: 'inicio', label: 'Início', type: 'datetime-local', required: true },
    { name: 'fim', label: 'Término', type: 'datetime-local' },
    { name: 'processo_id', label: 'Processo', type: 'select', options: await optProc() },
    { name: 'cliente_id', label: 'Cliente', type: 'select', options: await optCli() },
    { name: 'responsavel_id', label: 'Responsável', type: 'select', options: await optUsr() },
    { name: 'local', label: 'Local / link' },
    { name: 'lembrete_dias', label: 'Avisar com antecedência (dias)', type: 'number', min: 0, default: 2 },
    { name: 'descricao', label: 'Descrição', type: 'textarea', full: true, rows: 3 },
    { name: 'prazo_validado', label: 'Prazo conferido e validado pelo advogado', type: 'checkbox', full: true, help: 'Considere calendário forense, feriados, suspensões e a regra de contagem aplicável. Só advogados podem validar.' },
    { name: 'visivel_cliente', label: 'Mostrar ao cliente no portal', type: 'checkbox', full: true },
    { name: 'concluido', label: 'Concluído / cumprido', type: 'checkbox', full: true },
  ];
}
const avisoPrazo = `<div class="notice">${I.alert}<div>Datas extraídas automaticamente <b>não são prazos validados</b>. Confira a contagem considerando o calendário forense, suspensões e as regras legais aplicáveis antes de marcar como validado.</div></div>`;
const evOut = b => ({ ...b, inicio: b.inicio ? new Date(b.inicio).toISOString() : '', fim: b.fim ? new Date(b.fim).toISOString() : '' });
ACT.novoEvento = async (ds = {}) => formModal({
  title: 'Novo compromisso', wide: true, fields: await eventoFields(), top: avisoPrazo,
  values: { tipo: ds.tipo || 'Reunião', processo_id: ds.proc, cliente_id: ds.cli, inicio: ds.data || '', titulo: ds.titulo || '', responsavel_id: state.me.id, lembrete_dias: ds.tipo === 'Prazo processual' ? 3 : 1 },
  onSubmit: async b => { await api('/api/eventos', { method: 'POST', body: evOut(b) }); toast('Compromisso salvo.'); route(); atualizarBadges(); },
});
ACT.editEvento = async ({ id }) => {
  const evs = await api('/api/eventos');
  const e = evs.find(x => String(x.id) === String(id));
  formModal({
    title: 'Editar compromisso', wide: true, fields: await eventoFields(), top: avisoPrazo, values: { ...e, inicio: localDT(e.inicio), fim: localDT(e.fim) },
    extraFoot: `<button class="btn danger" id="delev" style="margin-right:auto">Excluir</button>${e.cliente_id ? `<button class="btn" id="wppev">${I.wpp} Avisar cliente</button>` : ''}`,
    onSubmit: async b => { await api(`/api/eventos/${id}`, { method: 'PUT', body: evOut(b) }); toast('Salvo.'); route(); atualizarBadges(); },
  });
  $('#delev').onclick = tryRun(async () => { if (await confirmar('Excluir este compromisso?', 'Excluir')) { await api(`/api/eventos/${id}`, { method: 'DELETE' }); $$('.ovl').forEach(o => o.remove()); route(); } });
  const w = $('#wppev'); if (w) w.onclick = () => ACT.wppEnviar({ tipo: 'evento', id });
};
ACT.icsLink = async () => {
  const r = await api('/api/agenda/link-ics');
  modal({ title: 'Integrar com Google Calendar', body: `<p style="margin-top:0;line-height:1.6">No Google Calendar, abra <b>Outras agendas → + → Do URL</b> e cole o endereço abaixo. A agenda do escritório passa a aparecer no Google (atualização automática feita pelo Google, geralmente a cada poucas horas).</p><input class="input" readonly value="${esc(r.url)}" data-sel><p class="faint small" style="margin-bottom:0">Mantenha este link em sigilo: quem tiver o link vê a agenda. Sincronização em duas vias exige credenciais OAuth do Google (ver README).</p>` });
};

ROUTES.agenda = async v => {
  setTitle('Agenda jurídica', `<button class="btn sm" data-act="icsLink">${I.cal} Google Calendar</button><button class="btn primary sm" data-act="novoEvento">${I.plus} Novo compromisso</button>`);
  const ref = sessionStorage.getItem('mesag') ? new Date(sessionStorage.getItem('mesag') + '-01T12:00') : new Date();
  const y = ref.getFullYear(), mo = ref.getMonth();
  const first = new Date(y, mo, 1), start = new Date(first); start.setDate(1 - first.getDay());
  const end = new Date(start); end.setDate(start.getDate() + 41);
  const f = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const evs = await api(`/api/eventos?de=${f(start)}&ate=${f(end)}`);
  const porDia = {};
  evs.forEach(e => { const k = new Date(e.inicio).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }); (porDia[k] = porDia[k] || []).push(e); });
  const hj = hoje();
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const k = f(d);
    cells += `<div class="c ${d.getMonth() !== mo ? 'out' : ''} ${k === hj ? 'today' : ''}" data-dia="${k}"><div class="n">${d.getDate()}</div>${(porDia[k] || []).slice(0, 3).map(e => `<div class="ev ${e.tipo.split(' ')[0]} ${e.concluido ? 'ok' : ''}" data-ev="${e.id}" title="${esc(e.titulo)}">${new Date(e.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })} ${esc(e.titulo)}</div>`).join('')}${(porDia[k] || []).length > 3 ? `<div class="faint small">+${porDia[k].length - 3}</div>` : ''}</div>`;
  }
  const prox = evs.filter(e => !e.concluido && new Date(e.inicio) >= new Date(Date.now() - 864e5)).slice(0, 12);
  v.innerHTML = `${avisoPrazo}<div class="grid g3"><div class="card span2"><div class="card-h"><button class="btn sm icon" data-m="-1">${I.left}</button><h3 style="min-width:150px;text-align:center;text-transform:capitalize">${first.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h3><button class="btn sm icon" data-m="1">${I.right}</button><button class="btn ghost sm" data-m="0">Hoje</button><span class="sp"></span><span class="pill brand">Audiência</span><span class="pill bad">Prazo</span><span class="pill info hide-m">Outros</span></div>
  <div class="cal">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(x => `<div class="h">${x}</div>`).join('')}${cells}</div></div>
  <div class="card"><div class="card-h"><h3>Neste período</h3></div><div class="tw">${prox.length ? eventosTable(prox) : empty('cal', 'Sem compromissos', 'Clique em um dia para agendar.')}</div></div></div>`;
  $$('[data-m]').forEach(b => b.onclick = () => { const n = b.dataset.m === '0' ? new Date() : new Date(y, mo + Number(b.dataset.m), 1); sessionStorage.setItem('mesag', `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`); route(); });
  $$('[data-dia]').forEach(c => c.onclick = e => { const ev = e.target.closest('[data-ev]'); if (ev) return ACT.editEvento({ id: ev.dataset.ev }); ACT.novoEvento({ data: c.dataset.dia + 'T09:00' }); });
};

// ------------------------------------------------------------ TAREFAS
async function tarefaFields() {
  return [{ name: 'titulo', label: 'Título', required: true, full: true }, { name: 'descricao', label: 'Descrição', type: 'textarea', full: true, rows: 3 },
    { name: 'responsavel_id', label: 'Responsável', type: 'select', options: await optUsr() }, { name: 'processo_id', label: 'Processo vinculado', type: 'select', options: await optProc() },
    { name: 'prioridade', label: 'Prioridade', type: 'select', options: ['Alta', 'Média', 'Baixa'], empty: false, default: 'Média' }, { name: 'vencimento', label: 'Vencimento', type: 'date' },
    { name: 'status', label: 'Status', type: 'select', options: ['A fazer', 'Em andamento', 'Concluída'], empty: false, default: 'A fazer' }];
}
ACT.novaTarefa = async ({ proc } = {}) => formModal({ title: 'Nova tarefa', fields: await tarefaFields(), values: { processo_id: proc, responsavel_id: state.me.id }, onSubmit: async b => { await api('/api/tarefas', { method: 'POST', body: b }); toast('Tarefa criada.'); route(); atualizarBadges(); } });
ACT.editTarefa = async ({ id }) => {
  const t = (await api('/api/tarefas')).find(x => String(x.id) === String(id));
  formModal({
    title: 'Editar tarefa', fields: await tarefaFields(), values: { ...t, vencimento: isoDate(t.vencimento) },
    top: t.concluida_em ? `<div class="notice info">${I.check}<div>Concluída em ${dth(t.concluida_em)} por ${esc(t.concluida_por_nome || '—')}</div></div>` : '',
    extraFoot: `<button class="btn danger" id="deltar" style="margin-right:auto">Excluir</button>`,
    onSubmit: async b => { await api(`/api/tarefas/${id}`, { method: 'PUT', body: b }); toast('Salvo.'); route(); atualizarBadges(); },
  });
  $('#deltar').onclick = tryRun(async () => { if (await confirmar('Excluir esta tarefa?', 'Excluir')) { await api(`/api/tarefas/${id}`, { method: 'DELETE' }); $$('.ovl').forEach(o => o.remove()); route(); } });
};
ACT.moverTarefa = async ({ id, st }) => {
  const t = (await api('/api/tarefas')).find(x => String(x.id) === String(id));
  await api(`/api/tarefas/${id}`, { method: 'PUT', body: { ...t, vencimento: isoDate(t.vencimento), status: st } });
  route(); atualizarBadges();
};
ROUTES.tarefas = async v => {
  setTitle('Tarefas', `<button class="btn primary sm" data-act="novaTarefa">${I.plus} Nova tarefa</button>`);
  const ts = await api('/api/tarefas');
  const hj = hoje();
  const col = st => {
    const l = ts.filter(t => t.status === st);
    return `<div class="card"><div class="card-h"><h3>${st}</h3><span class="pill">${l.length}</span></div><div class="card-b" style="display:grid;gap:10px;min-height:120px">${l.map(t => {
      const atras = t.status !== 'Concluída' && t.vencimento && isoDate(t.vencimento) < hj;
      return `<div class="card" style="padding:12px;box-shadow:none;cursor:pointer;${atras ? 'border-color:var(--bad)' : ''}" data-act="editTarefa" data-id="${t.id}">
      <div style="display:flex;gap:8px;align-items:flex-start"><b style="flex:1;${t.status === 'Concluída' ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(t.titulo)}</b>${pillStatus(t.prioridade)}</div>
      ${t.processo ? `<div class="faint small" style="margin-top:4px">${esc(t.processo)}</div>` : ''}
      <div style="display:flex;align-items:center;gap:8px;margin-top:10px"><span class="small ${atras ? '' : 'muted'}" style="${atras ? 'color:var(--bad);font-weight:600' : ''}">${t.vencimento ? (atras ? 'Atrasada · ' : '') + dt(t.vencimento) : 'Sem prazo'}</span><span style="flex:1"></span>${t.responsavel ? `<div class="avatar" style="width:24px;height:24px;font-size:10px" title="${esc(t.responsavel)}">${esc(ini(t.responsavel))}</div>` : ''}</div>
      ${t.status === 'Concluída' ? `<div class="faint small" style="margin-top:6px">✓ ${dth(t.concluida_em)} · ${esc(t.concluida_por_nome || '')}</div>` : `<div style="margin-top:10px;display:flex;gap:6px">${st === 'A fazer' ? `<button class="btn sm" data-act="moverTarefa" data-id="${t.id}" data-st="Em andamento">Iniciar</button>` : ''}<button class="btn sm" data-act="moverTarefa" data-id="${t.id}" data-st="Concluída">${I.check} Concluir</button></div>`}</div>`;
    }).join('') || '<div class="faint small" style="text-align:center;padding:20px">Vazio</div>'}</div></div>`;
  };
  v.innerHTML = `<div class="grid g3">${col('A fazer')}${col('Em andamento')}${col('Concluída')}</div>`;
};

// ------------------------------------------------------------ MENSAGENS
ROUTES.mensagens = async (v, id) => {
  setTitle('Mensagens');
  const conv = await api('/api/mensagens');
  const sel = id || (conv[0] && conv[0].cliente_id);
  v.innerHTML = `<div class="grid g3"><div class="card"><div class="card-h"><h3>Conversas</h3></div><div class="card-b" style="padding-top:4px">${conv.length ? conv.map(c => `<a class="list-item" href="#/mensagens/${c.cliente_id}" style="${String(c.cliente_id) === String(sel) ? 'color:var(--brand)' : ''}"><div class="avatar" style="width:32px;height:32px;font-size:11px">${esc(ini(c.nome))}</div><div style="flex:1;min-width:0"><b>${esc(c.nome)}</b><div class="faint small" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.ultima_texto)}</div></div>${c.nao_lidas ? `<span class="badge">${c.nao_lidas}</span>` : ''}</a>`).join('') : empty('chat', 'Nenhuma conversa', 'Mensagens do portal do cliente e do WhatsApp aparecem aqui.')}</div></div>
  <div class="span2" id="cv"></div></div>`;
  if (sel) { const d = await api(`/api/clientes/${sel}/ficha`); $('#cv').innerHTML = chatCard(d.mensagens, sel).replace('<h3>Conversa</h3>', `<h3><a href="#/clientes/${sel}">${esc(d.cliente.nome)}</a></h3>`); bindChat(); atualizarBadges(); }
};

// ------------------------------------------------------------ ASSISTENTE
ROUTES.assistente = async v => {
  setTitle('Assistente jurídico');
  const tab = sessionStorage.getItem('tabas') || 'gerar';
  v.innerHTML = `<div class="notice brand">${I.shield}<div>A IA <b>não inventa</b> leis, jurisprudência, decisões ou dados processuais: campos ausentes aparecem como [PREENCHER] e fundamentos como [VERIFICAR]. <b>Todo documento é rascunho até a aprovação do advogado.</b></div></div>
  <div class="tabs" id="tb">${[['gerar', 'Gerar a partir de modelo'], ['ia', 'Rascunho com IA'], ['rascunhos', 'Rascunhos'], ['modelos', 'Modelos'], ['checklist', 'Documentos necessários']].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="tc"></div>`;
  const T = {
    gerar: async () => {
      const ms = (await api('/api/modelos')).filter(m => m.aprovado);
      const [clis, procs, cts] = await Promise.all([optCli(), optProc(), look('contratos', true)]);
      $('#tc').innerHTML = ms.length ? `<div class="card"><div class="card-b"><form id="gf" class="form-grid">
        ${fieldHTML({ name: 'modelo_id', label: 'Modelo aprovado', type: 'select', options: ms.map(m => [m.id, `${m.tipo} — ${m.nome}`]), required: true, empty: 'Selecione', full: true })}
        ${fieldHTML({ name: 'cliente_id', label: 'Cliente', type: 'select', options: clis })}${fieldHTML({ name: 'processo_id', label: 'Processo', type: 'select', options: procs })}
        ${fieldHTML({ name: 'contrato_id', label: 'Contrato de honorários (para contratos)', type: 'select', options: cts.map(c => [c.id, `${c.cliente} — ${c.descricao} (${brl(c.valor_total)})`]), full: true })}
        <div class="full" id="campos"></div><div class="full"><button class="btn primary">${I.spark} Gerar documento</button></div></form></div></div>`
        : empty('file', 'Nenhum modelo aprovado', 'Revise e aprove os modelos na aba "Modelos" antes de gerar documentos.');
      const f = $('#gf'); if (!f) return;
      f.modelo_id.onchange = () => { const m = ms.find(x => String(x.id) === f.modelo_id.value); $('#campos').innerHTML = m && m.campos.length ? `<div class="form-grid">${m.campos.map(c => fieldHTML({ name: 'campo_' + c, label: c.replace(/_/g, ' ').replace(/^./, s => s.toUpperCase()), type: /fatos|orienta|assunto|passos/.test(c) ? 'textarea' : 'text', full: /fatos|orienta|assunto|passos|objeto/.test(c), rows: 3 })).join('')}</div>` : ''; };
      f.onsubmit = tryRun(async e => {
        e.preventDefault(); if (!f.reportValidity()) return;
        const b = readForm(f); const campos = {};
        Object.keys(b).filter(k => k.startsWith('campo_')).forEach(k => { campos[k.slice(6)] = b[k]; delete b[k]; });
        const r = await api('/api/assistente/gerar', { method: 'POST', body: { ...b, campos } });
        abrirRascunho(r.id, r.pendencias);
      });
    },
    ia: async () => {
      if (!state.ia) { $('#tc').innerHTML = `<div class="card"><div class="card-b">${empty('spark', 'IA generativa não configurada', 'Para elaborar rascunhos de petições e notificações com IA, defina a variável GEMINI_API_KEY (gratuita, criada em aistudio.google.com) no servidor (Render → Environment). Os modelos aprovados continuam funcionando sem ela.')}</div></div>`; return; }
      const [clis, procs] = await Promise.all([optCli(), optProc()]);
      $('#tc').innerHTML = `<div class="card"><div class="card-b"><form id="iaf" class="form-grid">
        ${fieldHTML({ name: 'tipo', label: 'Tipo de documento', type: 'select', options: ['Petição inicial', 'Contestação', 'Manifestação', 'Recurso', 'Notificação extrajudicial', 'Parecer', 'Relatório ao cliente', 'Outro'], empty: false })}
        ${fieldHTML({ name: 'processo_id', label: 'Processo', type: 'select', options: procs })}${fieldHTML({ name: 'cliente_id', label: 'Cliente', type: 'select', options: clis, full: true })}
        ${fieldHTML({ name: 'instrucoes', label: 'Instruções e fatos (a IA usa apenas o que estiver aqui e nos dados do sistema)', type: 'textarea', required: true, full: true, rows: 7 })}
        <div class="full"><button class="btn primary">${I.spark} Elaborar rascunho</button></div></form></div></div>`;
      $('#iaf').onsubmit = tryRun(async e => {
        e.preventDefault(); const b = $('#iaf button'); b.disabled = true; b.innerHTML = '<span class="spin"></span> Elaborando…';
        try { const r = await api('/api/assistente/ia', { method: 'POST', body: readForm(e.target) }); abrirRascunho(r.id); } finally { b.disabled = false; b.innerHTML = I.spark + ' Elaborar rascunho'; }
      });
    },
    rascunhos: async () => {
      const rs = await api('/api/rascunhos');
      $('#tc').innerHTML = `<div class="card"><div class="tw">${rs.length ? `<table class="t"><thead><tr><th>Documento</th><th class="hide-m">Origem</th><th>Status</th><th>Criado</th></tr></thead><tbody>${rs.map(r => `<tr class="click" data-act="abrirRascunho" data-id="${r.id}"><td><b>${esc(r.titulo)}</b></td><td class="hide-m"><span class="pill ${r.origem === 'ia' ? 'brand' : ''}">${r.origem === 'ia' ? 'IA' : 'Modelo'}</span></td><td>${r.aprovado_por ? `<span class="pill ok">Aprovado · ${esc(r.aprovado_por_nome)}</span>` : '<span class="pill warn">Aguardando revisão</span>'}</td><td class="small muted">${dth(r.criado_em)}</td></tr>`).join('')}</tbody></table>` : empty('file', 'Nenhum rascunho', 'Documentos gerados ficam aqui até a aprovação.')}</div></div>`;
    },
    modelos: async () => {
      const ms = await api('/api/modelos');
      $('#tc').innerHTML = `<div class="toolbar"><span class="muted small">Use variáveis como {{cliente.nome}}, {{cliente.cpf_cnpj}}, {{processo.numero}}, {{advogado.nome}}, {{advogado.oab}}, {{data_hoje}}, {{cidade}} e campos livres {{campo.nome_do_campo}}.</span><span class="sp"></span><button class="btn primary sm" data-act="editModelo">${I.plus} Novo modelo</button></div>
      <div class="card"><div class="tw"><table class="t"><tbody>${ms.map(m => `<tr><td><b>${esc(m.nome)}</b><div class="faint small">${esc(m.tipo)}</div></td><td>${m.aprovado ? '<span class="pill ok">Aprovado</span>' : '<span class="pill warn">Aguardando aprovação</span>'}</td><td class="num" style="white-space:nowrap"><button class="btn sm" data-act="editModelo" data-id="${m.id}">Revisar / editar</button> ${['admin', 'advogado'].includes(state.me.perfil) ? `<button class="btn sm ${m.aprovado ? '' : 'primary'}" data-act="aprovarModelo" data-id="${m.id}" data-ap="${m.aprovado ? 0 : 1}">${m.aprovado ? 'Revogar' : 'Aprovar'}</button>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
      state._modelos = ms;
    },
    checklist: async () => {
      $('#tc').innerHTML = `<div class="card"><div class="card-b"><div class="field"><label class="f">Tipo de ação / procedimento</label><select class="input" id="tp" style="max-width:360px">${['Cível (geral)', 'Trabalhista', 'Previdenciário', 'Família', 'Consumidor'].map(x => `<option>${x}</option>`).join('')}</select></div><div id="ck"></div>
      <div class="notice info" style="margin-top:16px">${I.info}<div>Pesquisa jurídica em bases oficiais (jurisprudência e legislação) depende de integração com um provedor de dados; não está ativa nesta instalação. O sistema não exibe resultados sem fonte verificável.</div></div></div></div>`;
      const go = async () => { const r = await api('/api/assistente/documentos-necessarios?tipo=' + encodeURIComponent($('#tp').value)); $('#ck').innerHTML = r.map(x => `<div class="list-item"><span class="dot"></span><div><b>${esc(x.descricao)}</b><div class="faint small">${esc(x.categoria)}</div></div></div>`).join(''); };
      $('#tp').onchange = go; go();
    },
  };
  const show = k => { sessionStorage.setItem('tabas', k); $$('#tb button').forEach(b => b.classList.toggle('on', b.dataset.t === k)); $('#tc').innerHTML = '<div style="padding:40px;text-align:center"><span class="spin"></span></div>'; tryRun(T[k])(); };
  $$('#tb button').forEach(b => b.onclick = () => show(b.dataset.t));
  show(T[tab] ? tab : 'gerar');
};
ACT.abrirRascunho = ({ id }) => abrirRascunho(id);
async function abrirRascunho(id, pend) {
  const r = (await api('/api/rascunhos')).find(x => String(x.id) === String(id));
  const m = modal({
    title: r.titulo, wide: true,
    body: `${r.aprovado_por ? `<div class="notice info">${I.check}<div>Aprovado por ${esc(r.aprovado_por_nome)}. Editar o texto exige nova aprovação.</div></div>` : `<div class="notice">${I.alert}<div><b>Rascunho — revisão obrigatória.</b> ${pend ? `Há ${pend} campo(s) [PREENCHER]. ` : ''}Revise o conteúdo, preencha pendências e confira qualquer fundamento marcado com [VERIFICAR].</div></div>`}
      <textarea class="input" id="rtx" style="min-height:52vh;font-family:inherit;line-height:1.65">${esc(r.conteudo)}</textarea>`,
    foot: `<button class="btn danger" data-a="del" style="margin-right:auto">Excluir</button><button class="btn" data-a="copy">Copiar</button><button class="btn" data-a="print">Imprimir / PDF</button><button class="btn" data-a="save">Salvar edição</button>${['admin', 'advogado'].includes(state.me.perfil) ? `<button class="btn primary" data-a="ok">${I.check} Aprovar</button>` : ''}`,
  });
  const txt = () => $('#rtx', m).value;
  $('[data-a=copy]', m).onclick = () => { navigator.clipboard.writeText(txt()); toast('Copiado.'); };
  $('[data-a=print]', m).onclick = () => { const w = window.open('', '_blank'); w.document.write(`<html><head><title>${esc(r.titulo)}</title><style>body{font-family:Georgia,serif;max-width:760px;margin:50px auto;line-height:1.8;white-space:pre-wrap;font-size:15px}</style></head><body>${esc(txt())}</body></html>`); w.document.close(); w.print(); };
  $('[data-a=save]', m).onclick = tryRun(async () => { await api(`/api/rascunhos/${id}`, { method: 'PUT', body: { conteudo: txt(), titulo: r.titulo } }); toast('Rascunho salvo.'); });
  const ok = $('[data-a=ok]', m); if (ok) ok.onclick = tryRun(async () => { await api(`/api/rascunhos/${id}`, { method: 'PUT', body: { conteudo: txt(), titulo: r.titulo } }); await api(`/api/rascunhos/${id}/aprovar`, { method: 'POST' }); toast('Documento aprovado.'); m.close(); sessionStorage.setItem('tabas', 'rascunhos'); route(); });
  $('[data-a=del]', m).onclick = tryRun(async () => { await api(`/api/rascunhos/${id}`, { method: 'DELETE' }); m.close(); toast('Excluído.'); route(); });
}
ACT.editModelo = ({ id }) => {
  const m0 = (state._modelos || []).find(x => String(x.id) === String(id)) || {};
  formModal({
    title: id ? 'Revisar modelo' : 'Novo modelo', wide: true, values: m0,
    top: id ? `<div class="notice info">${I.info}<div>Ao salvar alterações, o modelo volta para "aguardando aprovação".</div></div>` : '',
    fields: [{ name: 'tipo', label: 'Tipo', type: 'select', options: ['Procuração', 'Contrato', 'Notificação extrajudicial', 'Petição', 'Relatório de atendimento', 'Declaração', 'Outro'], empty: false }, { name: 'nome', label: 'Nome', required: true },
      { name: 'conteudo', label: 'Conteúdo', type: 'textarea', required: true, full: true, rows: 18 }],
    extraFoot: id ? `<button class="btn danger" id="delmod" style="margin-right:auto">Excluir</button>` : '',
    onSubmit: async b => { await api(id ? `/api/modelos/${id}` : '/api/modelos', { method: id ? 'PUT' : 'POST', body: b }); toast('Modelo salvo.'); route(); },
  });
  const d = $('#delmod'); if (d) d.onclick = tryRun(async () => { if (await confirmar('Excluir este modelo?', 'Excluir')) { await api(`/api/modelos/${id}`, { method: 'DELETE' }); $$('.ovl').forEach(o => o.remove()); route(); } });
};
ACT.aprovarModelo = async ({ id, ap }) => { await api(`/api/modelos/${id}/aprovar`, { method: 'POST', body: { aprovado: ap === '1' } }); toast(ap === '1' ? 'Modelo aprovado para uso.' : 'Aprovação revogada.'); route(); };

// ------------------------------------------------------------ WHATSAPP
ACT.wppEnviar = async ({ tipo, id }) => {
  const s = await api(`/api/whatsapp/sugestao?tipo=${tipo}&id=${id}`);
  formModal({
    title: 'Enviar mensagem pelo WhatsApp', submit: 'Enviar agora', values: { texto: s.texto },
    top: `<div class="notice info">${I.info}<div>Revise o texto. Nada é enviado automaticamente: o envio depende da configuração e autorização do administrador na tela WhatsApp.</div></div>`,
    fields: [{ name: 'texto', label: 'Mensagem', type: 'textarea', rows: 6, full: true, required: true }],
    onSubmit: async b => { await api('/api/whatsapp/enviar', { method: 'POST', body: { cliente_id: s.cliente_id, texto: b.texto, motivo: tipo } }); toast('Mensagem enviada.'); },
  });
};
ROUTES.whatsapp = async v => {
  setTitle('WhatsApp Business');
  const [c, envios] = await Promise.all([api('/api/whatsapp/config'), api('/api/whatsapp/envios')]);
  v.innerHTML = `<div class="notice ${c.configurado && c.ativo ? 'info' : ''}">${I.info}<div>${c.configurado && c.ativo ? 'Integração ativa. Envios acontecem somente pelos botões de lembrete e apenas para os tipos autorizados abaixo.' : '<b>Depende de credenciais.</b> Esta integração usa a WhatsApp Business Cloud API (Meta). Crie um app em developers.facebook.com, adicione o produto WhatsApp e informe abaixo o Phone Number ID e um token de acesso permanente.'}</div></div>
  <div class="grid g2"><div class="card"><div class="card-h"><h3>Configuração</h3>${c.configurado ? (c.ativo ? '<span class="pill ok">Ativo</span>' : '<span class="pill warn">Desativado</span>') : '<span class="pill">Não configurado</span>'}</div><div class="card-b"><form id="wf">
    ${fieldHTML({ name: 'phone_number_id', label: 'Phone Number ID' }, c.phone_number_id)}
    ${fieldHTML({ name: 'token', label: c.token_definido ? 'Token de acesso (definido — preencha só para trocar)' : 'Token de acesso', type: 'password', help: 'Guardado com criptografia AES-256.' })}
    ${fieldHTML({ name: 'verify_token', label: 'Verify token do webhook' }, c.verify_token)}
    ${fieldHTML({ name: 'ativo', label: 'Integração ativada', type: 'checkbox' }, c.ativo)}
    <div class="nav-sec" style="padding-left:0">Envios autorizados (sempre com revisão manual)</div>
    ${fieldHTML({ name: 'lembrete_audiencia', label: 'Avisos de audiências e compromissos', type: 'checkbox' }, c.lembrete_audiencia)}
    ${fieldHTML({ name: 'lembrete_pagamento', label: 'Lembretes de pagamento', type: 'checkbox' }, c.lembrete_pagamento)}
    ${fieldHTML({ name: 'lembrete_documentos', label: 'Lembretes de documentos pendentes', type: 'checkbox' }, c.lembrete_documentos)}
    ${fieldHTML({ name: 'atendimento_ia', label: 'Resposta automática ao receber mensagens/documentos (IA se configurada)', type: 'checkbox' }, c.atendimento_ia)}
    <button class="btn primary">Salvar configuração</button></form></div></div>
  <div class="card"><div class="card-h"><h3>Webhook (recebimento)</h3></div><div class="card-b">
    <p class="muted small" style="margin-top:0;line-height:1.6">No painel da Meta → WhatsApp → Configuração → Webhook, use a URL e o verify token abaixo e assine o campo <b>messages</b>. Documentos e fotos recebidos são vinculados ao cliente pelo número de telefone e ficam em <b>Documentos → Aguardando conferência</b>.</p>
    <label class="f">URL de callback</label><input class="input" readonly value="${esc(c.webhook_url)}" data-sel>
    <div style="margin-top:12px">${c.assinatura_verificada ? '<span class="pill ok">Assinatura da Meta verificada</span>' : '<span class="pill warn">Defina WHATSAPP_APP_SECRET no servidor para validar a assinatura</span>'}</div></div></div></div>
  <div class="card" style="margin-top:16px"><div class="card-h"><h3>Histórico de envios</h3></div><div class="tw">${envios.length ? `<table class="t"><tbody>${envios.map(e => `<tr><td style="width:150px" class="small">${dth(e.criado_em)}</td><td><b>${esc(e.cliente || e.telefone)}</b><div class="muted small">${esc(e.texto)}</div></td><td>${e.status === 'enviado' ? '<span class="pill ok">Enviado</span>' : '<span class="pill bad">Falhou</span>'}</td></tr>`).join('')}</tbody></table>` : empty('wpp', 'Nenhum envio', 'Os envios feitos pelo sistema ficam registrados aqui.')}</div></div>`;
  $('#wf').onsubmit = tryRun(async e => { e.preventDefault(); await api('/api/whatsapp/config', { method: 'PUT', body: readForm(e.target) }); toast('Configuração salva.'); route(); });
};

// ------------------------------------------------------------ CONFIGURAÇÕES
ROUTES.configuracoes = async v => {
  setTitle('Configurações');
  const adm = state.me.perfil === 'admin';
  const [escr, users, aud] = await Promise.all([api('/api/escritorio'), look('usuarios', true), adm ? api('/api/auditoria') : []]);
  v.innerHTML = `<div class="grid g2">
    <div class="card"><div class="card-h"><h3>Escritório</h3></div><div class="card-b"><form id="ef">${fieldHTML({ name: 'nome', label: 'Nome do escritório', required: true }, escr.nome)}${fieldHTML({ name: 'cidade', label: 'Cidade (usada em documentos e recibos)' }, escr.cidade)}${adm ? '<button class="btn primary">Salvar</button>' : ''}</form></div></div>
    <div class="card"><div class="card-h"><h3>Minha conta</h3></div><div class="card-b"><form id="sf">${fieldHTML({ name: 'atual', label: 'Senha atual', type: 'password', required: true, auto: 'current-password' })}${fieldHTML({ name: 'nova', label: 'Nova senha', type: 'password', required: true, help: '8+ caracteres, com letras e números.', auto: 'new-password' })}<button class="btn primary">Alterar senha</button></form>
      <div style="margin-top:18px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-act="tema">${I.moon} Alternar tema claro/escuro</button>${adm ? `<a class="btn" href="/api/backup">${I.upload} Baixar backup completo (JSON)</a><button class="btn" data-act="testarIA">${I.spark} Testar IA</button>` : ''}</div></div></div>
  </div>
  <div class="card" style="margin-top:16px"><div class="card-h"><h3>Equipe e permissões</h3><span class="sp"></span>${adm ? `<button class="btn primary sm" data-act="usuario">${I.plus} Novo usuário</button>` : ''}</div><div class="tw"><table class="t"><thead><tr><th>Nome</th><th class="hide-m">E-mail</th><th class="hide-m">OAB</th><th>Perfil</th><th>Status</th><th></th></tr></thead><tbody>${users.map(u => `<tr><td><b>${esc(u.nome)}</b></td><td class="hide-m muted">${esc(u.email)}</td><td class="hide-m">${esc(u.oab || '—')}</td><td><span class="pill brand" style="text-transform:capitalize">${esc(u.perfil)}</span></td><td>${!u.ativo ? '<span class="pill">Inativo</span>' : u.senha_pendente ? '<span class="pill warn">Aguardando 1º acesso</span>' : '<span class="pill ok">Ativo</span>'}</td><td class="num">${adm ? `<button class="btn ghost sm" data-act="usuario" data-id="${u.id}">Editar</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
  <div class="card-b faint small" style="border-top:1px solid var(--line-2)"><b>Admin:</b> tudo, incluindo usuários, WhatsApp, auditoria e backup · <b>Advogado:</b> operação completa, aprova modelos, documentos e valida prazos · <b>Assistente:</b> operação sem financeiro e sem exclusões sensíveis · <b>Financeiro:</b> honorários e operação básica.</div></div>
  ${adm ? `<div class="card" style="margin-top:16px"><div class="card-h"><h3>Registro de atividades</h3><span class="sp"></span><span class="faint small">últimos 300 eventos</span></div><div class="tw" style="max-height:420px;overflow:auto"><table class="t"><tbody>${aud.map(a => `<tr><td class="small muted" style="width:150px">${dth(a.em)}</td><td class="small">${esc(a.ator)}</td><td><span class="pill">${esc(a.acao)}</span></td><td class="small muted">${esc(a.entidade || '')} ${esc(a.entidade_id || '')}</td><td class="small faint hide-m">${esc(a.ip || '')}</td></tr>`).join('')}</tbody></table></div></div>` : ''}`;
  $('#ef').onsubmit = tryRun(async e => { e.preventDefault(); await api('/api/escritorio', { method: 'PUT', body: readForm(e.target) }); state.esc = readForm(e.target); toast('Salvo.'); });
  $('#sf').onsubmit = tryRun(async e => { e.preventDefault(); await api('/api/auth/senha', { method: 'POST', body: readForm(e.target) }); e.target.reset(); toast('Senha alterada.'); });
};
ACT.testarIA = async () => {
  const m = modal({ title: 'Teste da IA', body: '<div style="text-align:center;padding:24px"><span class="spin"></span></div>' });
  const r = await api('/api/ia/teste');
  $('.modal-b', m).innerHTML = r.ok ? `<div class="notice info">${I.check}<div>IA funcionando (${esc(r.provedor)}).</div></div><pre class="doc">${esc(r.resposta)}</pre>` : `<div class="notice">${I.alert}<div>${esc(r.mensagem)}</div></div>`;
};
ACT.usuario = ({ id }) => {
  const u = (state.cache.usuarios || []).find(x => String(x.id) === String(id));
  formModal({
    title: u ? 'Editar usuário' : 'Novo usuário', values: u || { perfil: 'advogado', ativo: true },
    fields: [{ name: 'nome', label: 'Nome', required: true, full: true }, ...(u ? [] : [{ name: 'email', label: 'E-mail (login)', type: 'email', required: true, full: true }]),
      { name: 'oab', label: 'OAB (UF + número)', ph: 'MG 123456' }, { name: 'perfil', label: 'Perfil', type: 'select', options: [['admin', 'Administrador'], ['advogado', 'Advogado'], ['assistente', 'Assistente'], ['financeiro', 'Financeiro']], empty: false },
      { name: 'senha', label: u ? 'Nova senha (opcional)' : 'Senha inicial (opcional)', type: 'text', full: true, help: u ? '8+ caracteres, com letras e números.' : 'Deixe em branco para a pessoa criar a própria senha no primeiro acesso.' },
      ...(u ? [{ name: 'redefinir', label: 'Pedir que crie uma nova senha no próximo acesso', type: 'checkbox', full: true }, { name: 'ativo', label: 'Usuário ativo', type: 'checkbox', full: true }] : [])],
    onSubmit: async b => { await api(u ? `/api/usuarios/${u.id}` : '/api/usuarios', { method: u ? 'PUT' : 'POST', body: b }); bust('usuarios'); toast('Usuário salvo.'); route(); },
  });
};

// ------------------------------------------------------------ PORTAL DO CLIENTE
async function viewPortal() {
  const d = await api('/api/portal/resumo');
  const tab = sessionStorage.getItem('tabpt') || 'processos';
  $('#app').innerHTML = `<div style="min-height:100%">
    <header class="top" style="padding:0 max(20px,calc((100% - 1100px)/2))"><img src="/logo.svg" alt="NCS" style="width:56px"><div style="margin-left:6px"><b>Portal do Cliente</b><div class="faint small">${esc(d.escritorio)}</div></div><div class="sp"></div><span class="hide-m muted small">${esc(d.cliente)}</span><button class="btn ghost icon" data-act="tema">${document.documentElement.dataset.theme === 'dark' ? I.sun : I.moon}</button><button class="btn ghost icon" data-act="sair" title="Sair">${I.out}</button></header>
    <main class="content" style="max-width:1100px">
      <h2 style="letter-spacing:-.02em;margin:4px 0 4px">Olá, ${esc(d.cliente.split(' ')[0])}</h2><p class="muted" style="margin:0 0 20px">Acompanhe seus processos, documentos e pagamentos.</p>
      <div class="tabs" id="tb">${[['processos', 'Meus processos'], ['documentos', 'Documentos'], ['pagamentos', 'Pagamentos'], ['agenda', 'Compromissos'], ['mensagens', 'Mensagens'], ['solicitacoes', `Solicitações${d.solicitacoes.filter(s => s.status === 'Pendente').length ? ` (${d.solicitacoes.filter(s => s.status === 'Pendente').length})` : ''}`]].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="tc"></div></main>${CREDITO}</div>`;
  const T = {
    processos: () => d.processos.length ? d.processos.map(p => `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3>${esc(p.numero)}</h3>${pillStatus(p.status)}</div><div class="card-b"><div class="muted small" style="margin-bottom:14px">${esc(p.tipo_acao || '')} ${p.vara ? '· ' + esc(p.vara) : ''} ${p.comarca ? '· ' + esc(p.comarca) : ''}</div>${p.movimentacoes.length ? `<div class="timeline">${p.movimentacoes.map(m => `<div class="tl"><div class="d">${dt(m.data)}</div><div style="white-space:pre-wrap">${esc(m.descricao)}</div></div>`).join('')}</div>` : '<div class="faint small">Nenhuma atualização disponível ainda.</div>'}</div></div>`).join('') : `<div class="card">${empty('scale', 'Nenhum processo', 'Seus processos aparecerão aqui.')}</div>`,
    documentos: () => `<div class="card" style="margin-bottom:14px"><div class="card-h"><h3>Enviar documento</h3></div><div class="card-b"><form id="pf" style="display:grid;gap:10px"><input type="file" name="arquivo" class="input" style="padding:7px" required accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx"><input class="input" name="observacao" placeholder="Observação (opcional)"><div><button class="btn primary">${I.upload} Enviar ao escritório</button></div></form></div></div>
      <div class="card"><div class="tw">${d.documentos.length ? `<table class="t"><tbody>${d.documentos.map(x => `<tr><td><a href="/api/portal/documentos/${x.id}/arquivo" style="font-weight:600">${esc(x.nome)}</a><div class="faint small">${dt(x.criado_em)} · ${x.origem === 'portal' ? 'enviado por você' : 'disponibilizado pelo escritório'}</div></td><td>${x.origem === 'portal' ? pillStatus(x.status) : ''}</td></tr>`).join('')}</tbody></table>` : empty('file', 'Nenhum documento', 'Documentos compartilhados pelo escritório aparecem aqui.')}</div></div>`,
    pagamentos: () => `<div class="card"><div class="tw">${d.parcelas.length ? `<table class="t"><thead><tr><th>Descrição</th><th>Parcela</th><th>Vencimento</th><th class="num">Valor</th><th>Situação</th></tr></thead><tbody>${d.parcelas.map(p => `<tr><td>${esc(p.descricao)}</td><td>${p.numero}/${p.num_parcelas}</td><td>${dt(p.vencimento)}</td><td class="num">${brl(p.valor)}</td><td>${p.pago_em ? `<span class="pill ok">Pago</span> <a class="btn ghost sm" target="_blank" href="/api/portal/recibo/${p.id}">Recibo</a>` : isoDate(p.vencimento) < hoje() ? '<span class="pill bad">Em atraso</span>' : '<span class="pill warn">Em aberto</span>'}</td></tr>`).join('')}</tbody></table>` : empty('money', 'Nenhum pagamento', 'Sem parcelas registradas.')}</div></div>`,
    agenda: () => `<div class="card"><div class="tw">${d.eventos.length ? `<table class="t"><tbody>${d.eventos.map(e => `<tr><td style="width:170px">${dth(e.inicio)}</td><td><b>${esc(e.titulo)}</b><div class="faint small">${esc(e.tipo)}${e.local ? ' · ' + esc(e.local) : ''}</div></td></tr>`).join('')}</tbody></table>` : empty('cal', 'Sem compromissos', 'Audiências e reuniões agendadas aparecerão aqui.')}</div></div>`,
    mensagens: () => `<div class="card"><div class="card-b"><div class="chat" id="chatbox">${d.mensagens.length ? d.mensagens.map(m => `<div class="bubble ${m.autor === 'cliente' ? 'me' : 'them'}">${esc(m.texto)}<small>${dth(m.criado_em)}</small></div>`).join('') : '<div class="faint small" style="text-align:center;padding:20px">Envie sua primeira mensagem ao escritório.</div>'}</div>
      <form id="pm" style="display:flex;gap:8px;margin-top:12px"><input class="input" name="texto" required placeholder="Escreva sua mensagem"><button class="btn primary">Enviar</button></form></div></div>`,
    solicitacoes: () => `<div class="card"><div class="tw">${d.solicitacoes.length ? `<table class="t"><tbody>${d.solicitacoes.map(s => `<tr><td>${esc(s.descricao)}<div class="faint small">${dt(s.criado_em)}</div></td><td>${pillStatus(s.status)}</td></tr>`).join('')}</tbody></table>` : empty('check', 'Nada pendente', 'O escritório não solicitou documentos.')}</div></div>`,
  };
  const show = k => {
    sessionStorage.setItem('tabpt', k); $$('#tb button').forEach(b => b.classList.toggle('on', b.dataset.t === k)); $('#tc').innerHTML = T[k]();
    const pf = $('#pf'); if (pf) pf.onsubmit = tryRun(async e => { e.preventDefault(); await api('/api/portal/documentos', { method: 'POST', form: new FormData(pf) }); toast('Documento enviado ao escritório.'); viewPortal(); });
    const pm = $('#pm'); if (pm) { $('#chatbox').scrollTop = 1e6; pm.onsubmit = tryRun(async e => { e.preventDefault(); await api('/api/portal/mensagens', { method: 'POST', body: readForm(pm) }); viewPortal(); }); }
  };
  $$('#tb button').forEach(b => b.onclick = () => show(b.dataset.t));
  show(T[tab] ? tab : 'processos');
}

// ------------------------------------------------------------ BOOT
async function boot() {
  try {
    const r = await api('/api/auth/me');
    state.me = r.sessao; state.esc = r.escritorio; state.ia = r.ia_disponivel; state.cache = {};
    if (state.me.tipo === 'equipe') renderShell();
    route();
  } catch { renderLogin(); }
}
boot();
