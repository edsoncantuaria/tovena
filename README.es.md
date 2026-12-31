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
- **Integraciones** — configuración por entorno (`sandbox`/`production`) de `tenant_ref` y secreto cifrado del ecosistema, endpoints públicos y registro de eventos recibidos con reenvío de callback.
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
| Ecosistema v1 (`lead.ganho` → `followup.criado`, Standard Webhooks, idempotencia, callback con retry/SSRF, aislamiento) | `src/ecosystem/*`, `src/routes/ecosystem.ts` | [tests/ecosystem.test.ts](tests/ecosystem.test.ts) |
| Recorridos de UI, diseño responsivo (390/768/1366/1440), movimiento reducido, interfaz en inglés | Playwright | [e2e/tovena.spec.ts](e2e/tovena.spec.ts) |
| Casos de evaluación de agente/RAG/rechazo/i18n | Runner Python sin conexión | [python/tests/test_evals.py](python/tests/test_evals.py) |

## Integraciones y contrato del ecosistema (v1)
Tovena actúa como destino del flujo piloto `lead.ganho → followup.criado` en el ecosistema, con aislamiento estricto por empresa (`tenant_id`) y entorno (`sandbox` y `production`).

- **Descubrimiento público:** `GET /.well-known/ecossistema.json` expone `contract_version: 1`, entornos (`sandbox`, `production`), consumo (`["lead.ganho"]`), emisión (`["followup.criado"]`), endpoints y esquema de firma (`standard-webhooks`), sin secretos.
- **Ingesta de eventos:** `POST /api/ecossistema/eventos` recibe el sobre JSON v1 (`id`, `type`, `version: 1`, `occurred_at`, `source`, `environment`, `tenant_ref`, `correlation_id`, `causation_id`, `idempotency_key`, `data`, `links.status_callback`).
- **Firma Standard Webhooks:** cabeceras `webhook-id`, `webhook-timestamp` (segundos, tolerancia de ±5 minutos) y `webhook-signature` (`v1,<base64>` HMAC-SHA256 sobre `${webhook-id}.${webhook-timestamp}.${cuerpo_bruto}`). Admite secretos `whsec_<base64>` y UTF-8 crudo, múltiples firmas separadas por espacio y comparación en tiempo constante. Origen, entorno, `tenant_ref` o firma inválidos devuelven `401` genérico sin efectos secundarios.
- **Idempotencia:** repeticiones con la misma `idempotency_key` o el mismo `webhook-id` en el mismo tenant/entorno devuelven `200` con los mismos `lead_id` y `appointment_id`, sin duplicar leads, citas ni callbacks ya enviados. Eventos fuera del piloto devuelven `202` (`ignorado`) sin efecto.
- **Callback de estado:** tras procesar `lead.ganho`, envía un `POST` firmado a `links.status_callback` con `type: "followup.criado"` (`causation_id` igual al `id` recibido e `idempotency_key: "tovena:followup:<id>"`), hasta 3 intentos con espera corta, protección SSRF (en `production` exige HTTPS público; en `sandbox` permite `http://localhost` y `http://127.0.0.1`) y reenvío manual en `POST /api/ecossistema/eventos/:id/reenviar-callback`. El fallo del callback no revierte el lead ni la cita y queda visible en el registro de **Integraciones**.
- **Secretos y minimización de datos:** los secretos se cifran en reposo (AES-GCM) con `ECOSYSTEM_CONFIG_KEY` (32 bytes en base64) o, en su ausencia, derivando de `SESSION_SECRET`; sin ninguna de las dos, guardar un secreto devuelve `503`. El secreto nunca vuelve a mostrarse en la API, la UI ni los registros. El registro guarda solo el mínimo operativo, sin payloads personales completos.

### API de módulo (shell Ostiva)
El shell Ostiva consulta y actualiza seguimientos de Tovena sin inicio de sesión separado, autenticado mediante `Authorization: Bearer <clave_de_modulo>` acotada por empresa y entorno (`sandbox` o `production`). Las claves (`tov_mod_...`) se generan en **Integraciones** o vía `POST /api/ecossistema/modulo/chaves`, se muestran una sola vez y se guardan solo como hash SHA-256.

