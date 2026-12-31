<a id="readme-top"></a>

<div align="center">
  <img src="docs/assets/logo.svg" alt="Tovena logo" width="80" height="80" />
  <h1>Tovena</h1>
  <p><strong>Multichannel AI salesperson for clinics, studios, workshops and schools: site widget, WhatsApp, voice, Telegram and Instagram DMs, with funnel, agenda and billing.</strong></p>
  <p><strong>English</strong> · <a href="README.pt-BR.md">Português (BR)</a> · <a href="README.es.md">Español</a></p>
</div>

![Tovena landing page](docs/screenshots/landing.png)

| Sales funnel | Conversations | Agenda | Conversation on mobile |
|---|---|---|---|
| ![Sales funnel](docs/screenshots/funil.png) | ![Conversations](docs/screenshots/conversas.png) | ![Agenda](docs/screenshots/agenda.png) | ![Conversation on mobile](docs/screenshots/conversas-mobile.png) |

> [!IMPORTANT]
> Demo data (Estúdio Vento) is optional (`npm run seed:demo`) and is refused when `TOVENA_ENV=production`. In production every provider (OpenRouter, SMTP/mailer, WAHA/Meta, Telegram, Instagram, voice, Stripe, Mercado Pago) comes from environment variables (see `.env.example`).

## What it is
Tovena is a multi-tenant SaaS for businesses that run on appointments, built with **Cloudflare Workers**, **D1**, **Hono**, **Drizzle ORM**, **React 19 + Vite (TypeScript)** and a **Python (`pytest`/`ruff`) evals harness**. Every conversation — site widget, WhatsApp (WAHA and Meta Cloud API), Telegram, Instagram DMs or voice — becomes a lead in one funnel (`Nova → Em conversa → Agendada → Cliente → Perdida`) with its source channel, a unified conversation view, an agenda, reports, exports and plan billing. The whole interface is available in pt-BR, English and Spanish.

## What it is not
- Not an unrestricted chatbot: it never invents prices or discounts and hands the conversation to a person when no catalog source matches.
- Not a full ERP/CRM: it is focused on fast answers, qualification, booking and plan billing.

## Quickstart
```bash
npm ci
npm run db:migrate:local
npm run seed:demo
npm run dev
```
Open `http://127.0.0.1:8791`. `seed:demo` (a fixture in `tests/support/`, never part of the Worker bundle) prints the local owner credentials of the fictional business *Estúdio Vento*.

## Product tour
- **Funnel** — five stages, search, source-channel combobox with removable chips, lead drawer, "lost" with a recorded reason and one-click resume, report and CSV exports under `…`.
- **Conversations** — list with channel filter, thread with cited sources, team takeover, receipt extraction, and an on-demand panel with the lead context, its agenda and the agent trajectory.
- **Agenda** — book, reschedule, cancel (with confirmation) and complete appointments; conflicts are refused; cancelling the last future slot returns the lead to *Em conversa*.
- **Agent** — knowledge base with price sources, tone, hours, confidence threshold, MCP tokens (create/revoke).
- **Channels** — switch each channel on/off, widget code.
- **Integrations** — per-environment (`sandbox`/`production`) `tenant_ref` and encrypted secret setup, public endpoints, and received events log with callback retry.
- **Billing** — plans, Pix, card 2–12× (annual), half now / half later, cancel an open charge without erasing payments, server-side receipt, invoice CSV.
- **Account** — full JSON backup of the tenant.

