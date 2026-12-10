# Architecture

Tumira follows a **feature-based, three-layer architecture** that mirrors the backend's domain modules. Every feature lives in its own folder and shares nothing with other features; shared code lives in `src/shared/`.

## System overview

```mermaid
flowchart LR
    subgraph Browser["Browser (Client)"]
        Pages["React Pages<br/>Server Components + Client Islands"]
        Cookie["httpOnly cookie<br/>wm_session"]
    end

    subgraph Vercel["Vercel (Next.js BFF)"]
        Middleware["Middleware<br/>session redirect"]
        ServerActions["Server Actions<br/>login, send, cancel"]
        APIClient["API Client<br/>http-client.ts"]
        Session["Session Manager<br/>cookie read/write"]
    end

    subgraph Render["Render (FastAPI API)"]
        Auth["Auth<br/>login, register, logout"]
        Transfers["Transfers<br/>send, cancel, settle"]
        Wallets["Wallets<br/>balance, entries"]
        Fees["Fees<br/>quote"]
    end

    Pages <-->|"HTML + RSC payload"| Vercel
    Cookie <-.->|"httpOnly, Secure, SameSite=Strict"| Session
    APIClient -->|"Authorization: Bearer JWT"| Render
```

## Three-layer dependency rule

```mermaid
flowchart TB
    app["src/app/<br/>Routes only: thin pages that compose features"]
    features["src/features/<br/>auth · wallets · transfers · recipients · reporting"]
    shared["src/shared/<br/>API client · session · UI · types · lib · config"]
    api["FastAPI backend"]

    app -->|"imports"| features
    features -->|"imports"| shared
    shared -->|"HTTP calls"| api

    app x--x|"never imports"| shared
    features x--x|"never imports each other"| features
```

Dependencies only point downward. Routes never import shared directly (they go through features). Features never import each other (if two features need the same code, it moves to shared).

## Feature folder shape

Each feature under `src/features/` follows a consistent structure:

```
src/features/transfers/
├── api/
│   ├── queries.ts      # Server-only reads (getTransfers, getTransfer)
│   └── actions.ts      # Server Actions (sendMoney, cancelTransfer)
├── components/
│   ├── send-money-form.tsx
│   ├── transfer-detail.tsx
│   ├── transfer-list.tsx
│   └── transfer-row.tsx
├── hooks/
│   └── use-poll-while-pending.ts
├── schemas.ts           # Zod validation (mirrors API constraints)
├── mappers.ts           # DTO to view-model transforms
├── types.ts             # Feature-specific types
└── index.ts             # Public API (barrel export)
```

Not every feature needs every file. Create only what the feature uses.

## Full folder layout

```
src/
├── app/                          # Routes only (thin)
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (app)/
│   │   ├── layout.tsx            # Session check, app shell
│   │   ├── loading.tsx           # Skeleton loading state
│   │   ├── dashboard/page.tsx
│   │   ├── send/page.tsx
│   │   ├── transfers/page.tsx
│   │   ├── transfers/[id]/page.tsx
│   │   └── statement/page.tsx
│   ├── error.tsx                 # Error boundary
│   ├── global-error.tsx          # Root error boundary
│   └── layout.tsx                # Root layout (fonts, theme)
├── features/
│   ├── auth/                     # Login, register, logout
│   ├── wallets/                  # Balance, statement entries
│   ├── transfers/                # Send, detail, history, cancel
│   ├── recipients/               # Recipient list for send form
│   └── reporting/                # Monthly summary
├── shared/
│   ├── api/                      # http-client, envelope, errors, pagination, idempotency
│   ├── session/                  # Cookie management (read, set, clear)
│   ├── types/                    # API DTOs
│   ├── ui/                       # shadcn/ui components
│   ├── components/               # App shell, page header, money text, status badge
│   ├── lib/                      # money.ts, dates.ts, cn.ts
│   └── config/                   # env.ts (Zod-validated), site.ts
├── mocks/                        # MSW mock API (dev/test only)
│   ├── handlers/                 # Route handlers per domain
│   ├── db.ts                     # In-memory seed data
│   └── server.ts                 # MSW server setup
├── instrumentation.ts            # Starts mocks when API_MOCKING=true
└── middleware.ts                 # Session cookie check + redirect
```

## Request flow

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant NextJS as Next.js (BFF)
    participant API as FastAPI

    User->>Browser: Click "Send money"
    Browser->>NextJS: GET /send (with wm_session cookie)
    NextJS->>NextJS: Read cookie, extract JWT
    NextJS->>API: GET /customers/{id}/recipients<br/>Authorization: Bearer JWT
    API-->>NextJS: { error: false, data: [...] }
    NextJS-->>Browser: Rendered HTML with recipient list

    User->>Browser: Fill form, click "Send USD 52.00"
    Browser->>NextJS: Server Action (with cookie)
    NextJS->>API: POST /transfers<br/>Idempotency-Key: uuid<br/>Authorization: Bearer JWT
    API-->>NextJS: { error: false, data: { id, status: "PENDING" } }
    NextJS-->>Browser: Redirect to /transfers/{id}

    loop Every 5 seconds while PENDING
        Browser->>NextJS: GET /transfers/{id} (RSC refresh)
        NextJS->>API: GET /transfers/{id}
        API-->>NextJS: { status: "PAID" }
        NextJS-->>Browser: Updated transfer detail
    end
```

## Key design decisions

| Decision | Rationale |
| --- | --- |
| **BFF pattern** | JWT never reaches the browser — httpOnly cookie only |
| **Server Components by default** | Data fetching on the server, minimal client JS |
| **`'use client'` only for interactivity** | Forms, polling, dialogs — as low in the tree as possible |
| **Decimal strings for money** | No `parseFloat` or `toFixed` anywhere; API strings displayed as-is |
| **Fee from the API** | `GET /fees/quote` provides the fee; never computed client-side |
| **Idempotency keys** | One UUID per form render, reused on retry, replaced only after success |
| **Cursor pagination** | No page numbers or totals — just "Load more" with the API's opaque cursor |

## Technology stack

| Category | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS |
| Components | shadcn/ui |
| Forms | React Hook Form + Zod |
| API types | openapi-typescript (generated) |
| Linting | ESLint + eslint-plugin-boundaries |
| Formatting | Prettier |
| Unit tests | Vitest + Testing Library |
| E2E tests | Playwright |
| Mock API | MSW (Mock Service Worker) |
| Package manager | pnpm |
| Runtime | Node.js 22 |
| Hosting | Vercel (web), Render (API) |
