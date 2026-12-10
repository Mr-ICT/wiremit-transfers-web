// Hand-written from the API contract v1, field for field. Replaced by types generated from the
// API's OpenAPI schema once it is hosted. Clients ignore fields they do not know.

// ---------- Primitives ----------

/** Decimal string with exactly 2 places, e.g. "103.00" or "-103.00". Never parse it to a float. */
export type Money = string;

/** ISO 8601 timestamp in UTC with `Z`, e.g. "2026-12-09T10:15:00Z". */
export type IsoDateTime = string;

/** UUID string. */
export type Uuid = string;

// ---------- Envelope ----------

export type SuccessCode = "OK" | "CREATED" | "REPLAYED";

/** The error catalog. Codes never change meaning; new codes may be added. */
export type ErrorCode =
  | "VALIDATION_FAILED"
  | "INVALID_CURSOR"
  | "RECIPIENT_NOT_OWNED"
  | "IDEMPOTENCY_KEY_REQUIRED"
  | "UNAUTHENTICATED"
  | "INVALID_CREDENTIALS"
  | "FORBIDDEN"
  | "TRANSFER_NOT_FOUND"
  | "ROUTE_NOT_FOUND"
  | "METHOD_NOT_ALLOWED"
  | "EMAIL_TAKEN"
  | "IDEMPOTENCY_KEY_REUSED"
  | "INSUFFICIENT_FUNDS"
  | "TRANSFER_NOT_CANCELLABLE"
  | "PAYLOAD_TOO_LARGE"
  | "INTERNAL_ERROR"
  | "SERVICE_UNAVAILABLE";

export type FieldErrorCode =
  | "REQUIRED"
  | "INVALID_FORMAT"
  | "OUT_OF_RANGE"
  | "TOO_MANY_DECIMALS"
  | "TOO_SHORT"
  | "TOO_LONG"
  | "UNKNOWN_FIELD"
  | "INVALID_VALUE"
  | "MALFORMED_JSON";

export type FieldErrorLocation = "body" | "query" | "path" | "header";

/** Limits behind a field error. Every key is optional; `{}` when there are none. */
export type FieldErrorContext = {
  /** Lower bound of a range or of a length, e.g. "10.00" or 12. */
  min?: string | number;
  /** Upper bound of a range or of a length, e.g. "1000.00" or 128. */
  max?: string | number;
  /** Most decimal places allowed, e.g. 2. */
  maxDecimals?: number;
  /** Accepted values of an enum, e.g. ["PENDING", "PAID", "FAILED", "CANCELLED"]. */
  allowed?: string[];
};

export type FieldError = {
  /**
   * The field exactly as sent: "amount", "recipientId"; header names lower-case
   * ("idempotency-key"); "body" when the body is missing, not JSON or not an object.
   * Each field appears at most once.
   */
  field: string;
  location: FieldErrorLocation;
  code: FieldErrorCode;
  /** Starts with the field name, e.g. "amount must be between 10.00 and 1000.00 USD." */
  message: string;
  context: FieldErrorContext;
};

export type Meta = {
  requestId: string;
  timestamp: IsoDateTime;
  /** Present on errors. */
  docsUrl?: string;
};

export type Pagination = {
  limit: number;
  count: number;
  hasMore: boolean;
  /** null when hasMore is false. */
  nextCursor: string | null;
};

export type ApiSuccessBody<T> = {
  error: false;
  status: number;
  code: SuccessCode;
  message: string;
  data: T;
  errors: FieldError[];
  meta: Meta;
  /** List endpoints only. */
  pagination?: Pagination;
};

export type ApiListBody<T> = ApiSuccessBody<T[]> & { pagination: Pagination };

export type ApiErrorBody = {
  error: true;
  status: number;
  code: ErrorCode;
  message: string;
  data: null;
  errors: FieldError[];
  meta: Meta;
};

/** Every response except GET /health. Switch on `error` first, then on `code`. */
export type Envelope<T> = ApiSuccessBody<T> | ApiErrorBody;

// ---------- Resources ----------

export type Customer = {
  id: Uuid;
  fullName: string;
  email: string;
  balance: Money;
  currency: string;
  createdAt: IsoDateTime;
};

export type Token = {
  accessToken: string;
  tokenType: "Bearer";
  /** Seconds until the token expires (900). */
  expiresIn: number;
};

export type Recipient = {
  /** The recipient entry; send it as `recipientId`. */
  id: Uuid;
  /** The registered customer who receives the money. */
  customerId: Uuid;
  fullName: string;
  maskedEmail: string;
  createdAt: IsoDateTime;
};

export type Quote = {
  amount: Money;
  fee: Money;
  total: Money;
  currency: string;
};

export type TransferStatus = "PENDING" | "PAID" | "FAILED" | "CANCELLED";

/** From the caller's point of view. */
export type TransferDirection = "SENT" | "RECEIVED";

export type Transfer = {
  id: Uuid;
  /** The sender. */
  customerId: Uuid;
  recipientId: Uuid;
  senderName: string;
  recipientName: string;
  direction: TransferDirection;
  amount: Money;
  fee: Money;
  total: Money;
  currency: string;
  status: TransferStatus;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
};

export type TransferEvent = {
  id: number;
  /** null on the first event. */
  fromStatus: TransferStatus | null;
  toStatus: TransferStatus;
  reason: string;
  createdAt: IsoDateTime;
};

export type Wallet = {
  customerId: Uuid;
  balance: Money;
  currency: string;
  updatedAt: IsoDateTime;
};

export type WalletEntryType =
  | "WELCOME_CREDIT"
  | "TRANSFER_HOLD"
  | "TRANSFER_REFUND"
  | "TRANSFER_CREDIT"
  | "FEE_INCOME";

export type WalletEntry = {
  id: number;
  entryType: WalletEntryType;
  /** Signed: negative for TRANSFER_HOLD, e.g. "-103.00". */
  amount: Money;
  balanceAfter: Money;
  currency: string;
  /** null for WELCOME_CREDIT. */
  transferId: Uuid | null;
  createdAt: IsoDateTime;
};

export type MonthlySummary = {
  customerId: Uuid;
  /** YYYY-MM */
  month: string;
  transferCount: number;
  totalAmount: Money;
  totalFees: Money;
  currency: string;
  /** How fresh the summary is; it can lag a few seconds behind. */
  asOf: IsoDateTime;
};

// ---------- Request bodies ----------

export type RegisterRequest = {
  /** 1–120 characters after trimming. */
  fullName: string;
  email: string;
  /** 12–128 characters. */
  password: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type CreateTransferRequest = {
  /** Must be the logged-in customer. */
  customerId: Uuid;
  recipientId: Uuid;
  /** 10.00–1000.00, at most 2 decimals. */
  amount: Money;
};

// ---------- Query parameters ----------

export type ListQuery = {
  /** Default 20, max 100. */
  limit?: number;
  /** Opaque `nextCursor` from the previous page. */
  cursor?: string;
};

export type RecipientsQuery = ListQuery & {
  /** Case-insensitive name search. */
  q?: string;
};

export type TransfersQuery = ListQuery & {
  status?: TransferStatus;
  /** Default `sent`. */
  direction?: "sent" | "received";
};

export type WalletEntriesQuery = ListQuery;

export type QuoteQuery = {
  amount: Money;
};

export type SummaryQuery = {
  /** YYYY-MM; default the current UTC month. */
  month?: string;
};
