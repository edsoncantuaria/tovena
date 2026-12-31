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
- **Integrações** — configuração por ambiente (`sandbox`/`production`) de `tenant_ref` e segredo cifrado do ecossistema, URLs públicas e log de eventos recebidos com reenvio de callback.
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
| Ecossistema v1 (`lead.ganho` → `followup.criado`, Standard Webhooks, idempotência, callback com retry/SSRF, isolamento) | `src/ecosystem/*`, `src/routes/ecosystem.ts` | [tests/ecosystem.test.ts](tests/ecosystem.test.ts) |
| Jornadas de UI, layout responsivo (390/768/1366/1440), movimento reduzido, interface em inglês | Playwright | [e2e/tovena.spec.ts](e2e/tovena.spec.ts) |
| Casos de avaliação do agente/RAG/recusa/i18n | Runner Python offline | [python/tests/test_evals.py](python/tests/test_evals.py) |

## Integrações e contrato do ecossistema (v1)
O Tovena atua como destino do fluxo piloto `lead.ganho → followup.criado` no ecossistema, com isolamento estrito por empresa (`tenant_id`) e ambiente (`sandbox` e `production`).

- **Descoberta pública:** `GET /.well-known/ecossistema.json` declara `contract_version: 1`, ambientes (`sandbox`, `production`), consumo (`["lead.ganho"]`), emissão (`["followup.criado"]`), endpoints e método de assinatura (`standard-webhooks`), sem expor segredos.
- **Ingestão de eventos:** `POST /api/ecossistema/eventos` recebe envelope JSON v1 (`id`, `type`, `version: 1`, `occurred_at`, `source`, `environment`, `tenant_ref`, `correlation_id`, `causation_id`, `idempotency_key`, `data`, `links.status_callback`).
- **Assinatura Standard Webhooks:** cabeçalhos `webhook-id`, `webhook-timestamp` (segundos, tolerância de ±5 minutos) e `webhook-signature` (`v1,<base64>` sobre `${webhook-id}.${webhook-timestamp}.${corpo_bruto}` em HMAC-SHA256). Aceita segredos `whsec_<base64>` e segredos crus UTF-8, múltiplas assinaturas separadas por espaço e comparação em tempo constante. Origem, ambiente, `tenant_ref` ou assinatura inválidos retornam `401` genérico sem efeito colateral.
- **Idempotência:** replays com mesma `idempotency_key` ou mesmo `webhook-id` no mesmo tenant/ambiente devolvem `200` com os mesmos `lead_id` e `appointment_id`, sem duplicar lead, agenda ou callback já enviado. Eventos fora do piloto retornam `202` (`ignorado`) sem efeito.
- **Callback de status:** após processar `lead.ganho`, envia `POST` assinado para `links.status_callback` com `type: "followup.criado"` (`causation_id` igual ao `id` recebido e `idempotency_key: "tovena:followup:<id>"`), até 3 tentativas com backoff curto, proteção SSRF (em `production` exige HTTPS público; em `sandbox` permite `http://localhost` e `http://127.0.0.1`) e reenvio manual em `POST /api/ecossistema/eventos/:id/reenviar-callback`. Falha no callback não desfaz o lead nem o agendamento e fica registrada no log da tela **Integrações**.
- **Segredos e LGPD:** segredos são cifrados em repouso (AES-GCM) com chave derivada de `ECOSYSTEM_CONFIG_KEY` (32 bytes em base64) ou, na ausência, de `SESSION_SECRET`; sem nenhuma das duas, salvar segredo retorna `503`. O segredo nunca volta a ser exibido na API, na UI ou nos logs. O log registra apenas o dado mínimo operacional, sem armazenar payloads completos com dados pessoais.

### API de módulo (casca Ostiva)
A casca Ostiva consome follow-ups do Tovena sem login separado, autenticada por `Authorization: Bearer <chave_de_modulo>` escopada por empresa e ambiente (`sandbox` ou `production`). As chaves (`tov_mod_...`) são geradas na tela **Integrações** ou via `POST /api/ecossistema/modulo/chaves`, exibidas uma única vez e armazenadas apenas como hash SHA-256.

