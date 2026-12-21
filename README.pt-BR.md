<a id="readme-top"></a>

<div align="center">
  <img src="docs/assets/logo.svg" alt="Logo do Tovena" width="80" height="80" />
  <h1>Tovena</h1>
  <p><strong>Vendedor com IA multicanal para clínicas, estúdios, oficinas e escolas: widget do site, WhatsApp, voz, Telegram e DMs do Instagram, com funil, agenda e cobrança.</strong></p>
  <p><a href="README.md">English</a> · <strong>Português (BR)</strong> · <a href="README.es.md">Español</a></p>
</div>

![Página inicial do Tovena](docs/screenshots/landing.png)

| Funil de vendas | Conversas | Agenda | Conversa no celular |
|---|---|---|---|
| ![Funil de vendas](docs/screenshots/funil.png) | ![Conversas](docs/screenshots/conversas.png) | ![Agenda](docs/screenshots/agenda.png) | ![Conversa no celular](docs/screenshots/conversas-mobile.png) |

> [!IMPORTANT]
> Os dados de demonstração (Estúdio Vento) são opcionais (`npm run seed:demo`) e o seed é recusado com `TOVENA_ENV=production`. Em produção, todos os provedores (OpenRouter, SMTP/mailer, WAHA/Meta, Telegram, Instagram, voz, Stripe, Mercado Pago) vêm de variáveis de ambiente (veja `.env.example`).

## O que é
O Tovena é um SaaS multi-tenant para negócios que vivem de hora marcada, construído com **Cloudflare Workers**, **D1**, **Hono**, **Drizzle ORM**, **React 19 + Vite (TypeScript)** e uma suíte de **evals em Python (`pytest`/`ruff`)**. Toda conversa — widget do site, WhatsApp (WAHA e Meta Cloud API), Telegram, DMs do Instagram ou voz — vira um lead em um funil único (`Nova → Em conversa → Agendada → Cliente → Perdida`) com o canal de origem, caixa de conversas, agenda, relatório, exportações e cobrança do plano. A interface inteira existe em pt-BR, inglês e espanhol.

## O que não é
- Não é um chatbot irrestrito: nunca inventa preço ou desconto e passa a conversa para uma pessoa quando não há fonte no catálogo.
- Não é um ERP/CRM completo: o foco é resposta rápida, qualificação, agendamento e cobrança do plano.

## Início rápido
```bash
npm ci
npm run db:migrate:local
npm run seed:demo
npm run dev
```
Abra `http://127.0.0.1:8791`. O `seed:demo` (fixture em `tests/support/`, fora do bundle do Worker) imprime as credenciais locais do negócio fictício *Estúdio Vento*.

## Passeio pelo produto
- **Funil** — cinco etapas, busca, combobox de canal de origem com chips removíveis, gaveta do lead, "perdida" com motivo registrado e retomada em um clique, relatório e exportações CSV no menu `…`.
- **Conversas** — lista com filtro por canal, fio com fonte citada, assumir pela equipe, extração de comprovante e painel sob demanda com contexto do lead, agenda e trajetória do agente.
- **Agenda** — marcar, remarcar, cancelar (com confirmação) e concluir atendimentos; conflito de horário é recusado; cancelar o último horário futuro devolve o lead para *Em conversa*.
- **Agente** — base de conhecimento com fonte de preço, tom, horário, confiança mínima, tokens MCP (criar/revogar).
- **Canais** — liga e desliga cada canal, código do widget.
- **Cobrança** — planos, Pix, cartão 2–12× (anual), metade agora/metade depois, cancelar cobrança aberta sem apagar pagamentos, recibo emitido pelo servidor, CSV de faturas.
- **Conta** — backup JSON completo do negócio.

