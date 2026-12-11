# Contributing to Pronto

## Prerequisites
- Node.js 22+
- npm 10+
- Python 3.11+ and `uv` (for the offline evals suite)

## Local Setup
```bash
npm ci
npm run db:migrate:local
npm run seed:demo   # fixture in tests/support
npm run dev
```

## Verification Commands
Run the same checks enforced in CI before opening a pull request:
```bash
npm run check
npm run test
npm run build
npm run test:e2e
cd python && uv run ruff check . && uv run pytest -q
```

## Code Standards
- Keep production files under 300 lines (strictly below 500).
- No `any`, `@ts-ignore`, `TODO`, or `console.log` in `src/` or `web/`.
- Validate inputs on both server (Zod) and client with accessible inline errors.
- Keep commits small, focused, and written in Conventional Commits style.
