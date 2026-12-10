import { notFound, redirect } from "next/navigation";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { actionError, actionOk } from "./action-result";
import { ApiError, networkError } from "./errors";

describe("actionOk", () => {
  it("wraps data and a success message", () => {
    expect(actionOk({ id: "t1" }, "Transfer created.")).toEqual({
      ok: true,
      data: { id: "t1" },
      message: "Transfer created.",
    });
  });
});

describe("actionError", () => {
  it("keeps an ApiError's code, message and field errors", () => {
    const error = new ApiError({
      status: 400,
      code: "VALIDATION_FAILED",
      message: "1 field is invalid.",
      errors: [
        {
          field: "amount",
          location: "body",
          code: "TOO_MANY_DECIMALS",
          message: "amount can have at most 2 decimal places.",
          context: {},
        },
      ],
    });
    expect(actionError(error)).toEqual({
      ok: false,
      code: "VALIDATION_FAILED",
      message: "1 field is invalid.",
      fieldErrors: { amount: "amount can have at most 2 decimal places." },
    });
  });

  it("passes the friendly network message through", () => {
    expect(actionError(networkError(new TypeError("fetch failed")))).toEqual({
      ok: false,
      code: "NETWORK_ERROR",
      message: "We could not reach the server. Try again.",
      fieldErrors: {},
    });
  });

  it("hides the detail of an unexpected error", () => {
    expect(actionError(new Error("SELECT * FROM secrets"))).toEqual({
      ok: false,
      code: "INTERNAL_ERROR",
      message: "Something went wrong. Try again.",
      fieldErrors: {},
    });
  });

  it("rethrows Next.js redirects and notFound", () => {
    const redirected = (() => {
      try {
        redirect("/login");
      } catch (error) {
        return error;
      }
    })();
    expect(() => actionError(redirected)).toThrow();

    const missing = (() => {
      try {
        notFound();
      } catch (error) {
        return error;
      }
    })();
    expect(() => actionError(missing)).toThrow();
  });
});

describe("actionError with a malformed body", () => {
  it("shows the body error as the form message with no field errors", () => {
    const error = new ApiError({
      status: 400,
      code: "VALIDATION_FAILED",
      message: "1 field is invalid.",
      errors: [
        {
          field: "body",
          location: "body",
          code: "MALFORMED_JSON",
          message: "The request body is not valid JSON.",
          context: {},
        },
      ],
    });
    expect(actionError(error)).toEqual({
      ok: false,
      code: "VALIDATION_FAILED",
      message: "The request body is not valid JSON.",
      fieldErrors: {},
    });
  });
});
