# Security Policy

## Reporting a Vulnerability
Report security issues privately to `edsoncantuaria@outlook.com` with reproduction steps and impact. Do not open public issues for unpatched vulnerabilities.

## Threat Model & Controls
- **Authentication:** PBKDF2-SHA256 password hashing (100,000 iterations), `HttpOnly` + `SameSite=Lax` session cookies, single-use 30-minute password reset tokens delivered via configured email provider (never returned to the browser).
- **Tenant Isolation:** Every protected API query and MCP tool call is scoped strictly to the authenticated `tenant_id`.
- **Webhook Verification:** HMAC-SHA256 signature verification for Meta Cloud API, Instagram Messaging, and Stripe; secret token verification for WAHA and Telegram, and the documented `x-signature` HMAC manifest for Mercado Pago; payments are confirmed with the provider before any invoice is settled; idempotency recorded in `webhook_events`.
- **Rate Limiting:** Applied on authentication, public widget, and webhook endpoints.
- **Voice Credentials:** Ephemeral voice tokens are minted server-side; provider API keys are never exposed to the browser.
- **Secrets:** Never committed to git; `.env.example` lists variable names only.
