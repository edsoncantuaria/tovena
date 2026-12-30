# Architecture & Clean Code Decisions

## Reference Alignment

| Reference | What we mirrored | Where | Divergence |
|---|---|---|---|
| `sineta` (Workers + Hono + D1 + Drizzle) | D1 migrations, Hono modular routes, Drizzle SQLite schema, WAHA + Meta provider verification, Playwright multi-width E2E | `src/`, `migrations/`, `e2e/`, `wrangler.toml` | Frontend built as React 19 + Vite SPA (`web/`) with the product's own visual system (decision 4) |
| `openai/openai-agents-python` & `openai/evals` | Typed tool schemas, execution trajectory logging, versioned JSONL golden eval cases | `src/agent/`, `evals/cases/golden.jsonl`, `python/` | Agent runtime runs natively in Workers TypeScript; offline evals & chunking run in Python with `pytest` |
| `modelcontextprotocol/typescript-sdk` | JSON-RPC 2.0 `tools/list` and `tools/call` contract with explicit allowlist | `src/mcp/server.ts` | Implemented directly on Hono HTTP transport for zero-cold-start Workers compatibility |
| `fastapi/fastapi` | `pyproject.toml`, `ruff`, `pytest`, clean `src/` + `tests/` Python layout | `python/` | Lightweight standard-library runner so CI needs zero external API keys |

## Key Product Decisions
1. **Grounded pricing or handoff:** The agent never invents prices or discounts. Every price answer cites `document · #anchor`; missing catalog facts trigger `transfer_to_human`.
2. **Billing cycles:** Monthly plans support Pix and 50/50 split (second half in 15 days). Card installments (2–12×) are restricted to annual packages to prevent overlapping monthly installment debt.
3. **Production-first providers:** OpenRouter, email delivery, WhatsApp (WAHA/Meta), Telegram, Instagram, Voice, Stripe, and Mercado Pago are configured via environment variables. Test doubles are used strictly in automated tests and CI.
4. **Visual identity (Tovena, 2026-12):** cool neutral background (`#F6F7F9`), white surfaces with 1px hairlines, a single indigo action colour (`#3B4BC8`), channel colours only as small dots, 3–4px corners and pills only for filter/status chips. Plus Jakarta Sans for titles and interface, JetBrains Mono (tabular numbers) for labels, time, money and codes, both self-hosted through `@fontsource-variable`. Icons come from `lucide-react` (ISC); the mark is a square speech balloon with three queue lines. Motion uses only `transform`/`opacity` and is disabled under `prefers-reduced-motion`.

## 2026-12-11 — Production provider paths

- **Payments:** the Worker never marks an invoice paid on its own. `createPlanCheckout` creates the provider checkout (Stripe Checkout Session or Mercado Pago preference) and stores a `pending` invoice with the open `charge_cents`. The signed webhook only triggers a provider lookup (`fetchStripeOutcome` / `fetchMercadoPagoOutcome`); `applyApprovedPayment` claims the open charge atomically (amount must match), so replays and wrong amounts are no-ops.
- **E-mail:** SMTP is implemented on `cloudflare:sockets` (`src/lib/smtp.ts`); the HTTP bridge stays as an alternative selected by env.
- **Test doubles:** the LLM provider is disabled simply by not setting `OPENROUTER_API_KEY`; the Mercado Pago double and the demo seed live in `tests/support/` and `e2e/support/`.

## 2026-12-20 — Renewal (Kavren → Tovena)

- **Agenda is a first-class resource.** `src/appointments/service.ts` owns booking, rescheduling, cancelling and completing, so the agent tool (`book_appointment`) and the REST routes share one conflict rule (overlapping `confirmed` ranges in the same tenant are refused). Invariant: a lead is `agendada` only while it has a future confirmed appointment; cancelling or completing the last one returns it to `em-conversa`.
- **Appointment times are local naive strings** (`YYYY-MM-DDTHH:MM:SS`), the same business-grid the agent already used; "future" compares against the server clock in UTC. Per-tenant time zones are a later decision.
- **Lost leads carry a reason** (`leads.lost_reason`, migration 0004); resuming clears it.
- **Billing:** open charges can be cancelled without touching what was paid (`cancelOpenInvoice`); the receipt is served by the API and isolated by tenant.
- **Exports** (`/api/export/*.csv`, `backup.json`) are tenant-scoped; CSV cells starting with `= + - @` are neutralised; the backup omits password hashes, tokens, channel configuration and provider references.
- **Demo seed refuses production** (`TOVENA_ENV=production` or `NODE_ENV=production`).
- **Session cookie** is `Secure` whenever the request (or `x-forwarded-proto`) is https.
- **Internationalisation:** one dictionary per screen area (`web/src/i18n/app/*`) typed so pt-BR, EN and ES must carry exactly the same keys; `useT()` reads the locale from context. Server error strings are still Portuguese.
