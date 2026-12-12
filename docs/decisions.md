# Architecture & Clean Code Decisions

## Reference Alignment

| Reference | What we mirrored | Where | Divergence |
|---|---|---|---|
| `sineta` (Workers + Hono + D1 + Drizzle) | D1 migrations, Hono modular routes, Drizzle SQLite schema, WAHA + Meta provider verification, Playwright multi-width E2E | `src/`, `migrations/`, `e2e/`, `wrangler.toml` | Frontend built as React 19 + Vite SPA (`web/`) with the product's own green-field visual system |
| `openai/openai-agents-python` & `openai/evals` | Typed tool schemas, execution trajectory logging, versioned JSONL golden eval cases | `src/agent/`, `evals/cases/golden.jsonl`, `python/` | Agent runtime runs natively in Workers TypeScript; offline evals & chunking run in Python with `pytest` |
| `modelcontextprotocol/typescript-sdk` | JSON-RPC 2.0 `tools/list` and `tools/call` contract with explicit allowlist | `src/mcp/server.ts` | Implemented directly on Hono HTTP transport for zero-cold-start Workers compatibility |
| `fastapi/fastapi` | `pyproject.toml`, `ruff`, `pytest`, clean `src/` + `tests/` Python layout | `python/` | Lightweight standard-library runner so CI needs zero external API keys |

## Key Product Decisions
1. **Grounded pricing or handoff:** The agent never invents prices or discounts. Every price answer cites `document · #anchor`; missing catalog facts trigger `transfer_to_human`.
2. **Billing cycles:** Monthly plans support Pix and 50/50 split (second half in 15 days). Card installments (2–12×) are restricted to annual packages to prevent overlapping monthly installment debt.
3. **Production-first providers:** OpenRouter, email delivery, WhatsApp (WAHA/Meta), Telegram, Instagram, Voice, Stripe, and Mercado Pago are configured via environment variables. Test doubles are used strictly in automated tests and CI.
4. **Visual identity:** deep green field (`#2F5D50`) with a faint 32px grid, flat light surfaces (`#F4F1E6`) aligned to it, channel shown as icon, name and a 3px side rule, yellow (`#F2C230`) reserved for the primary action and the current selection, self-hosted `Onest` variable font, colored SVG channel icons without redundant badges, and reduced-motion support.

## 2026-12-11 — Production provider paths

- **Payments:** the Worker never marks an invoice paid on its own. `createPlanCheckout` creates the provider checkout (Stripe Checkout Session or Mercado Pago preference) and stores a `pending` invoice with the open `charge_cents`. The signed webhook only triggers a provider lookup (`fetchStripeOutcome` / `fetchMercadoPagoOutcome`); `applyApprovedPayment` claims the open charge atomically (amount must match), so replays and wrong amounts are no-ops.
- **E-mail:** SMTP is implemented on `cloudflare:sockets` (`src/lib/smtp.ts`); the HTTP bridge stays as an alternative selected by env.
- **Test doubles:** the LLM provider is disabled simply by not setting `OPENROUTER_API_KEY`; the Mercado Pago double and the demo seed live in `tests/support/` and `e2e/support/`.
