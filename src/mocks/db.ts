import type {
  Customer,
  Recipient,
  Transfer,
  TransferDirection,
  TransferEvent,
  TransferStatus,
  Wallet,
  WalletEntry,
  WalletEntryType,
} from "@/shared/types/api";

// ---------- Demo data (contract §Demo data) ----------

const PASSWORD = "Demo-Pass-2026!";
const STARTING_BALANCE = "2500.00";
const CURRENCY = "USD";
const BASE_DATE = "2026-12-01T08:00:00Z";

type StoredCustomer = Customer & { password: string };

const DEMO_CUSTOMERS: StoredCustomer[] = [
  {
    id: "c1a2b3c4-0000-4000-8000-000000000001",
    fullName: "Chipo Moyo",
    email: "chipo@demo.wiremit.test",
    password: PASSWORD,
    balance: STARTING_BALANCE,
    currency: CURRENCY,
    createdAt: BASE_DATE,
  },
  {
    id: "c1a2b3c4-0000-4000-8000-000000000002",
    fullName: "Tendai Ncube",
    email: "tendai@demo.wiremit.test",
    password: PASSWORD,
    balance: STARTING_BALANCE,
    currency: CURRENCY,
    createdAt: BASE_DATE,
  },
  {
    id: "c1a2b3c4-0000-4000-8000-000000000003",
    fullName: "Rudo Dube",
    email: "rudo@demo.wiremit.test",
    password: PASSWORD,
    balance: STARTING_BALANCE,
    currency: CURRENCY,
    createdAt: BASE_DATE,
  },
  {
    id: "c1a2b3c4-0000-4000-8000-000000000004",
    fullName: "Farai Sibanda",
    email: "farai@demo.wiremit.test",
    password: PASSWORD,
    balance: STARTING_BALANCE,
    currency: CURRENCY,
    createdAt: BASE_DATE,
  },
];

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  return `${local[0]}***@${domain}`;
}

export type StoredRecipient = Recipient & { ownerId: string };

function buildRecipients(): StoredRecipient[] {
  const recipients: StoredRecipient[] = [];
  let counter = 1;
  for (const customer of DEMO_CUSTOMERS) {
    for (const other of DEMO_CUSTOMERS) {
      if (customer.id === other.id) continue;
      recipients.push({
        id: `b7e4d2a1-0000-4000-8000-${String(counter).padStart(12, "0")}`,
        ownerId: customer.id,
        customerId: other.id,
        fullName: other.fullName,
        maskedEmail: maskEmail(other.email),
        createdAt: BASE_DATE,
      });
      counter++;
    }
  }
  return recipients;
}

function buildWallets(): Wallet[] {
  return DEMO_CUSTOMERS.map((c) => ({
    customerId: c.id,
    balance: c.balance,
    currency: CURRENCY,
    updatedAt: BASE_DATE,
  }));
}

export type StoredWalletEntry = WalletEntry & { customerId: string };

function buildWalletEntries(): StoredWalletEntry[] {
  let entryId = 1;
  return DEMO_CUSTOMERS.map((c) => ({
    id: entryId++,
    customerId: c.id,
    entryType: "WELCOME_CREDIT" as WalletEntryType,
    amount: STARTING_BALANCE,
    balanceAfter: STARTING_BALANCE,
    currency: CURRENCY,
    transferId: null,
    createdAt: BASE_DATE,
  }));
}

// ---------- Database ----------

export type Db = {
  customers: StoredCustomer[];
  recipients: StoredRecipient[];
  wallets: Wallet[];
  walletEntries: StoredWalletEntry[];
  transfers: Transfer[];
  transferEvents: StoredTransferEvent[];
  tokens: Map<string, string>; // token → customerId
  idempotencyKeys: Map<string, { customerId: string; body: string; transferId: string }>;
  nextEntryId: number;
  nextEventId: number;
  settlementTimers: Map<string, ReturnType<typeof setTimeout>>;
};

