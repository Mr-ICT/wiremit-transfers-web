# Tumira — Wiremit Transfers Web

A production-ready web application for the Wiremit money transfers service. Customers log in, see their USD wallet balance, send money to other registered customers with live fee quotes, watch transfers settle in real-time, cancel pending transfers, and browse their full history and statement.

**Live app:** https://wiremit-transfers-web.vercel.app/

**Backend API:** https://wiremit-api.onrender.com (FastAPI, [source](https://github.com/Mr-ICT/wiremit-transfers-api))

> The API runs on Render's free tier. Expect a **cold start of 30-60 seconds** on the first request after inactivity. Subsequent requests respond in 1-3 seconds.

## Architecture

Tumira is a Next.js **backend-for-frontend (BFF)** over a FastAPI backend. The JWT session token lives in an httpOnly cookie on the Next.js server and **never reaches browser JavaScript** — the pattern a real money application uses.

```mermaid
flowchart LR
    B["Browser<br/>Pages & Forms<br/>Holds only a session cookie"]
    N["Next.js on Vercel<br/>(BFF)<br/>Reads cookie, adds JWT<br/>to every API call"]
    A["FastAPI on Render<br/>Auth, transfers, wallets<br/>Owns every money rule"]

    B <-->|"httpOnly cookie<br/>Secure, SameSite=Strict"| N
    N <-->|"Authorization: Bearer JWT<br/>JSON envelope"| A
```

**Three layers, strict dependency direction:**

```mermaid
flowchart TB
    app["src/app/<br/>Routes — thin pages that compose features"]
    subgraph features["src/features/"]
        auth["auth"]
        wallets["wallets"]
        transfers["transfers"]
        recipients["recipients"]
        reporting["reporting"]
    end
    shared["src/shared/<br/>API client · session · UI · types · config"]
    api["FastAPI Backend"]

    app --> features --> shared --> api
```

Routes import features. Features import shared. No cross-feature imports. See [Architecture docs](docs/architecture.md) for the full folder layout, request flow diagrams, and design decisions.

## Pages

| Route | What it does |
| --- | --- |
| `/login` | Email + password authentication |
| `/register` | Create a new account (starts with USD 2,500.00) |
| `/dashboard` | Balance, monthly sent/fees summary, last 5 transfers |
| `/send` | Send money: recipient picker, live fee quote, review step, confirm |
| `/transfers` | Transfer history with sent/received tabs and status filter |
| `/transfers/[id]` | Transfer detail with live polling, timeline, cancel button |
| `/statement` | Wallet entries with signed amounts and running balance |

### Send money flow

```mermaid
flowchart LR
    A["Select<br/>recipient"] --> B["Enter<br/>amount"]
    B --> C["Review<br/>summary"]
    C --> D["Confirm<br/>& send"]
    D --> E["Watch<br/>settle"]

    style A fill:#1a1a2e,stroke:#10b981
    style B fill:#1a1a2e,stroke:#10b981
    style C fill:#1a1a2e,stroke:#10b981
    style D fill:#1a1a2e,stroke:#10b981
    style E fill:#1a1a2e,stroke:#10b981
```

The fee shown before sending comes from `GET /fees/quote` — never computed in the browser. Each form render gets a unique idempotency key, so a double-click replays instead of sending twice.

## BFF and cookie security

- The JWT from the API **never reaches the browser**. It lives in a `wm_session` httpOnly cookie (`Secure` in production, `SameSite=Strict`).
- Only `src/shared/session/` reads or writes the cookie.
- `src/shared/api/http-client.ts` is the **single place** that calls the API, adding the `Authorization` header server-side.
- No environment variable is prefixed `NEXT_PUBLIC_`, so nothing leaks to the client bundle.
- Security headers in `next.config.ts`: CSP, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, HSTS on Vercel.

See [API Integration docs](docs/api-integration.md) for the full security model, error handling flow, and idempotency design.

## Stack

| Category | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, Partial Prerendering) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS, dark-only theme |
| Components | shadcn/ui |
| Forms | React Hook Form + Zod |
| Mock API | MSW (Mock Service Worker) |
| Unit tests | Vitest + Testing Library |
| E2E tests | Playwright |
| Package manager | pnpm |
| Runtime | Node.js 22 |
| Web hosting | Vercel |
| API hosting | Render (free tier) |

## Local setup

```bash
# 1. Clone and install
git clone https://github.com/Mr-ICT/wiremit-transfers-web.git
cd wiremit-transfers-web
pnpm install

# 2. Configure environment
cp .env.example .env.local
```

Edit `.env.local`:

```env
API_URL=https://wiremit-api.onrender.com
SESSION_COOKIE_SECURE=false
API_MOCKING=false
```

```bash
# 3. Run
pnpm dev          # Development: http://localhost:3000
# or
pnpm build && pnpm start   # Production mode
```

### Using the mock API (no backend needed)

```env
API_MOCKING=true
MOCK_SETTLEMENT_SECONDS=5
```

The built-in MSW mock implements the full API contract with seeded demo data. It runs only on the server and is blocked in production. This enabled parallel development of the web app and API against a frozen contract.

### Demo accounts

| Name | Email | Password |
| --- | --- | --- |
| Chipo Moyo | chipo@demo.wiremit.test | Demo-Pass-2026! |
| Tendai Sibanda | tendai@demo.wiremit.test | Demo-Pass-2026! |

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start dev server with hot reload |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build |
| `pnpm lint` | ESLint (zero warnings policy) |
| `pnpm typecheck` | TypeScript strict check |
| `pnpm test` | Vitest unit tests |
| `pnpm e2e` | Playwright end-to-end tests |
| `pnpm gen:api` | Generate TypeScript types from OpenAPI schema |
| `pnpm format` | Prettier formatting |

## Deployment

Hosted on **Vercel**, linked to this GitHub repository:

- `main` deploys to production at https://wiremit-transfers-web.vercel.app/
- Pull requests get preview deployments

### Environment variables (set in Vercel, never committed)

| Variable | Production value | Description |
| --- | --- | --- |
| `API_URL` | `https://wiremit-api.onrender.com` | Server-only API base URL |
| `SESSION_COOKIE_SECURE` | `true` | Cookie requires HTTPS |
| `API_MOCKING` | `false` | Must be `false` in production |

See [Deployment docs](docs/deployment.md) for the full deployment guide, CI pipeline, security headers, and troubleshooting.

## Key design decisions

| Decision | Rationale |
| --- | --- |
| **BFF pattern** | JWT never in the browser — httpOnly cookie only |
| **Server Components** | Data fetching on the server, minimal client JavaScript |
| **Decimal strings** | No `parseFloat` or `toFixed` anywhere; API strings displayed as-is |
| **Fee from the API** | `GET /fees/quote` provides the fee; never computed client-side |
| **Idempotency keys** | One UUID per form render, reused on retry, replaced after success |
| **Cursor pagination** | No page numbers or totals — "Load more" with the API's opaque cursor |
| **Dark-only theme** | Flat, compact, no shadows or gradients |
| **Feature-based architecture** | One folder per backend module; no cross-feature imports |

## Documentation

| Document | Description |
| --- | --- |
| [Architecture](docs/architecture.md) | System design, folder layout, request flow, technology stack |
| [Deployment](docs/deployment.md) | Vercel setup, environment variables, CI/CD, troubleshooting |
| [User Manual](docs/user-manual.md) | End-user guide for every screen and feature |
| [API Integration](docs/api-integration.md) | BFF security model, endpoint map, error handling, idempotency |
