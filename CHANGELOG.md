# Changelog

All notable changes to Kavren are documented in this file.

## [Unreleased]
### Changed
- Product renamed from Pronto to Kavren: interface, landing, metadata, e-mails, receipts, MCP token prefix (`kavren_mcp_`; issued tokens keep working) and widget global (`window.KavrenWidget`). Database, Worker and session cookie names are unchanged.
- New visual identity: deep green field with a fine grid, flat aligned surfaces, yellow reserved for the primary action; status is always shown with icon and label.
- Landing rewritten for clinics, studios, workshops and schools, fully translated to EN, pt-BR and ES.
### Fixed
- The landing demo no longer fabricates a reply when the API fails; it says it is unavailable.
- The sample conversation in the landing demo is labelled as an example.
- The phone funnel shows that more stage tabs can be scrolled into view.

## [1.0.0] - 2026-12-11
### Added
- Full SaaS application on Cloudflare Workers, D1, Hono, Drizzle ORM, and React + Vite (TypeScript).
- Multi-tenant authentication: registration, login, logout, and single-use email password recovery.
- Grounded AI sales agent with typed Zod tools (`search_catalog`, `search_knowledge`, `check_availability`, `book_appointment`, `create_or_update_lead`, `transfer_to_human`, `draft_reply`) and OpenRouter integration with fallback.
- Section-aware RAG with document + anchor citations and strict no-source refusal/handoff.
- Unified omnichannel inbox: embeddable site widget, WhatsApp (WAHA & Meta Cloud API), Telegram Bot API, Instagram DMs (with classification and 24h window), and server-minted Voice tokens.
- Structured document extraction for receipts/quotes/orders with `needs_review` workflow.
- Billing with monthly (Pix, 50/50 partial) and annual (2–12× installments) cycles, receipts, invoice history, and idempotent Stripe/Mercado Pago webhooks.
- Owner-scoped JSON-RPC MCP server with explicit tool allowlist.
- Python evals harness (`evals/cases/golden.jsonl`, 22 cases) with `ruff` and `pytest`.
- Full EN, pt-BR, and ES interface translations and documentation.

## [1.0.1] - 2026-12-11
### Changed
- Password recovery sends real SMTP mail over `cloudflare:sockets` (STARTTLS/implicit TLS, AUTH PLAIN); HTTP bridge remains an alternative.
- Billing creates a real Stripe/Mercado Pago checkout; invoices become paid only after a signed webhook and a provider lookup confirming status and amount. Balance of "half now, half later" and failed charges reopen a new checkout (`POST /api/billing/invoices/:id/pay`).
- Mercado Pago webhooks now verify the documented `x-signature` HMAC manifest.
### Removed
- `AI_STUB` flag from production code and the demo seed (with its fixed credentials) from `src/`; both live in `tests/` only.

## [1.0.2] - 2026-12-11
### Changed
- Conversations: separate list and thread views on phones, full-height columns, stage progress bar, trajectory as side panel or bottom sheet, loading and error states.
- Billing: usage summary, plan and payment rows, sliding billing-cycle switch, aligned invoice list; "half now" accepts Pix on Mercado Pago.
- Account menu (language and sign out) available on every screen size; icons on the phone tab bar.
### Fixed
- Message times use the viewer's time zone.
- `npm run screenshots` no longer leaves `wrangler dev` running.
