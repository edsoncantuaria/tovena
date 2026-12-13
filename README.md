<a id="readme-top"></a>

<div align="center">
  <img src="web/public/favicon.svg" alt="Kavren logo" width="80" height="80" />
  <h1>Kavren</h1>
  <p><strong>Multichannel AI salesperson for clinics, studios, workshops and schools: site widget, WhatsApp, voice, Telegram and Instagram DMs, with funnel, scheduling and billing.</strong></p>
  <p>Answers leads in seconds citing exact catalog sources, books appointments directly into your schedule, extracts payment receipts for your team to approve, and hands off to your team when needed.</p>
  <p>
    <a href="#quickstart">Quickstart</a> ·
    <a href="#what-it-validates">What it validates</a> ·
    <a href="#how-to-test">How to test</a> ·
    <a href="docs/decisions.md">Decisions</a> ·
    <a href="LICENSE">License</a>
  </p>
  <p><strong>English</strong> · <a href="README.pt-BR.md">Português (BR)</a> · <a href="README.es.md">Español</a></p>
</div>

![Kavren landing page](docs/screenshots/landing.png)

| Sales funnel | Conversations (mobile) |
|---|---|
| ![Sales funnel](docs/screenshots/funil.png) | ![Conversations on mobile](docs/screenshots/conversas-mobile.png) |


> [!IMPORTANT]
> Demo data (Estúdio Vento) is strictly optional via `npm run seed:demo`. In production, real providers (OpenRouter, SMTP/mailer, WAHA/Meta, Telegram, Instagram, Voice, Stripe, Mercado Pago) are configured via environment variables (see `.env.example`).

## What it is
Kavren is a multi-tenant SaaS sales platform for businesses that run on appointments, built with **Cloudflare Workers**, **D1**, **Hono**, **Drizzle ORM**, **React 19 + Vite (TypeScript)**, and a **Python (`pytest`/`ruff`) evals harness**. Every lead across site widget, WhatsApp (WAHA & Meta Cloud API), Telegram, Instagram DMs, and Voice lands in a single funnel (lean cards, lead detail in a drawer, stage progress line; `Nova → Em conversa → Agendada → Cliente → Perdida`) and unified conversation inbox.

## What it is not
- Not an unrestricted chatbot: Kavren refuses to invent prices or discounts and escalates to a human agent when no catalog source matches.
- Not a full ERP/CRM: focused on fast lead response, qualification, booking, and plan billing.
- Not a standalone demo: agent tool use, RAG with citations, document extraction, MCP server, and evals are integrated directly into the product lifecycle.

## Quickstart
```bash
npm ci
npm run db:migrate:local
npm run seed:demo
npm run dev
```
Open `http://127.0.0.1:8791`. The optional `seed:demo` script (fixture in `tests/support/`, never part of the Worker bundle) prints the local owner credentials for the fictional business *Estúdio Vento*.

## What it validates
| Rule / Input | Server & Client Enforcement | Test Coverage |
|---|---|---|
| Account registration & login (email, 8+ char password, unique email) | Zod `registerSchema`/`loginSchema` + PBKDF2-SHA256 | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Tenant isolation / IDOR prevention | `requireAuth` + `tenant_id` scoping on all queries | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Password recovery sends a real e-mail (SMTP over TCP or HTTP bridge); unconfigured = visible HTTP 503, token never returned | `src/lib/smtp.ts`, `MailerNotConfiguredError` | [tests/smtp.test.ts](tests/smtp.test.ts), [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| RAG citations & price grounding | `chunkDocument` + `retrieveTopK` + refusal/handoff | [tests/rag-and-extraction.test.ts](tests/rag-and-extraction.test.ts) |
| Document extraction schema & `needs_review` | Zod `extractedDocumentSchema` + confidence rule | [tests/rag-and-extraction.test.ts](tests/rag-and-extraction.test.ts) |
| Billing cycles (2–12× annual only, 50/50 partial, Pix) | `calculateCheckoutAmounts` + server enforcement | [tests/billing-and-channels.test.ts](tests/billing-and-channels.test.ts) |
| Payments only settle via provider confirmation: signed webhook → provider lookup → amount match → idempotent apply | HMAC-SHA256 (Meta/Stripe/Mercado Pago) + `webhook_events` + atomic charge claim | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| MCP token auth & tool allowlist | Bearer hash lookup + explicit `ALLOWED_MCP_TOOLS` | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Responsive layout (390/768/1366/1440) & reduced-motion | Playwright E2E assertions | [e2e/kavren.spec.ts](e2e/kavren.spec.ts) |
| 22 golden agent/RAG/refusal/i18n eval cases | Offline Python runner | [python/tests/test_evals.py](python/tests/test_evals.py) |

## How to test
These are the exact commands executed in CI (`.github/workflows/ci.yml`), requiring zero external API keys or network access:
```bash
npm run check
npm run test
npm run build
npm run test:e2e
npm run screenshots
cd python && uv run ruff check . && uv run pytest -q
```

## Configuration & Deploy
1. Copy `.env.example` to `.dev.vars` (local) or configure secrets with `wrangler secret put <NAME>`.
2. Create a D1 database (`wrangler d1 create kavren-db`) and update `database_id` in `wrangler.toml`.
3. Apply migrations (`wrangler d1 migrations apply kavren-db --remote`) and deploy (`npm run build:web && wrangler deploy`).

## License
MIT — Edson Cantuaria A. Neto ([edsondev.com.br](https://edsondev.com.br)).

## Configure and deploy
1. Create the D1 database (`wrangler d1 create kavren-db`) and put its id in `wrangler.toml`; apply migrations with `wrangler d1 migrations apply kavren-db --remote`.
2. Set secrets with `wrangler secret put <NAME>` (names in `.env.example`): `SESSION_SECRET`, `OPENROUTER_API_KEY` (model via `OPENROUTER_MODEL`), channel secrets, and the payment/e-mail providers below. Set `APP_URL` to the public https origin.
3. **E-mail (password recovery):** `SMTP_HOST`, `SMTP_PORT` (587 = STARTTLS, 465 = implicit TLS), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` send over a real TCP socket (`cloudflare:sockets`); alternatively `MAILER_WEBHOOK_URL` (+ `MAILER_WEBHOOK_SECRET`) for an HTTP mail bridge. Without either, recovery fails visibly (HTTP 503).
4. **Payments:** set `MERCADOPAGO_ACCESS_TOKEN` and/or `STRIPE_SECRET_KEY`. Checkout is created at the provider; an invoice only becomes paid after the signed webhook arrives and the provider confirms the payment and amount. Point the webhooks to `https://<APP_URL>/api/webhooks/mercadopago` (secret in `MERCADOPAGO_WEBHOOK_SECRET`, HMAC `x-signature`) and `https://<APP_URL>/api/webhooks/stripe` (`STRIPE_WEBHOOK_SECRET`, event `checkout.session.*`). Card installments (2–12×) are annual-only; "half now, half later" opens a second checkout for the balance.
5. `npm run build` then `wrangler deploy`.
