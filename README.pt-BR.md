<a id="readme-top"></a>

<div align="center">
  <img src="web/public/favicon.svg" alt="Logo do Kavren" width="80" height="80" />
  <h1>Kavren</h1>
  <p><strong>Vendedor com IA multicanal para clínicas, estúdios, oficinas e escolas: widget do site, WhatsApp, voz, Telegram e DMs do Instagram, com funil, agenda e cobrança.</strong></p>
  <p>Responde leads em segundos citando a fonte exata do catálogo, agenda direto na agenda do negócio, extrai comprovantes para o time aprovar e passa para o time quando precisa.</p>
  <p>
    <a href="#inicio-rapido">Início rápido</a> ·
    <a href="#o-que-valida">O que valida</a> ·
    <a href="#como-testar">Como testar</a> ·
    <a href="docs/decisions.md">Decisões</a> ·
    <a href="LICENSE">Licença</a>
  </p>
  <p><a href="README.md">English</a> · <strong>Português (BR)</strong> · <a href="README.es.md">Español</a></p>
</div>

![Página inicial do Kavren](docs/screenshots/landing.png)

| Funil de vendas | Conversas (celular) |
|---|---|
| ![Funil de vendas](docs/screenshots/funil.png) | ![Conversas no celular](docs/screenshots/conversas-mobile.png) |


> [!IMPORTANT]
> Os dados de demonstração (*Estúdio Vento*) são opcionais via `npm run seed:demo`. Em produção, todos os provedores reais (OpenRouter, e-mail, WAHA/Meta, Telegram, Instagram, Voz, Stripe e Mercado Pago) são configurados por variáveis de ambiente (`.env.example`).

## O que é
O Kavren é um SaaS multi-tenant para negócios que vivem de hora marcada, construído com **Cloudflare Workers**, **D1**, **Hono**, **Drizzle ORM**, **React 19 + Vite (TypeScript)** e uma suíte de **evals em Python (`pytest`/`ruff`)**. Todos os canais convergem para um funil único (`Nova → Em conversa → Agendada → Cliente → Perdida`) e uma caixa de conversas com citações, trajetória do agente e revisão de comprovantes.

## O que não é
- Não inventa preço nem desconto: sem fonte confirmada na base de conhecimento, encaminha para atendimento humano.
- Não substitui um ERP completo: foca em resposta rápida, qualificação, agendamento e cobrança de planos.

## Início rápido
```bash
npm ci
npm run db:migrate:local
npm run seed:demo
npm run dev
```
Abra `http://127.0.0.1:8791`. O script opcional `seed:demo` (fixture em `tests/support/`, fora do bundle do Worker) imprime as credenciais locais do negócio fictício *Estúdio Vento*.

## O que valida
- Cadastro, login e recuperação de senha por e-mail de uso único (falha visível em HTTP 503 sem servidor de e-mail configurado).
- Isolamento estrito por dono (`tenant_id`) em leads, mensagens, base de conhecimento, canais, faturas e servidor MCP.
- Parcelamento 2–12× exclusivo para pacotes anuais; plano mensal com Pix ou metade agora e metade em 15 dias.
- Verificação de assinatura HMAC-SHA256 e idempotência de webhooks (Meta, Stripe, WAHA, Telegram, Mercado Pago).
- Extração estruturada de comprovantes/orçamentos com `needs_review` e revisão humana no painel.

## Como testar
```bash
npm run check
npm run test
npm run build
npm run test:e2e
npm run screenshots
cd python && uv run ruff check . && uv run pytest -q
```

## Licença
MIT — Edson Cantuaria A. Neto ([edsondev.com.br](https://edsondev.com.br)).

## Configuração e deploy
1. Crie o D1 (`wrangler d1 create kavren-db`), coloque o id em `wrangler.toml` e aplique as migrações com `wrangler d1 migrations apply kavren-db --remote`.
2. Defina os segredos com `wrangler secret put <NOME>` (nomes em `.env.example`): `SESSION_SECRET`, `OPENROUTER_API_KEY` (modelo em `OPENROUTER_MODEL`), segredos dos canais e dos provedores abaixo. `APP_URL` é a origem https pública.
3. **E-mail (recuperação de senha):** `SMTP_HOST`, `SMTP_PORT` (587 = STARTTLS, 465 = TLS direto), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` enviam por socket TCP real (`cloudflare:sockets`); alternativamente `MAILER_WEBHOOK_URL` (+ `MAILER_WEBHOOK_SECRET`) para uma ponte HTTP. Sem nenhum dos dois, a recuperação falha de forma visível (HTTP 503).
4. **Pagamentos:** defina `MERCADOPAGO_ACCESS_TOKEN` e/ou `STRIPE_SECRET_KEY`. O checkout é criado no provedor; a fatura só vira paga depois do webhook assinado e da confirmação do pagamento e do valor junto ao provedor. Aponte os webhooks para `https://<APP_URL>/api/webhooks/mercadopago` (`MERCADOPAGO_WEBHOOK_SECRET`, HMAC `x-signature`) e `https://<APP_URL>/api/webhooks/stripe` (`STRIPE_WEBHOOK_SECRET`, eventos `checkout.session.*`). Parcelamento no cartão (2–12×) só no anual; "metade agora, metade depois" abre um segundo checkout para o saldo.
5. `npm run build` e `wrangler deploy`.