export function createDb(): Db {
  const walletEntries = buildWalletEntries();
  return {
    customers: DEMO_CUSTOMERS.map((c) => ({ ...c })),
    recipients: buildRecipients(),
    wallets: buildWallets(),
    walletEntries,
    transfers: [],
    transferEvents: [],
    tokens: new Map(),
    idempotencyKeys: new Map(),
    nextEntryId: walletEntries.length + 1,
    nextEventId: 1,
    settlementTimers: new Map(),
  };
}

export let db = createDb();

export function resetDb(): void {
  for (const timer of db.settlementTimers.values()) clearTimeout(timer);
  db = createDb();
}

// ---------- Helpers ----------

export function now(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

export function findCustomerByEmail(email: string): StoredCustomer | undefined {
  return db.customers.find((c) => c.email.toLowerCase() === email.toLowerCase());
}

export function findCustomerById(id: string): StoredCustomer | undefined {
  return db.customers.find((c) => c.id === id);
}

export function findWallet(customerId: string): Wallet | undefined {
  return db.wallets.find((w) => w.customerId === customerId);
}

export function getRecipientsForCustomer(customerId: string): Recipient[] {
  return db.recipients
    .filter((r) => r.ownerId === customerId)
    .map(({ ownerId: _o, ...r }) => (void _o, r));
}

export function customerIdFromToken(token: string): string | undefined {
  return db.tokens.get(token);
}

export function generateToken(): string {
  return `mock_${crypto.randomUUID().replace(/-/g, "")}`;
}

export function addWalletEntry(
  customerId: string,
  entryType: WalletEntryType,
  amount: string,
  transferId: string | null,
  timestamp: string,
): void {
  const wallet = findWallet(customerId)!;
  const newBalance = addMoney(wallet.balance, amount);
  wallet.balance = newBalance;
  wallet.updatedAt = timestamp;

  const customer = findCustomerById(customerId);
  if (customer) customer.balance = newBalance;

  db.walletEntries.push({
    id: db.nextEntryId++,
    customerId,
    entryType,
    amount,
    balanceAfter: newBalance,
    currency: CURRENCY,
    transferId,
    createdAt: timestamp,
  });
}

export type StoredTransferEvent = TransferEvent & { transferId: string };

export function addTransferEvent(
  transferId: string,
  fromStatus: TransferStatus | null,
  toStatus: TransferStatus,
  reason: string,
  timestamp: string,
): void {
  (db.transferEvents as StoredTransferEvent[]).push({
    id: db.nextEventId++,
    transferId,
    fromStatus,
    toStatus,
    reason,
    createdAt: timestamp,
  });
}

export function getTransferDirection(
  transfer: Transfer,
  customerId: string,
): TransferDirection {
  return transfer.customerId === customerId ? "SENT" : "RECEIVED";
}

export function getTransferWithDirection(
  transfer: Transfer,
  customerId: string,
): Transfer {
  return { ...transfer, direction: getTransferDirection(transfer, customerId) };
}

export function getEventsForTransfer(transferId: string): TransferEvent[] {
  return (db.transferEvents as StoredTransferEvent[])
    .filter((e) => e.transferId === transferId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(({ transferId: _tid, ...event }) => (void _tid, event));
}

// ---------- Money arithmetic (string-based, no floats) ----------

export function addMoney(a: string, b: string): string {
  const cents = parseCents(a) + parseCents(b);
  return formatCents(cents);
}

export function subtractMoney(a: string, b: string): string {
  const cents = parseCents(a) - parseCents(b);
  return formatCents(cents);
}

export function compareMoney(a: string, b: string): number {
  return parseCents(a) - parseCents(b);
}

export function computeFee(amount: string): string {
  const amountCents = parseCents(amount);
  const feeCents = Math.max(200, Math.round((amountCents * 3) / 100));
  return formatCents(feeCents);
}

export function computeTotal(amount: string, fee: string): string {
  return addMoney(amount, fee);
}

function parseCents(money: string): number {
  const cleaned = money.replace(/,/g, "");
  const [whole, frac = "00"] = cleaned.split(".");
  return parseInt(whole, 10) * 100 + parseInt(frac.padEnd(2, "0"), 10) * (cleaned.startsWith("-") ? -1 : 1);
}

function formatCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${sign}${whole}.${frac}`;
}
