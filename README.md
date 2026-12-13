# NCS · Advocacia Inteligente

Sistema completo de gestão para escritórios de advocacia: clientes, processos, documentos com análise automática, agenda jurídica, tarefas, honorários, assistente jurídico, WhatsApp Business e portal do cliente.

## Arquitetura

| Camada | Tecnologia |
|---|---|
| Servidor | Node.js 20+ · Express 5 (API REST) |
| Banco | PostgreSQL (tabelas criadas automaticamente na 1ª inicialização) |
| Front-end | SPA em JavaScript puro (sem build), Chart.js, OCR com Tesseract.js no navegador |
| Autenticação | Sessão JWT em cookie `httpOnly` + `SameSite`, senhas com bcrypt |
| Hospedagem | Render (web service + PostgreSQL) via `render.yaml` |

```
server.js            rotas da API, regras de negócio e inicialização
src/db.js            conexão e esquema do banco (multi-escritório)
src/security.js      criptografia AES-256-GCM, sessão, perfis, CSRF, auditoria
src/analysis.js      extração de texto (PDF), dados-chave, categoria, documentos faltantes
src/ai.js            IA generativa opcional (Anthropic) com regras anti-invenção
src/whatsapp.js      WhatsApp Business Cloud API (envio, webhook, mídia)
src/modelos.js       modelos de documentos e preenchimento de variáveis
public/              interface (index.html, app.js, app.css, logo.svg)
test/api.test.js     testes dos fluxos principais
```

### Módulos e dependências

- **Clientes** → base de processos, documentos, contratos, mensagens e portal.
- **Processos** → dependem de clientes/usuários; alimentam agenda, tarefas, documentos e honorários.
- **Documentos & IA** → "Analisar com IA" lê o arquivo (PDF/texto no servidor; imagens via OCR no navegador), extrai números CNJ, CPF/CNPJ, datas, valores, nomes, OAB e e-mails, sugere categoria, identifica cliente/processo e lista documentos faltantes. **Nada é salvo sem a conferência do advogado.** Datas extraídas podem virar prazos, sempre como *não validados*.
- **Agenda** → audiências, prazos, reuniões, consultas, retornos e compromissos internos; prazos só são marcados como validados por advogado; feed iCalendar para o Google Calendar.
- **Honorários** → contratos à vista/parcelados (parcelas exatas em centavos), pagamentos, recibos numerados, fluxo de caixa mensal/anual e inadimplência.
- **Assistente jurídico** → documentos a partir de **modelos aprovados** (procuração, contrato, notificação extrajudicial, relatório de atendimento); rascunhos com IA; resumo de processos; checklist de documentos por tipo de ação. Todo documento fica como rascunho até a aprovação de um advogado; campos ausentes viram `[PREENCHER]`.
- **Portal do cliente** → o cliente vê apenas os próprios processos (só movimentações marcadas como visíveis), documentos compartilhados, pagamentos e recibos, compromissos liberados, solicitações e mensagens; pode enviar documentos (entram como "aguardando conferência").

### Segurança e LGPD

- Isolamento por escritório em todas as consultas (inclusive nos vínculos entre registros).
- Perfis: **admin**, **advogado**, **assistente**, **financeiro**.
- CPF/CNPJ e tokens de API criptografados com AES-256-GCM (`ENCRYPTION_KEY`).
- Bloqueio de 15 min após 5 senhas erradas, limite de tentativas por IP, cabeçalhos de segurança (Helmet/CSP), verificação de origem contra CSRF.
- Registro de atividades (login, alterações, downloads, pagamentos, análises).
- LGPD: consentimento registrado, exportação dos dados do titular e anonimização.
- Backup completo do escritório em JSON (inclui arquivos) em Configurações.

## Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | sim | URL do PostgreSQL |
| `JWT_SECRET` | sim | segredo das sessões |
| `ENCRYPTION_KEY` | sim | chave de criptografia dos dados sensíveis (**não altere depois de usar**) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | não | administrador criado na 1ª inicialização. Sem `ADMIN_PASSWORD`, uma senha aleatória é gerada e mostrada uma única vez no log |
| `OFFICE_NAME` / `OFFICE_CITY` | não | dados iniciais do escritório |
| `GEMINI_API_KEY` | não | IA generativa **gratuita** do Google (chave em aistudio.google.com; `GEMINI_MODEL` opcional, padrão `gemini-flash-latest`) |
| `ANTHROPIC_API_KEY` | não | alternativa paga à IA do Google (`AI_MODEL` opcional) |
| `WHATSAPP_APP_SECRET` | não | valida a assinatura dos webhooks da Meta (recomendado) |

## Rodar localmente

```bash
npm install
DATABASE_URL=postgres://usuario:senha@localhost/advocacia JWT_SECRET=troque ENCRYPTION_KEY=troque ADMIN_PASSWORD=SuaSenha123 npm start
# http://localhost:3000
```

Testes (usam um banco separado, que é apagado a cada execução):

```bash
TEST_DATABASE_URL=postgres://usuario:senha@localhost/advocacia_teste npm test
```

## Publicar no Render

1. Envie este repositório ao GitHub.
2. No Render: **New → Blueprint**, escolha o repositório. O `render.yaml` cria o web service e o PostgreSQL, e gera `JWT_SECRET` e `ENCRYPTION_KEY`.
3. Na primeira inicialização, veja a senha do administrador nos **Logs** do serviço e troque-a em **Configurações → Minha conta**.

Plano gratuito: o serviço "dorme" após 15 min sem acesso (o primeiro acesso seguinte demora ~1 min) e o PostgreSQL gratuito do Render tem validade limitada — para uso real, migre o banco para um plano pago ou outro PostgreSQL gerenciado (basta trocar `DATABASE_URL`).

## Integrações que dependem de credenciais

| Integração | Situação | O que é necessário |
|---|---|---|
| IA generativa (resumos, petições) | estrutura pronta; sem chave usa extração automática | `GEMINI_API_KEY` (grátis) ou `ANTHROPIC_API_KEY` |
| OCR | funciona no navegador (Tesseract.js, idioma português) | nada |
| WhatsApp Business | envio, webhook, recebimento de documentos e identificação por telefone prontos | App na Meta, Phone Number ID, token permanente; cadastrar o webhook mostrado na tela WhatsApp. Mensagens fora da janela de 24h exigem modelos aprovados pela Meta |
| Google Calendar | assinatura por URL (iCalendar) pronta | nada. Sincronização bidirecional exigiria OAuth do Google |
| Pesquisa jurídica | não ativa | contrato com provedor de dados jurídicos / API oficial dos tribunais |

Nenhuma mensagem é enviada sem configuração e autorização do administrador, e cada envio é revisado manualmente.
