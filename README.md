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
| UI journeys, responsive layout (390/768/1366/1440), reduced motion, EN interface | Playwright | [e2e/tovena.spec.ts](e2e/tovena.spec.ts) |
| Golden agent/RAG/refusal/i18n eval cases | Offline Python runner | [python/tests/test_evals.py](python/tests/test_evals.py) |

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
1. Create the D1 database (`wrangler d1 create tovena-db`), put its id in `wrangler.toml` and apply migrations with `wrangler d1 migrations apply tovena-db --remote`.
2. Set secrets with `wrangler secret put <NAME>` (names in `.env.example`): `SESSION_SECRET`, `OPENROUTER_API_KEY` (model via `OPENROUTER_MODEL`), channel secrets and the e-mail/payment providers below. Set `APP_URL` to the public https origin and `TOVENA_ENV=production`.
3. **E-mail (password recovery):** `SMTP_HOST`, `SMTP_PORT` (587 STARTTLS, 465 implicit TLS), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`; or `MAILER_WEBHOOK_URL` (+ `MAILER_WEBHOOK_SECRET`). Without either, recovery fails visibly (HTTP 503).
4. **Payments:** `MERCADOPAGO_ACCESS_TOKEN` and/or `STRIPE_SECRET_KEY`. An invoice only becomes paid after the signed webhook arrives and the provider confirms payment and amount. Webhooks: `https://<APP_URL>/api/webhooks/mercadopago` (`MERCADOPAGO_WEBHOOK_SECRET`) and `https://<APP_URL>/api/webhooks/stripe` (`STRIPE_WEBHOOK_SECRET`). Provider not configured → visible HTTP 503.
5. `npm run build`, then `wrangler deploy`.

## Credits and licences
Icons: [lucide-react](https://lucide.dev) (ISC). Fonts: Bricolage Grotesque, Hanken Grotesk, Spline Sans Mono through `@fontsource-variable` (SIL OFL 1.1). Flags: flag-icons (MIT).

## License
MIT — Edson Cantuaria A. Neto ([edsondev.com.br](https://edsondev.com.br)).

## Ecosystem

Complete on its own. Declared integration, where a real flow exists: this
seller is a channel surface of the conversation hub (Ostiva) — a qualified
conversation becomes a lead/deal there (`lead.criado`,
`conversa.transferida`) without leaving the single workspace view; charge
events go through the signed webhook bus (Nuncia). WhatsApp is the primary
channel, with Instagram, Messenger, Telegram and web chat as additional
channels. Today the product is connectable through its HTTP API and channel
webhooks; the sibling connector is not implemented yet and no screen depends
on it.