## What it validates
| Rule / Input | Server & client enforcement | Test coverage |
|---|---|---|
| Registration & login (e-mail, 8+ char password, unique e-mail) | Zod schemas + PBKDF2-SHA256 | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Tenant isolation (leads, appointments, exports, receipts, invoices) | `requireAuth` + `tenant_id` on every query; 404 for foreign resources | [tests/journey.test.ts](tests/journey.test.ts), [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| Catalog document → cited in the conversation → lead in the funnel with source channel | RAG + `processInboundMessage` | [tests/journey.test.ts](tests/journey.test.ts) |
| Appointment conflicts, reschedule, cancel returns lead to *Em conversa* | `src/appointments/service.ts` shared by REST and agent tool | [tests/journey.test.ts](tests/journey.test.ts) |
| Password recovery: real e-mail or visible 503 | `src/lib/smtp.ts`, `MailerNotConfiguredError` | [tests/smtp.test.ts](tests/smtp.test.ts) |
| Payments settle only through provider confirmation (signed webhook → provider lookup → amount match → idempotent) | HMAC + `webhook_events` + atomic charge claim | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Cancelling an open charge never erases a payment; receipt only with payment | `cancelOpenInvoice`, `getInvoiceReceipt` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| Exports are tenant-scoped, CSV formulas neutralised, backup omits secrets | `src/lib/csv.ts`, `src/routes/exports.ts` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| Demo seed refused in production; session cookie `Secure` on https | `assertDemoSeedAllowed`, `isHttps` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts), [tests/journey.test.ts](tests/journey.test.ts) |
| Funnel report from real data | `buildFunnelReport` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| RAG citations, document extraction, billing math | `chunkDocument`, `extractDocumentFromText`, `calculateCheckoutAmounts` | [tests/rag-and-extraction.test.ts](tests/rag-and-extraction.test.ts), [tests/billing-and-channels.test.ts](tests/billing-and-channels.test.ts) |
| MCP token auth & tool allowlist | Bearer hash lookup + `ALLOWED_MCP_TOOLS` | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Ecosystem v1 (`lead.ganho` → `followup.criado`, Standard Webhooks, idempotency, callback retry/SSRF, isolation) | `src/ecosystem/*`, `src/routes/ecosystem.ts` | [tests/ecosystem.test.ts](tests/ecosystem.test.ts) |
| UI journeys, responsive layout (390/768/1366/1440), reduced motion, EN interface | Playwright | [e2e/tovena.spec.ts](e2e/tovena.spec.ts) |
| Golden agent/RAG/refusal/i18n eval cases | Offline Python runner | [python/tests/test_evals.py](python/tests/test_evals.py) |

## Ecosystem integrations & contract (v1)
Tovena acts as the destination for the `lead.ganho → followup.criado` pilot flow, with strict isolation per tenant (`tenant_id`) and environment (`sandbox` and `production`).

- **Public discovery:** `GET /.well-known/ecossistema.json` publishes `contract_version: 1`, environments (`sandbox`, `production`), consumed events (`["lead.ganho"]`), emitted events (`["followup.criado"]`), endpoints, and signature scheme (`standard-webhooks`), with no secrets.
- **Event ingestion:** `POST /api/ecossistema/eventos` accepts the v1 JSON envelope (`id`, `type`, `version: 1`, `occurred_at`, `source`, `environment`, `tenant_ref`, `correlation_id`, `causation_id`, `idempotency_key`, `data`, `links.status_callback`).
- **Standard Webhooks signature:** `webhook-id`, `webhook-timestamp` (seconds, ±5-minute clock skew tolerance), and `webhook-signature` (`v1,<base64>` HMAC-SHA256 over `${webhook-id}.${webhook-timestamp}.${raw_body}`). Supports `whsec_<base64>` and raw UTF-8 secrets, space-separated multiple signatures, and constant-time comparison. Invalid origin, environment, `tenant_ref`, or signature returns a generic `401` with no side effects.
- **Idempotency:** replays with the same `idempotency_key` or `webhook-id` within the same tenant/environment return `200` with the original `lead_id` and `appointment_id`, without duplicating leads, appointments, or already-sent callbacks. Events outside the pilot return `202` (`ignorado`) with no side effects.
- **Status callback:** after processing `lead.ganho`, sends a signed `POST` to `links.status_callback` with `type: "followup.criado"` (`causation_id` set to the received event `id` and `idempotency_key: "tovena:followup:<id>"`), up to 3 attempts with short backoff, SSRF protection (public HTTPS only in `production`; `http://localhost` and `http://127.0.0.1` allowed in `sandbox`), and manual retry via `POST /api/ecossistema/eventos/:id/reenviar-callback`. Callback failures do not roll back the lead or appointment and remain visible in the **Integrations** log.
- **Secrets & data minimization:** secrets are encrypted at rest (AES-GCM) using `ECOSYSTEM_CONFIG_KEY` (32-byte base64) or falling back to a key derived from `SESSION_SECRET`; if neither is set, saving a secret fails visibly with `503`. Secrets are never returned by the API, UI, or logs. Event logs store only minimal operational metadata and never persist full personal payloads.

### Module API (Ostiva shell)
The Ostiva shell reads and acts on Tovena follow-ups without a separate login, authenticated via `Authorization: Bearer <module_key>` scoped to a tenant and environment (`sandbox` or `production`). Keys (`tov_mod_...`) are created in **Integrations** or via `POST /api/ecossistema/modulo/chaves`, shown once, and stored only as a SHA-256 hash.

