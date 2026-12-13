const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.error('ERRO: defina a variável DATABASE_URL (PostgreSQL).');
  process.exit(1);
}

const ssl = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) || process.env.PGSSL === 'off'
  ? false
  : { rejectUnauthorized: false };

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl, max: 5 });

const q = (text, params) => pool.query(text, params);

const SCHEMA = `
CREATE TABLE IF NOT EXISTS escritorios (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  cidade TEXT,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  oab TEXT,
  senha_hash TEXT NOT NULL,
  perfil TEXT NOT NULL DEFAULT 'advogado' CHECK (perfil IN ('admin','advogado','assistente','financeiro')),
  ativo BOOLEAN DEFAULT true,
  tentativas INT DEFAULT 0,
  bloqueado_ate TIMESTAMPTZ,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS clientes (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  cpf_cnpj_enc TEXT,
  cpf_cnpj_final TEXT,
  telefone TEXT,
  whatsapp TEXT,
  whatsapp_digits TEXT,
  email TEXT,
  endereco TEXT,
  observacoes TEXT,
  portal_email TEXT UNIQUE,
  portal_senha_hash TEXT,
  portal_ativo BOOLEAN DEFAULT false,
  consentimento_lgpd BOOLEAN DEFAULT false,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS clientes_esc ON clientes(escritorio_id);
CREATE INDEX IF NOT EXISTS clientes_wpp ON clientes(whatsapp_digits);
CREATE TABLE IF NOT EXISTS atendimentos (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  cliente_id INT NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  data TIMESTAMPTZ DEFAULT now(),
  canal TEXT,
  descricao TEXT NOT NULL,
  usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS processos (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  numero TEXT NOT NULL,
  cliente_id INT REFERENCES clientes(id) ON DELETE SET NULL,
  tribunal TEXT,
  vara TEXT,
  comarca TEXT,
  parte_contraria TEXT,
  advogado_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
  tipo_acao TEXT,
  status TEXT DEFAULT 'Ativo',
  data_abertura DATE,
  valor_causa NUMERIC(14,2),
  observacoes TEXT,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS processos_esc ON processos(escritorio_id);
CREATE TABLE IF NOT EXISTS movimentacoes (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  processo_id INT NOT NULL REFERENCES processos(id) ON DELETE CASCADE,
  data DATE DEFAULT CURRENT_DATE,
  descricao TEXT NOT NULL,
  visivel_cliente BOOLEAN DEFAULT false,
  usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS documentos (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  cliente_id INT REFERENCES clientes(id) ON DELETE SET NULL,
  processo_id INT REFERENCES processos(id) ON DELETE SET NULL,
  nome TEXT NOT NULL,
  mime TEXT,
  tamanho INT,
  categoria TEXT DEFAULT 'Outros',
  conteudo BYTEA,
  texto_extraido TEXT,
  resumo TEXT,
  origem TEXT DEFAULT 'escritorio',
  status TEXT DEFAULT 'conferido',
  compartilhado_cliente BOOLEAN DEFAULT false,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documentos_esc ON documentos(escritorio_id);
CREATE TABLE IF NOT EXISTS contratos (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  cliente_id INT NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  processo_id INT REFERENCES processos(id) ON DELETE SET NULL,
  descricao TEXT NOT NULL,
  valor_total NUMERIC(14,2) NOT NULL,
  forma TEXT DEFAULT 'parcelado',
  num_parcelas INT DEFAULT 1,
  primeiro_vencimento DATE NOT NULL,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS parcelas (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  contrato_id INT NOT NULL REFERENCES contratos(id) ON DELETE CASCADE,
  numero INT NOT NULL,
  valor NUMERIC(14,2) NOT NULL,
  vencimento DATE NOT NULL,
  pago_em DATE,
  valor_pago NUMERIC(14,2),
  forma_pagamento TEXT,
  recibo_numero TEXT
);
CREATE TABLE IF NOT EXISTS eventos (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL DEFAULT 'Reunião',
  titulo TEXT NOT NULL,
  inicio TIMESTAMPTZ NOT NULL,
  fim TIMESTAMPTZ,
  local TEXT,
  processo_id INT REFERENCES processos(id) ON DELETE SET NULL,
  cliente_id INT REFERENCES clientes(id) ON DELETE SET NULL,
  responsavel_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
  descricao TEXT,
  lembrete_dias INT DEFAULT 2,
  prazo_validado BOOLEAN DEFAULT false,
  visivel_cliente BOOLEAN DEFAULT false,
  concluido BOOLEAN DEFAULT false,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS tarefas (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  descricao TEXT,
  responsavel_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
  processo_id INT REFERENCES processos(id) ON DELETE SET NULL,
  prioridade TEXT DEFAULT 'Média',
  vencimento DATE,
  status TEXT DEFAULT 'A fazer',
  concluida_em TIMESTAMPTZ,
  concluida_por INT REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS mensagens (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  cliente_id INT NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  autor TEXT NOT NULL CHECK (autor IN ('cliente','escritorio')),
  canal TEXT DEFAULT 'portal',
  texto TEXT NOT NULL,
  lida BOOLEAN DEFAULT false,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS solicitacoes (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  cliente_id INT NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  descricao TEXT NOT NULL,
  status TEXT DEFAULT 'Pendente',
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS modelos (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  nome TEXT NOT NULL,
  conteudo TEXT NOT NULL,
  aprovado BOOLEAN DEFAULT false,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS rascunhos (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  conteudo TEXT NOT NULL,
  origem TEXT,
  cliente_id INT REFERENCES clientes(id) ON DELETE SET NULL,
  processo_id INT REFERENCES processos(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'Rascunho - aguardando revisão',
  aprovado_por INT REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS whatsapp_config (
  escritorio_id INT PRIMARY KEY REFERENCES escritorios(id) ON DELETE CASCADE,
  phone_number_id TEXT,
  token_enc TEXT,
  verify_token TEXT,
  ativo BOOLEAN DEFAULT false,
  lembrete_audiencia BOOLEAN DEFAULT false,
  lembrete_pagamento BOOLEAN DEFAULT false,
  lembrete_documentos BOOLEAN DEFAULT false,
  atendimento_ia BOOLEAN DEFAULT false
);
CREATE TABLE IF NOT EXISTS whatsapp_envios (
  id SERIAL PRIMARY KEY,
  escritorio_id INT NOT NULL REFERENCES escritorios(id) ON DELETE CASCADE,
  cliente_id INT REFERENCES clientes(id) ON DELETE SET NULL,
  telefone TEXT,
  texto TEXT,
  status TEXT,
  resposta TEXT,
  usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS auditoria (
  id BIGSERIAL PRIMARY KEY,
  escritorio_id INT,
  ator TEXT,
  ator_tipo TEXT,
  acao TEXT NOT NULL,
  entidade TEXT,
  entidade_id TEXT,
  ip TEXT,
  em TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auditoria_esc ON auditoria(escritorio_id, em DESC);
`;

async function migrate() {
  await q(SCHEMA);
  await q('ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS senha_pendente BOOLEAN DEFAULT false');
  await q('ALTER TABLE usuarios ALTER COLUMN senha_hash DROP NOT NULL');
}

module.exports = { pool, q, migrate };
