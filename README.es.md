<a id="readme-top"></a>

<div align="center">
  <img src="docs/assets/logo.svg" alt="Logo de Tovena" width="80" height="80" />
  <h1>Tovena</h1>
  <p><strong>Vendedor con IA multicanal para clínicas, estudios, talleres y escuelas: widget web, WhatsApp, voz, Telegram y DMs de Instagram, con embudo, agenda y cobro.</strong></p>
  <p><a href="README.md">English</a> · <a href="README.pt-BR.md">Português (BR)</a> · <strong>Español</strong></p>
</div>

![Página principal de Tovena](docs/screenshots/landing.png)

| Embudo de ventas | Conversaciones | Agenda | Conversación en el móvil |
|---|---|---|---|
| ![Embudo de ventas](docs/screenshots/funil.png) | ![Conversaciones](docs/screenshots/conversas.png) | ![Agenda](docs/screenshots/agenda.png) | ![Conversación en el móvil](docs/screenshots/conversas-mobile.png) |

> [!IMPORTANT]
> Los datos de demostración (Estúdio Vento) son opcionales (`npm run seed:demo`) y el seed se rechaza con `TOVENA_ENV=production`. En producción, todos los proveedores (OpenRouter, SMTP/mailer, WAHA/Meta, Telegram, Instagram, voz, Stripe, Mercado Pago) salen de variables de entorno (ver `.env.example`).

## Qué es
Tovena es un SaaS multi-tenant para negocios que viven de horarios agendados, construido con **Cloudflare Workers**, **D1**, **Hono**, **Drizzle ORM**, **React 19 + Vite (TypeScript)** y un conjunto de **evals en Python (`pytest`/`ruff`)**. Toda conversación — widget web, WhatsApp (WAHA y Meta Cloud API), Telegram, DMs de Instagram o voz — se vuelve un lead en un embudo único (`Nova → Em conversa → Agendada → Cliente → Perdida`) con su canal de origen, vista de conversaciones, agenda, informe, exportaciones y cobro del plan. Toda la interfaz está disponible en pt-BR, inglés y español.

## Qué no es
- No es un chatbot sin límites: nunca inventa precios ni descuentos y pasa la conversación a una persona cuando no hay fuente en el catálogo.
- No es un ERP/CRM completo: se centra en responder rápido, calificar, agendar y cobrar el plan.

## Inicio rápido
```bash
npm ci
npm run db:migrate:local
npm run seed:demo
npm run dev
```
Abra `http://127.0.0.1:8791`. `seed:demo` (fixture en `tests/support/`, fuera del bundle del Worker) imprime las credenciales locales del negocio ficticio *Estúdio Vento*.

## Recorrido por el producto
- **Embudo** — cinco etapas, búsqueda, combobox de canal de origen con chips removibles, cajón del lead, "perdida" con motivo registrado y retomada en un clic, informe y exportaciones CSV en el menú `…`.
- **Conversaciones** — lista con filtro por canal, hilo con fuente citada, asumir por el equipo, extracción de comprobantes y panel bajo demanda con contexto del lead, su agenda y la trayectoria del agente.
- **Agenda** — agendar, reagendar, cancelar (con confirmación) y concluir atenciones; los conflictos se rechazan; cancelar el último horario futuro devuelve el lead a *Em conversa*.
- **Agente** — base de conocimiento con fuente de precio, tono, horario, confianza mínima, tokens MCP (crear/revocar).
- **Canales** — enciende y apaga cada canal, código del widget.
- **Cobro** — planes, Pix, tarjeta 2–12× (anual), mitad ahora / mitad después, cancelar un cobro abierto sin borrar pagos, comprobante emitido por el servidor, CSV de facturas.
- **Cuenta** — copia JSON completa del negocio.