- **Discovery:** `GET /.well-known/ecossistema.json` includes a `module` block declaring `endpoints`, `scopes` (`["followups:read", "followups:write"]`), and `auth: "bearer-api-key"`.
- **Key management (authenticated session):** `POST /api/ecossistema/modulo/chaves`, `GET /api/ecossistema/modulo/chaves` (masked prefix and metadata only), and `DELETE /api/ecossistema/modulo/chaves/:id`.
- **Module endpoints (Bearer API key, no session):**
  - `GET /api/ecossistema/modulo/followups` (scope `followups:read`, optional `?status=confirmed|done|cancelled`) — returns only ecosystem-created follow-ups for that tenant and environment.
  - `GET /api/ecossistema/modulo/followups/:id` (scope `followups:read`).
  - `POST /api/ecossistema/modulo/followups/:id/concluir` (scope `followups:write`) — marks the appointment as `done` in the schedule.
  - `POST /api/ecossistema/modulo/followups/:id/remarcar` (scope `followups:write`, body `{"starts_at":"2026-12-28T14:00:00"}`) — preserves duration, validates future timestamp and schedule conflicts.
- **Errors:** invalid/revoked key → `401`; missing scope → `403`; cross-tenant/cross-environment follow-up → `404`; conflict or already closed → `409`.

```bash
curl -H "Authorization: Bearer tov_mod_<EXAMPLE>" \
  https://<APP_URL>/api/ecossistema/modulo/followups?status=confirmed
```

```json
{
  "environment": "sandbox",
  "followups": [
    {
      "id": "apt_example",
      "lead": { "id": "led_example", "nome": "Marina Duarte", "contato": "+55 11 98888-1122" },
      "title": "Follow-up ostiva: Marina Duarte",
      "starts_at": "2026-12-28T14:00:00",
      "ends_at": "2026-12-28T14:30:00",
      "status": "confirmed",
      "correlation_id": "corr_pilot_001",
      "origem": "ostiva"
    }
  ]
}
```

## How to test
The commands CI runs (`.github/workflows/ci.yml`); no external API keys or network needed:
```bash
npm run check
npm run test
npm run build
npm run test:e2e
npm run screenshots
cd python && uv run ruff check . && uv run pytest -q
```

## Configure and deploy

When upgrading an existing D1 database, apply all pending migrations before deploying, including `migrations/0004_lost_reason_and_agenda_index.sql` (loss reason on leads and an index on appointments) and `migrations/0005_ecosystem.sql` (ecosystem integration settings and events).
1. Create the D1 database (`wrangler d1 create tovena-db`), put its id in `wrangler.toml` and apply migrations with `wrangler d1 migrations apply tovena-db --remote`.
2. Set secrets with `wrangler secret put <NAME>` (names in `.env.example`): `SESSION_SECRET`, `OPENROUTER_API_KEY` (model via `OPENROUTER_MODEL`), channel secrets and the e-mail/payment providers below. Set `APP_URL` to the public https origin and `TOVENA_ENV=production`.
3. **E-mail (password recovery):** `SMTP_HOST`, `SMTP_PORT` (587 STARTTLS, 465 implicit TLS), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`; or `MAILER_WEBHOOK_URL` (+ `MAILER_WEBHOOK_SECRET`). Without either, recovery fails visibly (HTTP 503).
4. **Payments:** `MERCADOPAGO_ACCESS_TOKEN` and/or `STRIPE_SECRET_KEY`. An invoice only becomes paid after the signed webhook arrives and the provider confirms payment and amount. Webhooks: `https://<APP_URL>/api/webhooks/mercadopago` (`MERCADOPAGO_WEBHOOK_SECRET`) and `https://<APP_URL>/api/webhooks/stripe` (`STRIPE_WEBHOOK_SECRET`). Provider not configured → visible HTTP 503.
5. `npm run build`, then `wrangler deploy`.

## Credits and licences
Icons: [lucide-react](https://lucide.dev) (ISC). Fonts: Plus Jakarta Sans, JetBrains Mono through `@fontsource-variable` (SIL OFL 1.1). Flags: flag-icons (MIT).

## License
MIT — Edson Cantuaria A. Neto ([edsondev.com.br](https://edsondev.com.br)).

## Ecosystem

Complete on its own, and better coupled where a real flow exists: the
implemented pilot consumes `lead.ganho` from the conversation hub (Ostiva,
directly or through the signed webhook bus) and creates the lead plus a
follow-up in the schedule, returning signed `followup.criado` status; the
Ostiva shell reads, completes, and reschedules those follow-ups through the
scoped module API above, without a separate login. No screen depends on the
integration: without any ecosystem configuration the product runs standalone.
WhatsApp is the primary channel, with Instagram, Messenger, Telegram and web
chat as additional channels.