## O que valida
| Regra / entrada | Validação no servidor e no cliente | Cobertura de testes |
|---|---|---|
| Cadastro e login (e-mail, senha de 8+ caracteres, e-mail único) | Schemas Zod + PBKDF2-SHA256 | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Isolamento entre contas (leads, agenda, exportações, recibos, faturas) | `requireAuth` + `tenant_id` em toda consulta; 404 para recurso alheio | [tests/journey.test.ts](tests/journey.test.ts), [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| Documento do catálogo → citado na conversa → lead no funil com canal de origem | RAG + `processInboundMessage` | [tests/journey.test.ts](tests/journey.test.ts) |
| Conflito de horário, remarcar, cancelar devolve o lead a *Em conversa* | `src/appointments/service.ts` compartilhado por REST e ferramenta do agente | [tests/journey.test.ts](tests/journey.test.ts) |
| Recuperação de senha: e-mail real ou 503 visível | `src/lib/smtp.ts`, `MailerNotConfiguredError` | [tests/smtp.test.ts](tests/smtp.test.ts) |
| Pagamento só confirma pelo provedor (webhook assinado → consulta ao provedor → valor conferido → idempotente) | HMAC + `webhook_events` + reivindicação atômica da cobrança | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Cancelar cobrança aberta nunca apaga pagamento; recibo só com pagamento | `cancelOpenInvoice`, `getInvoiceReceipt` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| Exportações por conta, fórmulas de planilha neutralizadas, backup sem segredos | `src/lib/csv.ts`, `src/routes/exports.ts` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| Seed de demonstração recusado em produção; cookie `Secure` em https | `assertDemoSeedAllowed`, `isHttps` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts), [tests/journey.test.ts](tests/journey.test.ts) |
| Relatório do funil com dados reais | `buildFunnelReport` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| Citações RAG, extração de documento, contas de cobrança | `chunkDocument`, `extractDocumentFromText`, `calculateCheckoutAmounts` | [tests/rag-and-extraction.test.ts](tests/rag-and-extraction.test.ts), [tests/billing-and-channels.test.ts](tests/billing-and-channels.test.ts) |
| Token MCP e lista de ferramentas permitidas | Hash do Bearer + `ALLOWED_MCP_TOOLS` | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Jornadas de UI, layout responsivo (390/768/1366/1440), movimento reduzido, interface em inglês | Playwright | [e2e/tovena.spec.ts](e2e/tovena.spec.ts) |
| Casos de avaliação do agente/RAG/recusa/i18n | Runner Python offline | [python/tests/test_evals.py](python/tests/test_evals.py) |

## Como testar
Os comandos que o CI executa (`.github/workflows/ci.yml`), sem chaves externas nem rede:
```bash
npm run check
npm run test
npm run build
npm run test:e2e
npm run screenshots
cd python && uv run ruff check . && uv run pytest -q
```

## Configurar e publicar
1. Crie o D1 (`wrangler d1 create tovena-db`), coloque o id em `wrangler.toml` e aplique as migrações com `wrangler d1 migrations apply tovena-db --remote`.
2. Defina os segredos com `wrangler secret put <NOME>` (nomes em `.env.example`): `SESSION_SECRET`, `OPENROUTER_API_KEY` (modelo em `OPENROUTER_MODEL`), segredos dos canais e dos provedores de e-mail/pagamento. Defina `APP_URL` com a origem https pública e `TOVENA_ENV=production`.
3. **E-mail (recuperação de senha):** `SMTP_HOST`, `SMTP_PORT` (587 STARTTLS, 465 TLS implícito), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`; ou `MAILER_WEBHOOK_URL` (+ `MAILER_WEBHOOK_SECRET`). Sem nenhum dos dois, a recuperação falha de forma visível (HTTP 503).
4. **Pagamentos:** `MERCADOPAGO_ACCESS_TOKEN` e/ou `STRIPE_SECRET_KEY`. A fatura só fica paga depois que o webhook assinado chega e o provedor confirma pagamento e valor. Webhooks: `https://<APP_URL>/api/webhooks/mercadopago` (`MERCADOPAGO_WEBHOOK_SECRET`) e `https://<APP_URL>/api/webhooks/stripe` (`STRIPE_WEBHOOK_SECRET`). Provedor não configurado → HTTP 503 visível.
5. `npm run build` e depois `wrangler deploy`.

## Créditos e licenças
Ícones: [lucide-react](https://lucide.dev) (ISC). Fontes: Bricolage Grotesque, Hanken Grotesk e Spline Sans Mono via `@fontsource-variable` (SIL OFL 1.1). Bandeiras: flag-icons (MIT).

## Licença
MIT — Edson Cantuaria A. Neto ([edsondev.com.br](https://edsondev.com.br)).