- **Descubrimiento:** `GET /.well-known/ecossistema.json` incluye el bloque `module` con `endpoints`, `scopes` (`["followups:read", "followups:write"]`) y `auth: "bearer-api-key"`.
- **Gestión (sesión autenticada):** `POST /api/ecossistema/modulo/chaves`, `GET /api/ecossistema/modulo/chaves` (solo prefijo enmascarado y metadatos) y `DELETE /api/ecossistema/modulo/chaves/:id`.
- **Consumo (Bearer API key, sin sesión):**
  - `GET /api/ecossistema/modulo/followups` (alcance `followups:read`, filtro opcional `?status=confirmed|done|cancelled`) — devuelve solo seguimientos creados por el ecosistema de ese tenant y entorno.
  - `GET /api/ecossistema/modulo/followups/:id` (alcance `followups:read`).
  - `POST /api/ecossistema/modulo/followups/:id/concluir` (alcance `followups:write`) — marca el seguimiento como `done` en la Agenda.
  - `POST /api/ecossistema/modulo/followups/:id/remarcar` (alcance `followups:write`, cuerpo `{"starts_at":"2026-12-28T14:00:00"}`) — conserva la duración, valida fecha futura y conflictos de agenda.
- **Errores:** clave inválida o revocada → `401`; alcance faltante → `403`; seguimiento de otro tenant/entorno → `404`; conflicto o ya cerrado → `409`.

```bash
curl -H "Authorization: Bearer tov_mod_<EJEMPLO>" \
  https://<APP_URL>/api/ecossistema/modulo/followups?status=confirmed
```

```json
{
  "environment": "sandbox",
  "followups": [
    {
      "id": "apt_ejemplo",
      "lead": { "id": "led_ejemplo", "nome": "Marina Duarte", "contato": "+55 11 98888-1122" },
      "title": "Follow-up ostiva: Marina Duarte",
      "starts_at": "2026-12-28T14:00:00",
      "ends_at": "2026-12-28T14:30:00",
      "status": "confirmed",
      "correlation_id": "corr_piloto_001",
      "origem": "ostiva"
    }
  ]
}
```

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

Al actualizar una base D1 existente, aplique todas las migraciones pendientes antes del despliegue, incluidas `migrations/0004_lost_reason_and_agenda_index.sql` (motivo de pérdida en los leads e índice en las citas) y `migrations/0005_ecosystem.sql` (configuración y eventos de las integraciones del ecosistema).
1. Cree el D1 (`wrangler d1 create tovena-db`), ponga su id en `wrangler.toml` y aplique las migraciones con `wrangler d1 migrations apply tovena-db --remote`.
2. Defina los secretos con `wrangler secret put <NOMBRE>` (nombres en `.env.example`): `SESSION_SECRET`, `OPENROUTER_API_KEY` (modelo en `OPENROUTER_MODEL`), secretos de los canales y de los proveedores de correo/pago. Defina `APP_URL` con el origen https público y `TOVENA_ENV=production`.
3. **Correo (recuperación de contraseña):** `SMTP_HOST`, `SMTP_PORT` (587 STARTTLS, 465 TLS implícito), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`; o `MAILER_WEBHOOK_URL` (+ `MAILER_WEBHOOK_SECRET`). Sin ninguno, la recuperación falla de forma visible (HTTP 503).
4. **Pagos:** `MERCADOPAGO_ACCESS_TOKEN` y/o `STRIPE_SECRET_KEY`. La factura solo queda pagada cuando llega el webhook firmado y el proveedor confirma pago y valor. Webhooks: `https://<APP_URL>/api/webhooks/mercadopago` (`MERCADOPAGO_WEBHOOK_SECRET`) y `https://<APP_URL>/api/webhooks/stripe` (`STRIPE_WEBHOOK_SECRET`). Proveedor no configurado → HTTP 503 visible.
5. `npm run build` y luego `wrangler deploy`.

## Créditos y licencias
Iconos: [lucide-react](https://lucide.dev) (ISC). Fuentes: Plus Jakarta Sans y JetBrains Mono vía `@fontsource-variable` (SIL OFL 1.1). Banderas: flag-icons (MIT).

## Licencia
MIT — Edson Cantuaria A. Neto ([edsondev.com.br](https://edsondev.com.br)).
