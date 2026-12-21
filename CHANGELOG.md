# Changelog

All notable changes to Tovena are documented in this file.

## [Unreleased]
### Changed
- Product renamed from Kavren to Tovena (name rejected: technology/AI homonyms and a registered `.com.br`). Interface, landing, metadata, e-mails, receipts (`TV-` prefix), MCP token prefix (`tovena_mcp_`), widget global (`window.TovenaWidget`), session cookie (`tovena_session`), Worker and D1 names (`tovena`, `tovena-db`) and the Python evals package (`tovena_evals`).
- New identity: plum ink field, violet action, lilac-grey body, a single lime presence dot; Bricolage Grotesque + Hanken Grotesk + Spline Sans Mono; `lucide-react` icons (morphicons removed).
- App shell is now a top "service desk" bar with grouped destinations, global conversation search, contextual primary action, flag language switch and account menu; phone gets a bottom bar plus "More".
- Landing rewritten: split headline around a five-channel fan, typed proof conversation with cited source, funnel in five numbered columns.
- Whole interface (not only the landing) is available in pt-BR, EN and ES.
### Added
- Agenda: list, book, reschedule, cancel and complete appointments (UI + API) with conflict detection shared with the agent tool.
- Lost leads require a reason and can be resumed; lead context panel in Funnel and Conversations.
- Funnel report (period, stages, channels, appointments, received amount) and exports: leads, conversations and invoices as CSV, full account backup as JSON.
- Invoices: cancel an open charge without erasing payments; receipt served by the API.
- Guided first steps in the empty funnel (knowledge base, channel, first conversation).
- Journey integration test (catalog → conversation → funnel → agenda → export, with tenant isolation) and two new E2E flows.
### Fixed
- The demo seed refuses to run in production; the session cookie is `Secure` over https.
- MCP `get_agenda` no longer lists cancelled appointments.
- The landing demo never fabricates a reply when the API fails and labels the example conversation; the phone funnel shows that more stage tabs can be scrolled.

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
