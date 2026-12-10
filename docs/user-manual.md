# User Manual

Tumira is a web application for sending money between registered customers. This guide walks you through every feature of the application.

## Getting started

### Accessing the application

Open your browser and navigate to:

- **Live:** https://wiremit-transfers-web.vercel.app/
- **Local development:** http://localhost:3000

> **Note:** The backend API runs on Render's free tier. If this is your first visit in a while, the first page load may take 30-60 seconds while the API wakes up. After that, everything is fast.

### Demo accounts

Two demo accounts are available for testing:

| Name | Email | Password |
| --- | --- | --- |
| Chipo Moyo | chipo@demo.wiremit.test | Demo-Pass-2026! |
| Tendai Sibanda | tendai@demo.wiremit.test | Demo-Pass-2026! |

On the login page, click **"Fill Chipo's credentials"** to auto-fill the demo account.

## User flow

```mermaid
flowchart TD
    Start([Open App]) --> Login[Log in]
    Login --> Dashboard[Dashboard]
    Dashboard --> Send[Send money]
    Dashboard --> Transfers[View transfers]
    Dashboard --> Statement[View statement]
    Send --> Review[Review transfer]
    Review --> Confirm[Confirm & send]
    Confirm --> Detail[Transfer detail]
    Detail -->|"PENDING"| Poll{Polling...}
    Poll -->|"settled"| Final[PAID or FAILED]
    Detail -->|"cancel"| Cancelled[CANCELLED]
    Transfers --> Detail
    Dashboard --> Logout[Log out]
```

## Screens

### 1. Login

The login page asks for your email and password.

**How to log in:**
1. Enter your email address
2. Enter your password
3. Click **Log in**

If the credentials are wrong, the error message from the server appears above the form. After a successful login, you are redirected to the Dashboard.

**Demo shortcut:** Click "Fill Chipo's credentials" to auto-fill the demo account.

### 2. Register

Create a new account to start sending and receiving transfers.

**How to register:**
1. Click **"Create one"** on the login page
2. Enter your full name, email, and a password (12-128 characters)
3. Click **Register**

New accounts start with a **USD 2,500.00** balance and are automatically registered as recipients for all other customers.

### 3. Dashboard

The dashboard is your home screen. It shows:

- **Balance** — your current USD wallet balance
- **Sent this month** — total amount sent in the current month, with transfer count
- **Fees this month** — total fees paid this month
- **Recent transfers** — your last 5 transfers with status badges

Click **"Send money"** to start a transfer, or **"View all"** to see your full transfer history.

### 4. Send money

This is the core feature. Send USD to any registered customer.

```mermaid
flowchart LR
    A["1. Pick recipient"] --> B["2. Enter amount"]
    B --> C["3. Review summary"]
    C --> D["4. Confirm & send"]
    D --> E["5. Watch it settle"]
```

**Step by step:**

1. **Pick a recipient** — Click the dropdown and select who you want to send to. You can search by name.

2. **Enter an amount** — Type the amount (between USD 10.00 and USD 1,000.00). The **Summary** panel updates live:
   - **Amount** — what the recipient gets
   - **Fee** — 3% of the amount, minimum USD 2.00
   - **Total debited** — amount + fee (what leaves your wallet)
   - **Balance after** — your projected balance

3. **Review** — Click the green **"Review"** button. A confirmation screen shows the full breakdown.

4. **Confirm** — Click **"Send USD XX.XX"** to execute the transfer. Click **"Back"** to change details.

5. **Transfer detail** — After sending, you are redirected to the transfer detail page. The transfer starts as **PENDING** and settles to **PAID** or **FAILED** within about a minute. The page polls automatically.

**Rules:**
- Minimum transfer: USD 10.00
- Maximum transfer: USD 1,000.00
- Fee: 3% of the amount, minimum USD 2.00
- You cannot send more than your balance minus the fee
- Double-clicking the send button is safe (idempotency protection)

### 5. Transfer detail

Shows full details of a single transfer:

- **Header** — amount, status badge, recipient, date
- **Settling indicator** — spinner and message while PENDING
- **Details panel** — recipient, amount, fee, total debited, created date, reference ID
- **Timeline** — chronological events (created, paid, cancelled, failed)
- **Cancel button** — available only while the transfer is PENDING

**Status meanings:**

| Status | Badge colour | Meaning |
| --- | --- | --- |
| PENDING | Amber | Transfer is being processed (settles within ~1 minute) |
| PAID | Green | Money has been delivered to the recipient |
| FAILED | Red | Transfer failed (amount + fee refunded automatically) |
| CANCELLED | Grey | You cancelled the transfer before it settled |

**Cancelling a transfer:**
1. Open a PENDING transfer
2. Click **"Cancel transfer"** (red button)
3. The transfer status changes to CANCELLED
4. Your balance is refunded (amount + fee)

> You can only cancel while the status is PENDING. Once a transfer settles to PAID or FAILED, it cannot be cancelled.

### 6. Transfer history

View all your transfers with filtering options.

**Tabs:**
- **Sent** — transfers you sent
- **Received** — transfers you received

**Status filter:** Use the dropdown to filter by status (All, Pending, Paid, Failed, Cancelled).

**Load more:** If you have many transfers, click **"Load more"** at the bottom to load the next page. The list uses cursor-based pagination.

Click any transfer row to view its detail page.

### 7. Statement

View your wallet activity — every credit and debit with a running balance.

- **Current balance** — displayed at the top
- **Entries** — chronological list of wallet movements, each showing:
  - Date
  - Description (e.g., "Transfer sent", "Fee charged", "Refund")
  - Signed amount (positive for credits, negative for debits)
  - Running balance

If there is no wallet activity, an empty state message is shown.

### 8. Logout

Click your name at the bottom of the sidebar to access the logout option. Logging out:
1. Revokes your session on the server
2. Clears the session cookie
3. Redirects you to the login page

## Navigation

The sidebar is always visible and provides quick access to all pages:

| Icon | Label | Description |
| --- | --- | --- |
| Grid | **Dashboard** | Home — balance, summary, recent transfers |
| Arrow | **Send money** | Start a new transfer |
| Arrows | **Transfers** | Full transfer history |
| Document | **Statement** | Wallet entries and running balance |

The top bar shows your current balance and a quick **"Send money"** button.

## Tips

- **Cold start patience:** If the app takes a while to load the first time, the backend is waking up. Wait 30-60 seconds and it will be fast after that.
- **Session timeout:** Sessions last 15 minutes. If you get redirected to login, your session expired — just log in again.
- **Failed transfers:** Sending an amount ending in `.13` (e.g., USD 50.13) will intentionally fail — this is a demo feature to show the FAILED status and automatic refund.
- **Copy reference ID:** Click the copy icon next to the reference ID on the transfer detail page to copy it to your clipboard.