## Qué valida
| Regla / entrada | Validación en servidor y cliente | Cobertura de pruebas |
|---|---|---|
| Registro e inicio de sesión (correo, contraseña de 8+ caracteres, correo único) | Esquemas Zod + PBKDF2-SHA256 | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Aislamiento entre cuentas (leads, agenda, exportaciones, comprobantes, facturas) | `requireAuth` + `tenant_id` en cada consulta; 404 para recursos ajenos | [tests/journey.test.ts](tests/journey.test.ts), [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| Documento del catálogo → citado en la conversación → lead en el embudo con canal de origen | RAG + `processInboundMessage` | [tests/journey.test.ts](tests/journey.test.ts) |
| Conflicto de horario, reagendar, cancelar devuelve el lead a *Em conversa* | `src/appointments/service.ts` compartido por REST y herramienta del agente | [tests/journey.test.ts](tests/journey.test.ts) |
| Recuperación de contraseña: correo real o 503 visible | `src/lib/smtp.ts`, `MailerNotConfiguredError` | [tests/smtp.test.ts](tests/smtp.test.ts) |
| El pago solo se confirma por el proveedor (webhook firmado → consulta al proveedor → valor verificado → idempotente) | HMAC + `webhook_events` + reclamo atómico del cobro | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Cancelar un cobro abierto nunca borra un pago; comprobante solo con pago | `cancelOpenInvoice`, `getInvoiceReceipt` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| Exportaciones por cuenta, fórmulas de hoja de cálculo neutralizadas, copia sin secretos | `src/lib/csv.ts`, `src/routes/exports.ts` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| Seed de demostración rechazado en producción; cookie `Secure` en https | `assertDemoSeedAllowed`, `isHttps` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts), [tests/journey.test.ts](tests/journey.test.ts) |
| Informe del embudo con datos reales | `buildFunnelReport` | [tests/exports-and-billing-state.test.ts](tests/exports-and-billing-state.test.ts) |
| Citas RAG, extracción de documentos, cuentas de cobro | `chunkDocument`, `extractDocumentFromText`, `calculateCheckoutAmounts` | [tests/rag-and-extraction.test.ts](tests/rag-and-extraction.test.ts), [tests/billing-and-channels.test.ts](tests/billing-and-channels.test.ts) |
| Token MCP y lista de herramientas permitidas | Hash del Bearer + `ALLOWED_MCP_TOOLS` | [tests/api-integration.test.ts](tests/api-integration.test.ts) |
| Recorridos de UI, diseño responsivo (390/768/1366/1440), movimiento reducido, interfaz en inglés | Playwright | [e2e/tovena.spec.ts](e2e/tovena.spec.ts) |
| Casos de evaluación de agente/RAG/rechazo/i18n | Runner Python sin conexión | [python/tests/test_evals.py](python/tests/test_evals.py) |

## Cómo probar
Los comandos que ejecuta el CI (`.github/workflows/ci.yml`), sin claves externas ni red:
```bash
npm run check
npm run test
npm run build
npm run test:e2e
npm run screenshots
cd python && uv run ruff check . && uv run pytest -q
```

## Configurar y publicar
1. Cree el D1 (`wrangler d1 create tovena-db`), ponga su id en `wrangler.toml` y aplique las migraciones con `wrangler d1 migrations apply tovena-db --remote`.
2. Defina los secretos con `wrangler secret put <NOMBRE>` (nombres en `.env.example`): `SESSION_SECRET`, `OPENROUTER_API_KEY` (modelo en `OPENROUTER_MODEL`), secretos de los canales y de los proveedores de correo/pago. Defina `APP_URL` con el origen https público y `TOVENA_ENV=production`.
3. **Correo (recuperación de contraseña):** `SMTP_HOST`, `SMTP_PORT` (587 STARTTLS, 465 TLS implícito), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`; o `MAILER_WEBHOOK_URL` (+ `MAILER_WEBHOOK_SECRET`). Sin ninguno, la recuperación falla de forma visible (HTTP 503).
4. **Pagos:** `MERCADOPAGO_ACCESS_TOKEN` y/o `STRIPE_SECRET_KEY`. La factura solo queda pagada cuando llega el webhook firmado y el proveedor confirma pago y valor. Webhooks: `https://<APP_URL>/api/webhooks/mercadopago` (`MERCADOPAGO_WEBHOOK_SECRET`) y `https://<APP_URL>/api/webhooks/stripe` (`STRIPE_WEBHOOK_SECRET`). Proveedor no configurado → HTTP 503 visible.
5. `npm run build` y luego `wrangler deploy`.

## Créditos y licencias
Iconos: [lucide-react](https://lucide.dev) (ISC). Fuentes: Bricolage Grotesque, Hanken Grotesk y Spline Sans Mono vía `@fontsource-variable` (SIL OFL 1.1). Banderas: flag-icons (MIT).

## Licencia
MIT — Edson Cantuaria A. Neto ([edsondev.com.br](https://edsondev.com.br)).
