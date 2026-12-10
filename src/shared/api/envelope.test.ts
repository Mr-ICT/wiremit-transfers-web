import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { Transfer } from "@/shared/types/api";

import { unpackEnvelope, unpackListEnvelope } from "./envelope";
import { ApiError } from "./errors";

// Bodies copied from the contract's examples.
const transfer: Transfer = {
  id: "8f1c2d9e-4b7a-4c1e-9a3f-2d5e6b7c8a90",
  customerId: "c1a2b3c4-0000-4000-8000-000000000001",
  recipientId: "b7e4d2a1-0000-4000-8000-000000000001",
  recipientName: "Tendai Ncube",
  senderName: "Chipo Moyo",
  direction: "SENT",
  amount: "100.00",
  fee: "3.00",
  total: "103.00",
  currency: "USD",
  status: "PENDING",
  createdAt: "2026-12-09T10:15:00Z",
  updatedAt: "2026-12-09T10:15:00Z",
};

const created = {
  error: false,
  status: 201,
  code: "CREATED",
  message: "Transfer created.",
  data: transfer,
  errors: [],
  meta: { requestId: "req_7Hq2kL9x", timestamp: "2026-12-09T10:15:00Z" },
};

const list = {
  error: false,
  status: 200,
  code: "OK",
  message: "2 transfers returned.",
  data: [transfer, { ...transfer, id: "3a9b7c1d-0000-4000-8000-000000000002", status: "PAID" }],
  pagination: {
    limit: 2,
    count: 2,
    hasMore: true,
    nextCursor: "eyJjIjoiMjAyNi0xMi0wOFQxNjowMjoxMVoiLCJpIjoiM2E5YiJ9",
  },
  errors: [],
  meta: { requestId: "req_Pq81zT0c", timestamp: "2026-12-09T10:16:03Z" },
};

const validationFailed = {
  error: true,
  status: 400,
  code: "VALIDATION_FAILED",
  message: "2 fields are invalid.",
  data: null,
  errors: [
    {
      field: "amount",
      location: "body",
      code: "OUT_OF_RANGE",
      message: "Amount must be between 10.00 and 1000.00 USD.",
      context: { min: "10.00", max: "1000.00" },
    },
    {
      field: "recipientId",
      location: "body",
      code: "INVALID_FORMAT",
      message: "recipientId must be a UUID.",
      context: {},
    },
  ],
  meta: {
    requestId: "req_7Hq2kL9x",
    timestamp: "2026-12-09T10:15:00Z",
    docsUrl: "/docs#errors-validation_failed",
  },
};

const notCancellable = {
  error: true,
  status: 409,
  code: "TRANSFER_NOT_CANCELLABLE",
  message: "Only PENDING transfers can be cancelled; this one is PAID.",
  data: null,
  errors: [],
  meta: {
    requestId: "req_Zx4m2Lw8",
    timestamp: "2026-12-09T10:20:41Z",
    docsUrl: "/docs#errors-transfer_not_cancellable",
  },
};

