# Tumira — Wiremit Transfers Web

Web app for the Wiremit transfers service. Customers log in, see their USD wallet, send money to
other registered customers, watch transfers settle, cancel pending ones, and read their history and
statement.

It is a Next.js backend-for-frontend (BFF) over the
[Wiremit Transfers API](https://github.com/Mr-ICT/wiremit-transfers-api): the session token lives in
an httpOnly cookie on the Next.js server and never reaches browser JavaScript.

## Architecture

```
Browser ──HTTPS──▶ Next.js (Vercel) ──HTTPS──▶ FastAPI (Render)
                       │
                 httpOnly cookie
                 (session JWT)
```

**Three layers:**

| Layer | Path | Responsibility |
| --- | --- | --- |
| Routes | `src/app/` | Thin pages: read params, call feature queries, compose JSX |
| Features | `src/features/` | `auth`, `wallets`, `transfers`, `recipients`, `reporting` — each has its own API queries, server actions, components, schemas |
| Shared | `src/shared/` | API client, session management, UI primitives, config |

Dependencies only point inward: routes → features → shared.

## BFF and cookie security

- The JWT from the API never reaches the browser. It lives in a `wm_session` httpOnly cookie
  (`Secure` in production, `SameSite=Strict`).
- Only `src/shared/session/` reads or writes the cookie.
- `src/shared/api/http-client.ts` is the single place that calls the API, adding the
  `Authorization` header server-side.
- No environment variable is prefixed `NEXT_PUBLIC_`, so nothing leaks to the client bundle.
- Security headers in `next.config.ts`: CSP, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
  `X-Content-Type-Options: nosniff`, HSTS in production.

## Mock API for parallel development

The app includes a built-in MSW (Mock Service Worker) mock that implements the full API contract.
Set `API_MOCKING=true` to use it — the real API is never called. This allowed the web app to be
developed in parallel with the API, against a frozen contract.

Mocks run only on the Node.js server (never in the browser) and are blocked in production.

## Pages

| Route | What it does |
| --- | --- |
| `/login`, `/register` | Authentication with email and password |
| `/dashboard` | Balance, monthly sent/fees summary, last 5 transfers |
| `/send` | Send money: recipient picker, live fee quote, confirm step |
| `/transfers` | Transfer history with sent/received tabs and status filter |
| `/transfers/[id]` | Transfer detail with live polling, timeline, cancel |
| `/statement` | Wallet entries with signed amounts and running balance |

## Stack

Next.js 16 (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui, React Hook Form + Zod,
MSW, Vitest + Testing Library, Playwright, pnpm, Node 22, Vercel.

## Local setup

```bash
# Clone and install
git clone https://github.com/Mr-ICT/wiremit-transfers-web.git
cd wiremit-transfers-web
pnpm install

# Configure
cp .env.example .env.local
# Edit .env.local:
#   API_URL=https://wiremit-api.onrender.com   (or http://localhost:8000 for local Docker)
#   API_MOCKING=true                           (to use the built-in mock instead)
#   SESSION_COOKIE_SECURE=false                (for http://localhost)

# Run
pnpm dev          # http://localhost:3000
```

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm build` | Production build |
| `pnpm lint` | ESLint (zero warnings) |
| `pnpm typecheck` | TypeScript check |
| `pnpm test` | Vitest unit tests |
| `pnpm e2e` | Playwright end-to-end tests |
| `pnpm gen:api` | Generate API types from the OpenAPI schema |
| `pnpm format` | Prettier format |

## Deploy

Hosted on Vercel, linked to this GitHub repository:

- `main` deploys to production.
- Pull requests get preview deployments.

Environment variables are set in Vercel project settings (never committed):

| Variable | What it does |
| --- | --- |
| `API_URL` | Server-only base URL of the Wiremit Transfers API |
| `SESSION_COOKIE_SECURE` | `true` on Vercel (cookie only sent over HTTPS) |
| `API_MOCKING` | `false` in production; `true` for mock-based previews |
| `MOCK_SETTLEMENT_SECONDS` | How long a mocked transfer stays pending |

## Decisions

- **BFF pattern**: JWT never in the browser — server-side cookie only.
- **Decimal strings for money**: no float math anywhere in the browser. The API's 2-decimal
  strings are displayed as-is.
- **Fee from the API**: the fee shown before sending comes from `GET /fees/quote`, never computed
  client-side.
- **Idempotency keys**: one UUID per form render, reused on retry, so double-clicks replay instead
  of sending twice.
- **Cursor pagination**: no page numbers or totals — just "Load more" with the API's opaque cursor.
- **Dark-only theme**: flat, compact, no shadows or gradients.

## Next steps

- Generate types from the live OpenAPI schema (`pnpm gen:api`) once fully deployed.
- Add more unit tests for edge cases (money formatting, schema boundaries, error handling).
- Add CI pipeline with lint, typecheck, test, build, and Playwright against Vercel preview.
- Mobile polish pass and accessibility audit.
