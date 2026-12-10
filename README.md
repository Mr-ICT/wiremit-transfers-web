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

## Status

Work in progress. Setup, run and deploy instructions are added as each part lands.
