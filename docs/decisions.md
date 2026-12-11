# Architecture & Clean Code Decisions

## Reference Alignment

| Reference | What we mirrored | Where | Divergence |
|---|---|---|---|
| `sineta` (Workers + Hono + D1 + Drizzle) | D1 migrations, Hono modular routes, Drizzle SQLite schema, WAHA + Meta provider verification, Playwright multi-width E2E | `src/`, `migrations/`, `e2e/`, `wrangler.toml` | Frontend built as React 19 + Vite SPA (`web/`) with Pronto's own whiteboard/magnet visual system |
| `openai/openai-agents-python` & `openai/evals` | Typed tool schemas, execution trajectory logging, versioned JSONL golden eval cases | `src/agent/`, `evals/cases/golden.jsonl`, `python/` | Agent runtime runs natively in Workers TypeScript; offline evals & chunking run in Python with `pytest` |
| `modelcontextprotocol/typescript-sdk` | JSON-RPC 2.0 `tools/list` and `tools/call` contract with explicit allowlist | `src/mcp/server.ts` | Implemented directly on Hono HTTP transport for zero-cold-start Workers compatibility |
| `fastapi/fastapi` | `pyproject.toml`, `ruff`, `pytest`, clean `src/` + `tests/` Python layout | `python/` | Lightweight standard-library runner so CI needs zero external API keys |

## Key Product Decisions
1. **Grounded pricing or handoff:** The agent never invents prices or discounts. Every price answer cites `document · #anchor`; missing catalog facts trigger `transfer_to_human`.
2. **Billing cycles:** Monthly plans support Pix and 50/50 split (second half in 15 days). Card installments (2–12×) are restricted to annual packages to prevent overlapping monthly installment debt.
3. **Production-first providers:** OpenRouter, email delivery, WhatsApp (WAHA/Meta), Telegram, Instagram, Voice, Stripe, and Mercado Pago are configured via environment variables. Test doubles are used strictly in automated tests and CI.
4. **Visual identity:** Whiteboard (`#F5F6F3`), magnet cards (`#FFFFFF`), single primary ink (`#26241E`), self-hosted `Onest` variable font, colored SVG channel icons without redundant badges, and reduced-motion support.
