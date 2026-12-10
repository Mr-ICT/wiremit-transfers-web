# Deployment Guide

## Live application

| Component | URL | Platform |
| --- | --- | --- |
| **Web app** | https://wiremit-transfers-web.vercel.app/ | Vercel |
| **API** | https://wiremit-api.onrender.com | Render (free tier) |

> **Cold starts:** The API runs on Render's free tier. The first request after a period of inactivity may take 30-60 seconds while the service spins up. Subsequent requests respond in 1-3 seconds.

## Deployment architecture

```mermaid
flowchart TB
    subgraph GitHub["GitHub Repository"]
        main["main branch"]
        pr["Pull Request"]
    end

    subgraph Vercel["Vercel"]
        prod["Production<br/>wiremit-transfers-web.vercel.app"]
        preview["Preview Deployments<br/>*.vercel.app"]
    end

    subgraph Render["Render"]
        api["FastAPI<br/>wiremit-api.onrender.com"]
        pg["PostgreSQL"]
        worker["Background Worker<br/>settlement"]
    end

    main -->|"auto-deploy"| prod
    pr -->|"preview deploy"| preview
    prod -->|"HTTPS"| api
    preview -->|"HTTPS"| api
    api <--> pg
    worker <--> pg
```

## Vercel deployment

### Automatic deployments

- Pushes to `main` trigger a production deployment
- Pull requests get preview deployments with unique URLs
- Zero-downtime deployments with instant rollback

### Environment variables

Set these in Vercel project settings (**Settings > Environment Variables**). Never commit real values.

| Variable | Value | Description |
| --- | --- | --- |
| `API_URL` | `https://wiremit-api.onrender.com` | Backend API base URL (server-only) |
| `SESSION_COOKIE_SECURE` | `true` | Cookie requires HTTPS (always `true` on Vercel) |
| `API_MOCKING` | `false` | Must be `false` in production |
| `MOCK_SETTLEMENT_SECONDS` | — | Only used with mocks; leave unset in production |

### Build settings

| Setting | Value |
| --- | --- |
| Framework | Next.js |
| Build command | `pnpm build` |
| Output directory | `.next` |
| Install command | `pnpm install --frozen-lockfile` |
| Node.js version | 22.x |

### Security headers

The production build applies these headers via `next.config.ts`:

- **Content Security Policy** — restricts script/style/font/connect sources
- **X-Frame-Options: DENY** — prevents clickjacking
- **Referrer-Policy: no-referrer** — no referrer leaks
- **X-Content-Type-Options: nosniff** — prevents MIME sniffing
- **Strict-Transport-Security** — enforces HTTPS (Vercel only)
- **upgrade-insecure-requests** — upgrades HTTP to HTTPS (Vercel only)

## Local development

### Prerequisites

- Node.js 22+
- pnpm 9+
- Git

### Setup

```bash
# 1. Clone
git clone https://github.com/Mr-ICT/wiremit-transfers-web.git
cd wiremit-transfers-web

# 2. Install dependencies
pnpm install

# 3. Configure environment
cp .env.example .env.local
```

Edit `.env.local`:

```env
# Point to the hosted API (or localhost:8000 for local Docker)
API_URL=https://wiremit-api.onrender.com

# false for HTTP localhost
SESSION_COOKIE_SECURE=false

# true to use the built-in mock API instead of a real backend
API_MOCKING=false
```

### Running

```bash
# Development mode (with hot reload)
pnpm dev

# Production mode (what Vercel runs)
pnpm build && pnpm start
```

The app is available at `http://localhost:3000`.

### Using the mock API

To develop without a backend:

```env
API_MOCKING=true
MOCK_SETTLEMENT_SECONDS=5
```

The mock API implements the full contract with seeded demo data. It runs only on the server (never in the browser) and is blocked from starting in production.

### Available scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start development server with hot reload |
| `pnpm build` | Create production build |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Run ESLint (zero warnings policy) |
| `pnpm typecheck` | TypeScript type checking |
| `pnpm test` | Run Vitest unit tests |
| `pnpm e2e` | Run Playwright end-to-end tests |
| `pnpm gen:api` | Generate TypeScript types from OpenAPI schema |
| `pnpm format` | Format code with Prettier |

## CI/CD pipeline

The CI pipeline runs on every pull request:

```mermaid
flowchart LR
    Install["pnpm install<br/>--frozen-lockfile"] --> Lint["pnpm lint"]
    Lint --> Types["pnpm typecheck"]
    Types --> Test["pnpm test"]
    Test --> Build["pnpm build"]
    Build --> E2E["pnpm e2e"]
```

All checks must pass before merging. The pipeline uses a single `ci` job for branch protection.

## Troubleshooting

### First request is slow

The Render free tier puts the API to sleep after 15 minutes of inactivity. The first request wakes it up (cold start, 30-60 seconds). This is expected behaviour. Subsequent requests are fast (1-3 seconds).

### "We could not reach the server"

- Check the API is running: `curl https://wiremit-api.onrender.com/health`
- If the API is cold-starting, wait and retry
- The default API timeout is 30 seconds to accommodate cold starts

### Session expired

Sessions last 15 minutes (the JWT's lifetime). After expiry, the app redirects to the login page with "Your session has ended. Please log in again."

### Build fails locally

```bash
# Ensure correct Node version
node -v  # Should be 22.x

# Clean install
rm -rf node_modules .next
pnpm install
pnpm build
```
