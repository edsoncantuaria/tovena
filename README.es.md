<a id="readme-top"></a>

<div align="center">
  <img src="web/public/favicon.svg" alt="Logo de Kavren" width="80" height="80" />
  <h1>Kavren</h1>
  <p><strong>Vendedor con IA multicanal para clínicas, estudios, talleres y escuelas: widget web, WhatsApp, voz, Telegram y DMs de Instagram, con embudo, agenda y cobro.</strong></p>
  <p><a href="README.md">English</a> · <a href="README.pt-BR.md">Português (BR)</a> · <strong>Español</strong></p>
</div>

![Página principal de Kavren](docs/screenshots/landing.png)

| Embudo de ventas | Conversaciones (móvil) |
|---|---|
| ![Embudo de ventas](docs/screenshots/funil.png) | ![Conversaciones en el móvil](docs/screenshots/conversas-mobile.png) |


## Inicio rápido
```bash
npm ci
npm run db:migrate:local
npm run seed:demo   # fixture in tests/support
npm run dev
```

## Cómo probar
```bash
npm run check
npm run test
npm run build
npm run test:e2e
npm run screenshots
cd python && uv run ruff check . && uv run pytest -q
```

## Licencia
MIT — Edson Cantuaria A. Neto ([edsondev.com.br](https://edsondev.com.br)).