- **Descoberta:** `GET /.well-known/ecossistema.json` inclui o bloco `module` com `endpoints`, `scopes` (`["followups:read", "followups:write"]`) e `auth: "bearer-api-key"`.
- **Gestão (sessão autenticada):** `POST /api/ecossistema/modulo/chaves`, `GET /api/ecossistema/modulo/chaves` (somente prefixo mascarado e metadados) e `DELETE /api/ecossistema/modulo/chaves/:id`.
- **Consumo (Bearer API key, sem sessão):**
  - `GET /api/ecossistema/modulo/followups` (escopo `followups:read`, filtro opcional `?status=confirmed|done|cancelled`) — lista apenas follow-ups criados pelo ecossistema daquele tenant e ambiente.
  - `GET /api/ecossistema/modulo/followups/:id` (escopo `followups:read`).
  - `POST /api/ecossistema/modulo/followups/:id/concluir` (escopo `followups:write`) — marca como `done` na Agenda.
  - `POST /api/ecossistema/modulo/followups/:id/remarcar` (escopo `followups:write`, corpo `{"starts_at":"2026-12-28T14:00:00"}`) — preserva duração, valida data futura e conflitos de agenda.
- **Erros:** chave inválida ou revogada → `401`; escopo ausente → `403`; follow-up de outro tenant/ambiente → `404`; conflito ou encerrado → `409`.

```bash
curl -H "Authorization: Bearer tov_mod_<EXEMPLO>" \
  https://<APP_URL>/api/ecossistema/modulo/followups?status=confirmed
```

```json
{
  "environment": "sandbox",
  "followups": [
    {
      "id": "apt_exemplo",
      "lead": { "id": "led_exemplo", "nome": "Marina Duarte", "contato": "+55 11 98888-1122" },
      "title": "Follow-up ostiva: Marina Duarte",
      "starts_at": "2026-12-28T14:00:00",
      "ends_at": "2026-12-28T14:30:00",
      "status": "confirmed",
      "correlation_id": "corr_piloto_001",
      "origem": "ostiva"
    }
  ]
}
```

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

Ao atualizar um banco D1 existente, aplique todas as migrações pendentes antes do deploy, incluindo `migrations/0004_lost_reason_and_agenda_index.sql` (motivo de perda nos leads e índice nos agendamentos) e `migrations/0005_ecosystem.sql` (configurações e eventos das integrações do ecossistema).
1. Crie o D1 (`wrangler d1 create tovena-db`), coloque o id em `wrangler.toml` e aplique as migrações com `wrangler d1 migrations apply tovena-db --remote`.
2. Defina os segredos com `wrangler secret put <NOME>` (nomes em `.env.example`): `SESSION_SECRET`, `OPENROUTER_API_KEY` (modelo em `OPENROUTER_MODEL`), segredos dos canais e dos provedores de e-mail/pagamento. Defina `APP_URL` com a origem https pública e `TOVENA_ENV=production`.
3. **E-mail (recuperação de senha):** `SMTP_HOST`, `SMTP_PORT` (587 STARTTLS, 465 TLS implícito), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`; ou `MAILER_WEBHOOK_URL` (+ `MAILER_WEBHOOK_SECRET`). Sem nenhum dos dois, a recuperação falha de forma visível (HTTP 503).
4. **Pagamentos:** `MERCADOPAGO_ACCESS_TOKEN` e/ou `STRIPE_SECRET_KEY`. A fatura só fica paga depois que o webhook assinado chega e o provedor confirma pagamento e valor. Webhooks: `https://<APP_URL>/api/webhooks/mercadopago` (`MERCADOPAGO_WEBHOOK_SECRET`) e `https://<APP_URL>/api/webhooks/stripe` (`STRIPE_WEBHOOK_SECRET`). Provedor não configurado → HTTP 503 visível.
5. `npm run build` e depois `wrangler deploy`.

## Créditos e licenças
Ícones: [lucide-react](https://lucide.dev) (ISC). Fontes: Plus Jakarta Sans e JetBrains Mono via `@fontsource-variable` (SIL OFL 1.1). Bandeiras: flag-icons (MIT).

## Licença
MIT — Edson Cantuaria A. Neto ([edsondev.com.br](https://edsondev.com.br)).
