# API Integration

Tumira uses the Backend-for-Frontend (BFF) pattern. The browser never talks directly to the FastAPI backend — all API calls go through the Next.js server.

## Security model

```mermaid
flowchart LR
    subgraph Browser["Browser"]
        UI["React UI"]
        Cookie["wm_session cookie<br/>(httpOnly, Secure, SameSite=Strict)"]
    end

    subgraph BFF["Next.js Server (BFF)"]
        Actions["Server Actions"]
        Queries["Server Queries"]
        Client["API Client<br/>http-client.ts"]
        SessionMgr["Session Manager<br/>shared/session/"]
    end

    subgraph API["FastAPI Backend"]
        AuthAPI["POST /auth/login"]
        CRUD["REST Endpoints"]
    end

    UI -->|"form submit"| Actions
    UI -->|"page load"| Queries
    Actions --> Client
    Queries --> Client
    Client -->|"Authorization: Bearer JWT"| API
    Cookie <-.->|"read/write"| SessionMgr
    SessionMgr <-.->|"extract JWT"| Client
```

### What stays on the server

- The JWT token (never sent to the browser)
- The API URL (`API_URL` is not `NEXT_PUBLIC_`)
- All `fetch()` calls to the backend
- Error details beyond user-facing messages

### What reaches the browser

- An httpOnly session cookie (browser cannot read it via JavaScript)
- Rendered HTML and RSC payloads (data already fetched server-side)
- Error messages and field validation errors (from the API's envelope)

## API envelope

Every API response follows the same envelope format:

```typescript
// Success
{
  "error": false,
  "data": { ... },
  "message": "Transfer created.",
  "pagination": { "nextCursor": "..." }  // only on list endpoints
}

// Error
{
  "error": true,
  "code": "INSUFFICIENT_FUNDS",
  "message": "Your balance is too low for this transfer.",
  "errors": [
    { "field": "amount", "message": "Exceeds available balance" }
  ],
  "requestId": "req_abc123"
}
```

The API client (`http-client.ts`) parses every response through `envelope.ts`, which:
- Returns typed `data` on success
- Throws `ApiError` on failure, carrying `code`, `message`, `fieldErrors`, and `requestId`

## Endpoint map

```mermaid
flowchart TB
    subgraph Auth
        login["POST /auth/login"]
        register["POST /auth/register"]
        logout["POST /auth/logout"]
    end

    subgraph Customer
        me["GET /me"]
        wallet["GET /customers/{id}/wallet"]
        entries["GET /customers/{id}/wallet/entries"]
        summary["GET /customers/{id}/summary"]
        recipients["GET /customers/{id}/recipients"]
        transfers["GET /customers/{id}/transfers"]
    end

    subgraph Transfer
        create["POST /transfers"]
        detail["GET /transfers/{id}"]
        events["GET /transfers/{id}/events"]
        cancel["PATCH /transfers/{id}/cancel"]
    end

    subgraph Fees
        quote["GET /fees/quote?amount=X"]
    end
```

| Screen | Endpoints called |
| --- | --- |
| Login | `POST /auth/login` |
| Register | `POST /auth/register` → `POST /auth/login` |
| Dashboard | `GET /me`, `GET /customers/{id}/wallet`, `GET /customers/{id}/summary`, `GET /customers/{id}/transfers?limit=5` |
| Send money | `GET /customers/{id}/recipients`, `GET /fees/quote?amount=X`, `POST /transfers` |
| Transfer detail | `GET /transfers/{id}`, `GET /transfers/{id}/events` |
| Transfer history | `GET /customers/{id}/transfers?status=&direction=&cursor=` |
| Statement | `GET /customers/{id}/wallet`, `GET /customers/{id}/wallet/entries` |
| Logout | `POST /auth/logout` |

## Error handling

```mermaid
flowchart TD
    Request["API Request"] --> Response{Response?}
    Response -->|"error: false"| Success["Return typed data"]
    Response -->|"error: true"| ApiError["Throw ApiError"]
    Response -->|"Network failure"| NetworkError["Throw NetworkError<br/>'We could not reach the server'"]
    Response -->|"Timeout"| TimeoutError["Throw TimeoutError<br/>'The request timed out'"]

    ApiError --> Code{Error code?}
    Code -->|"UNAUTHENTICATED"| ClearSession["Clear cookie<br/>Redirect to /login"]
    Code -->|"VALIDATION_ERROR"| FieldErrors["Show field errors<br/>under inputs"]
    Code -->|"Other"| ShowMessage["Show API message<br/>at top of form"]
```

**Rules:**
- Switch on `code`, never on `message`
- Show `message` to users exactly as the API sends it
- Show `fieldErrors` under matching form inputs
- Network failures show a generic "We could not reach the server. Try again."
- Never show stack traces, raw JSON, or error codes alone
- `UNAUTHENTICATED` (401) always clears the cookie and redirects to login

## Idempotency

The send money form uses idempotency keys to prevent double-sends:

```mermaid
sequenceDiagram
    participant Form as Send Money Form
    participant Action as Server Action
    participant API as FastAPI

    Form->>Form: Generate UUID (on render)
    Form->>Action: Submit (amount, recipient, idempotencyKey)
    Action->>API: POST /transfers<br/>Idempotency-Key: uuid

    alt First submission
        API-->>Action: 201 Created (PENDING)
        Action-->>Form: Redirect to /transfers/{id}
    else Double-click (same key)
        API-->>Action: 200 REPLAYED (same transfer)
        Action-->>Form: Redirect to /transfers/{id}
    end

    Note over Form: New key generated only after<br/>successful send or form edit
```

- One UUID per form render
- Reused on retry (timeout, network error)
- Replaced only after a successful send or when the user edits the form
- The API returns `200 REPLAYED` for duplicate keys instead of creating a second transfer

## Mock API

For development without a backend, set `API_MOCKING=true`. The MSW mock API:

- Implements the full contract (paths, envelope, messages, codes, pagination)
- Runs only on the Node.js server, never in the browser
- Is blocked from starting in production mode
- Uses in-memory seed data (4 demo customers, transfers, wallet entries)
- Simulates settlement delay (`MOCK_SETTLEMENT_SECONDS`, default 5 seconds)