function thrown(fn: () => unknown): ApiError {
  try {
    fn();
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("expected an ApiError");
}

describe("unpackEnvelope: success", () => {
  it("returns the typed data, code and message of a 201", () => {
    const response = unpackEnvelope<Transfer>(201, created);
    expect(response.data).toEqual(transfer);
    expect(response.status).toBe(201);
    expect(response.code).toBe("CREATED");
    expect(response.message).toBe("Transfer created.");
    expect(response.meta.requestId).toBe("req_7Hq2kL9x");
    expect(response.pagination).toBeNull();
  });

  it("reports an idempotent replay through its code", () => {
    const response = unpackEnvelope<Transfer>(200, { ...created, status: 200, code: "REPLAYED" });
    expect(response.code).toBe("REPLAYED");
    expect(response.data.id).toBe(transfer.id);
  });

  it("ignores fields the contract may add later", () => {
    const response = unpackEnvelope<Transfer>(201, {
      ...created,
      extra: 1,
      data: { ...transfer, newField: "x" },
      meta: { ...created.meta, region: "eu" },
    });
    expect(response.data.amount).toBe("100.00");
  });
});

describe("unpackListEnvelope", () => {
  it("returns the items and the pagination", () => {
    const response = unpackListEnvelope<Transfer>(200, list);
    expect(response.data).toHaveLength(2);
    expect(response.data[1].status).toBe("PAID");
    expect(response.pagination).toEqual(list.pagination);
  });

  it("accepts the last page with a null cursor", () => {
    const response = unpackListEnvelope<Transfer>(200, {
      ...list,
      pagination: { limit: 20, count: 2, hasMore: false, nextCursor: null },
    });
    expect(response.pagination.nextCursor).toBeNull();
  });

  it("rejects a list response without pagination", () => {
    const error = thrown(() => unpackListEnvelope(200, { ...list, pagination: undefined }));
    expect(error.code).toBe("INVALID_RESPONSE");
    expect(error.requestId).toBe("req_Pq81zT0c");
  });

  it("rejects a list response whose data is not an array", () => {
    const error = thrown(() => unpackListEnvelope(200, { ...list, data: transfer }));
    expect(error.code).toBe("INVALID_RESPONSE");
  });
});

describe("unpackEnvelope: errors", () => {
  it("throws ApiError with field errors keyed by field on VALIDATION_FAILED", () => {
    const error = thrown(() => unpackEnvelope(400, validationFailed));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.code).toBe("VALIDATION_FAILED");
    expect(error.message).toBe("2 fields are invalid.");
    expect(error.requestId).toBe("req_7Hq2kL9x");
    expect(error.fieldErrors).toEqual({
      amount: "Amount must be between 10.00 and 1000.00 USD.",
      recipientId: "recipientId must be a UUID.",
    });
    expect(error.errors[0]).toEqual(validationFailed.errors[0]);
  });

  it("throws ApiError with the API's message on a business error", () => {
    const error = thrown(() => unpackEnvelope(409, notCancellable));
    expect(error.status).toBe(409);
    expect(error.code).toBe("TRANSFER_NOT_CANCELLABLE");
    expect(error.message).toBe("Only PENDING transfers can be cancelled; this one is PAID.");
    expect(error.fieldErrors).toEqual({});
    expect(error.requestId).toBe("req_Zx4m2Lw8");
  });

  it.each([
    [401, "UNAUTHENTICATED", "Log in again."],
    [401, "INVALID_CREDENTIALS", "Email or password is incorrect."],
    [403, "FORBIDDEN", "You cannot access this resource."],
    [404, "TRANSFER_NOT_FOUND", "Transfer not found."],
    [409, "INSUFFICIENT_FUNDS", "Your balance is too low."],
    [409, "IDEMPOTENCY_KEY_REUSED", "This key was used for another transfer."],
    [500, "INTERNAL_ERROR", "Something went wrong."],
    [503, "SERVICE_UNAVAILABLE", "Service unavailable."],
  ])("throws ApiError %i %s", (status, code, message) => {
    const error = thrown(() =>
      unpackEnvelope(status, { ...notCancellable, status, code, message }),
    );
    expect(error.status).toBe(status);
    expect(error.code).toBe(code);
    expect(error.message).toBe(message);
  });

  it("keeps the first message when a field has several errors", () => {
    const error = thrown(() =>
      unpackEnvelope(400, {
        ...validationFailed,
        errors: [
          { ...validationFailed.errors[0], message: "first" },
          { ...validationFailed.errors[0], message: "second" },
        ],
      }),
    );
    expect(error.fieldErrors).toEqual({ amount: "first" });
  });

  it("accepts a header field error without context", () => {
    const error = thrown(() =>
      unpackEnvelope(400, {
        ...validationFailed,
        code: "IDEMPOTENCY_KEY_REQUIRED",
        errors: [
          {
            field: "Idempotency-Key",
            location: "header",
            code: "REQUIRED",
            message: "Idempotency-Key is required.",
          },
        ],
      }),
    );
    expect(error.errors[0].context).toEqual({});
    expect(error.fieldErrors["Idempotency-Key"]).toBeDefined();
  });
});

describe("unpackEnvelope: malformed bodies", () => {
  it.each([
    ["null", null],
    ["a string", "Internal Server Error"],
    ["an array", []],
    ["FastAPI's default shape", { detail: "Not Found" }],
    ["the health shape", { status: "ok" }],
    ["an envelope without meta", { ...created, meta: undefined }],
    ["an error envelope with data", { ...notCancellable, data: {} }],
    ["an unknown success code", { ...created, code: "ACCEPTED" }],
  ])("throws INVALID_RESPONSE for %s", (_name, body) => {
    const error = thrown(() => unpackEnvelope(500, body, "fallback-id"));
    expect(error.code).toBe("INVALID_RESPONSE");
    expect(error.status).toBe(500);
    expect(error.requestId).toBe("fallback-id");
    expect(error.message).toBe("The server sent a response we could not read. Try again.");
  });

  it("rejects error: false with a failing HTTP status", () => {
    const error = thrown(() => unpackEnvelope(500, created));
    expect(error.code).toBe("INVALID_RESPONSE");
  });
});
