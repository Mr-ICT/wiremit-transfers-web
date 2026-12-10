import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  ApiError,
  isApiError,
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
        { field: "email", location: "body", code: "INVALID_VALUE", message: "Email is taken.", context: {} },
      ],
      requestId: "req_abc12345",
    });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(409);
    expect(error.code).toBe("EMAIL_TAKEN");
    expect(error.message).toBe("An account with this email already exists.");
    expect(error.fieldErrors).toEqual({ email: "Email is taken." });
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
        { field: "password", location: "body", code: "TOO_SHORT", message: "too short", context: {} },
        { field: "password", location: "body", code: "TOO_LONG", message: "too long", context: {} },
        { field: "email", location: "body", code: "REQUIRED", message: "email is required.", context: {} },
      ]),
    ).toEqual({ password: "too short", email: "email is required." });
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
