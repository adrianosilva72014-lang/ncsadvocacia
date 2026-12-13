const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { q } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || (() => {
  console.warn('AVISO: JWT_SECRET não definido — usando segredo temporário (sessões caem a cada reinício).');
  return crypto.randomBytes(32).toString('hex');
})();

// Chave AES-256 derivada de ENCRYPTION_KEY (dados sensíveis: CPF/CNPJ, tokens de API)
const ENC_KEY = crypto.createHash('sha256')
  .update(process.env.ENCRYPTION_KEY || JWT_SECRET)
  .digest();
if (!process.env.ENCRYPTION_KEY) console.warn('AVISO: ENCRYPTION_KEY não definido — defina em produção para não perder dados criptografados.');

function encrypt(plain) {
  if (plain === null || plain === undefined || plain === '') return null;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', ENC_KEY, iv);
  const enc = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), enc.toString('base64')].join(':');
}

function decrypt(blob) {
  if (!blob) return null;
  try {
    const [, iv, tag, data] = blob.split(':');
    const d = crypto.createDecipheriv('aes-256-gcm', ENC_KEY, Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
  } catch { return null; }
}

const COOKIE = 'ncs_sess';
const cookieOpts = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 1000 * 60 * 60 * 10,
};

function signSession(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '10h' });
}

function readSession(req) {
  const t = req.cookies && req.cookies[COOKIE];
  if (!t) return null;
  try { return jwt.verify(t, JWT_SECRET); } catch { return null; }
}

// Equipe do escritório
function requireStaff(...perfis) {
  return (req, res, next) => {
    const s = readSession(req);
    if (!s || s.tipo !== 'equipe') return res.status(401).json({ erro: 'Sessão expirada. Faça login novamente.' });
    if (perfis.length && !perfis.includes(s.perfil)) return res.status(403).json({ erro: 'Seu perfil não tem permissão para esta ação.' });
    req.user = s;
    req.esc = s.escritorio_id;
    next();
  };
}

// Cliente no portal
function requireClient(req, res, next) {
  const s = readSession(req);
  if (!s || s.tipo !== 'cliente') return res.status(401).json({ erro: 'Sessão expirada. Faça login novamente.' });
  req.cliente = s;
  req.esc = s.escritorio_id;
  next();
}

// Verifica o mesmo-site em requisições que alteram dados (proteção CSRF básica)
function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.path.startsWith('/api/webhooks/')) return next();
  const origin = req.get('origin');
  if (origin) {
    const host = req.get('x-forwarded-host') || req.get('host');
    try { if (new URL(origin).host !== host) return res.status(403).json({ erro: 'Origem inválida.' }); }
    catch { return res.status(403).json({ erro: 'Origem inválida.' }); }
  }
  next();
}

async function audit(req, acao, entidade, entidade_id) {
  try {
    const ator = req.user ? req.user.email : (req.cliente ? `cliente:${req.cliente.email}` : 'sistema');
    const tipo = req.user ? 'equipe' : (req.cliente ? 'cliente' : 'sistema');
    await q('INSERT INTO auditoria (escritorio_id, ator, ator_tipo, acao, entidade, entidade_id, ip) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [req.esc || null, ator, tipo, acao, entidade || null, entidade_id ? String(entidade_id) : null, req.ip]);
  } catch (e) { console.error('auditoria', e.message); }
}

function senhaForte(s) {
  return typeof s === 'string' && s.length >= 8 && /[A-Za-z]/.test(s) && /\d/.test(s);
}

module.exports = { encrypt, decrypt, signSession, readSession, requireStaff, requireClient, sameOrigin, audit, COOKIE, cookieOpts, senhaForte };
