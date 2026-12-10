# Tumira — Wiremit Transfers Web

Web app for the Wiremit transfers service. Customers log in, see their USD wallet, send money to
other registered customers, watch transfers settle, cancel pending ones, and read their history and
statement.

It is a Next.js backend-for-frontend (BFF) over the
[Wiremit Transfers API](https://github.com/Mr-ICT/wiremit-transfers-api): the session token lives in
an httpOnly cookie on the Next.js server and never reaches browser JavaScript.

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, React Hook Form + Zod, Vitest,
Playwright, pnpm, Vercel.

## Deploy

The app is hosted on Vercel, linked to this GitHub repository:

- `main` deploys to production.
- Every pull request gets its own preview deployment, linked on the PR.

Environment variables are set in the Vercel project settings (separately for Production and
Preview). Their values never go in the repository; `.env.example` lists them with local defaults.

| Variable | What it does |
| --- | --- |
| `API_URL` | Server-only base URL of the Wiremit Transfers API (HTTPS when hosted) |
| `SESSION_COOKIE_SECURE` | `true` on Vercel so the session cookie is only sent over HTTPS |
| `API_MOCKING` | `true` serves a built-in mock of the API instead of calling `API_URL` |
| `MOCK_SETTLEMENT_SECONDS` | How long a mocked transfer stays pending before it settles |

Previews run with `API_MOCKING=true` until the API is hosted. Production must always keep
`API_MOCKING=false`. Nothing is prefixed `NEXT_PUBLIC_`, so no variable reaches the browser.

Every response carries security headers set in `next.config.ts`: a Content Security Policy,
`X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, and
`Strict-Transport-Security` in production.

## Status

Work in progress. Setup, run and deploy instructions are added as each part lands.
