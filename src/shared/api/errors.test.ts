import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  ApiError,
  isApiError,
  isBodyError,
  isUnauthenticated,
  NETWORK_ERROR_MESSAGE,
  networkError,
  toFieldErrors,
} from "./errors";

describe("ApiError", () => {
  it("carries status, code, message, field errors and request id", () => {
    const error = new ApiError({
      status: 409,
      code: "EMAIL_TAKEN",
      message: "An account with this email already exists.",
      errors: [
        { field: "email", location: "body", code: "INVALID_VALUE", message: "email is already in use.", context: {} },
      ],
      requestId: "req_abc12345",
    });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(409);
    expect(error.code).toBe("EMAIL_TAKEN");
    expect(error.message).toBe("An account with this email already exists.");
    expect(error.fieldErrors).toEqual({ email: "email is already in use." });
    expect(error.requestId).toBe("req_abc12345");
  });

  it("defaults to no field errors and no request id", () => {
    const error = new ApiError({ status: 500, code: "INTERNAL_ERROR", message: "Oops." });
    expect(error.errors).toEqual([]);
    expect(error.fieldErrors).toEqual({});
    expect(error.requestId).toBeNull();
  });
});

describe("toFieldErrors", () => {
  it("keys messages by field and keeps the first per field", () => {
    expect(
      toFieldErrors([
        { field: "password", location: "body", code: "TOO_SHORT", message: "password is too short.", context: {} },
        { field: "password", location: "body", code: "TOO_LONG", message: "password is too long.", context: {} },
        { field: "email", location: "body", code: "REQUIRED", message: "email is required.", context: {} },
      ]),
    ).toEqual({ password: "password is too short.", email: "email is required." });
  });
});

describe("networkError", () => {
  it("is one friendly error whatever the cause", () => {
    const cause = new TypeError("fetch failed");
    const error = networkError(cause, "req-1");
    expect(error.status).toBe(0);
    expect(error.code).toBe("NETWORK_ERROR");
    expect(error.message).toBe(NETWORK_ERROR_MESSAGE);
    expect(error.message).toBe("We could not reach the server. Try again.");
    expect(error.cause).toBe(cause);
    expect(error.requestId).toBe("req-1");
  });
});

describe("isUnauthenticated", () => {
  it("is true only for an UNAUTHENTICATED ApiError", () => {
    expect(isUnauthenticated(new ApiError({ status: 401, code: "UNAUTHENTICATED", message: "x" }))).toBe(true);
    expect(isUnauthenticated(new ApiError({ status: 401, code: "INVALID_CREDENTIALS", message: "x" }))).toBe(
      false,
    );
    expect(isUnauthenticated(new Error("UNAUTHENTICATED"))).toBe(false);
    expect(isUnauthenticated(undefined)).toBe(false);
  });
});

describe("isApiError", () => {
  it("recognises ApiError instances only", () => {
    expect(isApiError(networkError(null))).toBe(true);
    expect(isApiError({ code: "FORBIDDEN", status: 403 })).toBe(false);
  });
});

describe("malformed body", () => {
  const bodyError = {
    field: "body",
    location: "body" as const,
    code: "MALFORMED_JSON" as const,
    message: "The request body is not valid JSON.",
    context: {},
  };

  it("is recognised by field, location and code, never by message", () => {
    expect(isBodyError(bodyError)).toBe(true);
    expect(isBodyError({ ...bodyError, message: "anything" })).toBe(true);
    expect(isBodyError({ ...bodyError, code: "REQUIRED" })).toBe(false);
    expect(isBodyError({ ...bodyError, field: "amount" })).toBe(false);
    expect(isBodyError({ ...bodyError, location: "query" })).toBe(false);
  });

  it("becomes the ApiError message and stays out of fieldErrors", () => {
    const error = new ApiError({
      status: 400,
      code: "VALIDATION_FAILED",
      message: "1 field is invalid.",
      errors: [bodyError],
    });
    expect(error.message).toBe("The request body is not valid JSON.");
    expect(error.fieldErrors).toEqual({});
    expect(toFieldErrors([bodyError])).toEqual({});
  });
});

describe("toFieldErrors keys", () => {
  it("uses field names exactly as sent, including lower-case headers and odd names", () => {
    expect(
      toFieldErrors([
        { field: "idempotency-key", location: "header", code: "REQUIRED", message: "idempotency-key is required.", context: {} },
        { field: "constructor", location: "query", code: "UNKNOWN_FIELD", message: "constructor is not an accepted field.", context: {} },
      ]),
    ).toEqual({
      "idempotency-key": "idempotency-key is required.",
      constructor: "constructor is not an accepted field.",
    });
  });
});
