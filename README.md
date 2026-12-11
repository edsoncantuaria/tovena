<a id="readme-top"></a>

<div align="center">
  <img src="web/public/favicon.svg" alt="Pronto logo" width="80" height="80" />
  <h1>Pronto</h1>
  <p><strong>AI sales agent for small businesses across site widget, WhatsApp, voice, Telegram, and Instagram DMs.</strong></p>
  <p>Answers leads in seconds citing exact catalog sources, books appointments directly into your schedule, extracts payment receipts, and hands off to your team when needed.</p>
  <p>
    <a href="#quickstart">Quickstart</a> ·
    <a href="#what-it-validates">What it validates</a> ·
    <a href="#how-to-test">How to test</a> ·
    <a href="docs/decisions.md">Decisions</a> ·
    <a href="LICENSE">License</a>
  </p>
  <p><strong>English</strong> · <a href="README.pt-BR.md">Português (BR)</a> · <a href="README.es.md">Español</a></p>
</div>

> [!IMPORTANT]
> Demo data (Estúdio Vento) is strictly optional via `npm run seed:demo`. In production, real providers (OpenRouter, SMTP/mailer, WAHA/Meta, Telegram, Instagram, Voice, Stripe, Mercado Pago) are configured via environment variables (see `.env.example`).

## What it is
Pronto is a multi-tenant SaaS sales platform built with **Cloudflare Workers**, **D1**, **Hono**, **Drizzle ORM**, **React 19 + Vite (TypeScript)**, and a **Python (`pytest`/`ruff`) evals harness**. Every lead across site widget, WhatsApp (WAHA & Meta Cloud API), Telegram, Instagram DMs, and Voice lands in a single whiteboard kanban funnel (`Nova → Em conversa → Agendada → Cliente → Perdida`) and unified conversation inbox.

## What it is not
- Not an unrestricted chatbot: Pronto refuses to invent prices or discounts and escalates to a human agent when no catalog source matches.
- Not a full ERP/CRM: focused on fast lead response, qualification, booking, and plan billing.
- Not a standalone demo: agent tool use, RAG with citations, document extraction, MCP server, and evals are integrated directly into the product lifecycle.

## Quickstart
```bash
npm ci
npm run db:migrate:local
npm run seed:demo
npm run dev
```
Open `http://127.0.0.1:8791`. The optional `seed:demo` script prints the local demo owner credentials for the fictional business *Estúdio Vento*.

## What it validates
| Rule / Input | Server & Client Enforcement | Test Coverage |
|---|---|---|
| Account registration & login (email, 8+ char password, unique email) | Zod `registerSchema`/`loginSchema` + PBKDF2-SHA256 | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Tenant isolation / IDOR prevention | `requireAuth` + `tenant_id` scoping on all queries | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Password recovery requires configured mailer (no token leak) | `MailerNotConfiguredError` (HTTP 503) | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| RAG citations & price grounding | `chunkDocument` + `retrieveTopK` + refusal/handoff | [tests/rag-and-extraction.test.ts](tests/rag-and-extraction.test.ts) |
| Document extraction schema & `needs_review` | Zod `extractedDocumentSchema` + confidence rule | [tests/rag-and-extraction.test.ts](tests/rag-and-extraction.test.ts) |
| Billing cycles (2–12× annual only, 50/50 partial, Pix) | `calculateCheckoutAmounts` + server enforcement | [tests/billing-and-channels.test.ts](tests/billing-and-channels.test.ts) |
| Webhook signatures & idempotency | HMAC-SHA256 (Meta/Stripe) + `webhook_events` table | [tests/billing-and-channels.test.ts](tests/billing-and-channels.test.ts) |
| MCP token auth & tool allowlist | Bearer hash lookup + explicit `ALLOWED_MCP_TOOLS` | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Responsive layout (390/768/1366/1440) & reduced-motion | Playwright E2E assertions | [e2e/pronto.spec.ts](e2e/pronto.spec.ts) |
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
2. Create a D1 database (`wrangler d1 create pronto-db`) and update `database_id` in `wrangler.toml`.
3. Apply migrations (`wrangler d1 migrations apply pronto-db --remote`) and deploy (`npm run build:web && wrangler deploy`).

## License
MIT — Edson Cantuaria A. Neto ([edsondev.com.br](https://edsondev.com.br)).
