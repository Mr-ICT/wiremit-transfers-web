import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/shared/config/env", () => ({
  getEnv: () => ({
    API_URL: "http://api.test/",
    SESSION_COOKIE_SECURE: false,
    API_MOCKING: false,
    MOCK_SETTLEMENT_SECONDS: 20,
  }),
}));

import type { Transfer } from "@/shared/types/api";

import { ApiError } from "./errors";
import { apiGet, apiGetList, apiPatch, apiPost, buildUrl, createRequestId } from "./http-client";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const API_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

const meta = { requestId: "req_7Hq2kL9x", timestamp: "2026-12-09T10:15:00Z" };

function ok<T>(data: T, extra: Record<string, unknown> = {}) {
  return { error: false, status: 200, code: "OK", message: "Done.", data, errors: [], meta, ...extra };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function lastCall() {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return { url: String(url), init: init!, headers: new Headers(init!.headers) };
}

describe("createRequestId", () => {
  it("is a UUID v4 the API accepts as X-Request-Id", () => {
    const ids = new Set(Array.from({ length: 50 }, createRequestId));
    expect(ids.size).toBe(50);
    for (const id of ids) {
      expect(id).toMatch(UUID_V4);
      expect(id).toMatch(API_REQUEST_ID);
    }
  });
});

describe("buildUrl", () => {
  it("joins the base URL and path and drops empty query values", () => {
    expect(
      buildUrl("/customers/c1/transfers", {
        status: "PAID",
        limit: 20,
        cursor: undefined,
        q: "",
        direction: null,
      }),
    ).toBe("http://api.test/customers/c1/transfers?status=PAID&limit=20");
  });

  it("encodes query values", () => {
    expect(buildUrl("fees/quote", { amount: "10.00", q: "a b&c" })).toBe(
      "http://api.test/fees/quote?amount=10.00&q=a+b%26c",
    );
  });
});

describe("apiGet", () => {
  it("sends the bearer token, a request id and Accept, and returns the data", async () => {
    fetchMock.mockResolvedValue(jsonResponse(ok({ id: "c1" })));

    const response = await apiGet<{ id: string }>("/me", { token: "jwt-token" });

    expect(response.data).toEqual({ id: "c1" });
    expect(response.code).toBe("OK");
    const { url, init, headers } = lastCall();
    expect(url).toBe("http://api.test/me");
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.get("X-Request-Id")).toMatch(UUID_V4);
    expect(headers.has("Idempotency-Key")).toBe(false);
    expect(headers.has("Content-Type")).toBe(false);
  });

  it("sends no Authorization header without a token", async () => {
    fetchMock.mockResolvedValue(jsonResponse(ok({})));
    await apiGet("/me");
    expect(lastCall().headers.has("Authorization")).toBe(false);
  });

  it("forwards a valid X-Request-Id and replaces an unsafe one", async () => {
    fetchMock.mockResolvedValue(jsonResponse(ok({})));
    await apiGet("/me", { requestId: "req_abc.12-3" });
    expect(lastCall().headers.get("X-Request-Id")).toBe("req_abc.12-3");

    fetchMock.mockResolvedValue(jsonResponse(ok({})));
    await apiGet("/me", { requestId: "bad id\nwith newline" });
    expect(lastCall().headers.get("X-Request-Id")).toMatch(UUID_V4);

    fetchMock.mockResolvedValue(jsonResponse(ok({})));
    await apiGet("/me", { requestId: "x".repeat(65) });
    expect(lastCall().headers.get("X-Request-Id")).toMatch(UUID_V4);
  });

  it("throws ApiError from an error envelope", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          error: true,
          status: 401,
          code: "UNAUTHENTICATED",
          message: "Log in again.",
          data: null,
          errors: [],
          meta: { ...meta, docsUrl: "/docs#errors-unauthenticated" },
        },
        401,
      ),
    );
    await expect(apiGet("/me", { token: "expired" })).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
      code: "UNAUTHENTICATED",
      message: "Log in again.",
      requestId: "req_7Hq2kL9x",
    });
  });

  it("maps a refused connection to the friendly network error", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const error = await apiGet("/me").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
      message: "We could not reach the server. Try again.",
    });
    expect((error as ApiError).requestId).toMatch(UUID_V4);
  });

  it("aborts after the timeout and maps it to the same network error", async () => {
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    const error = await apiGet("/me", { timeoutMs: 20 }).catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: "NETWORK_ERROR",
      message: "We could not reach the server. Try again.",
    });
    expect((error as ApiError).cause).toMatchObject({ name: "TimeoutError" });
  });

  it("throws INVALID_RESPONSE for a non-JSON body, keeping the echoed request id", async () => {
    fetchMock.mockResolvedValue(
      new Response("<html>Bad Gateway</html>", {
        status: 502,
        headers: { "X-Request-Id": "req_gateway1" },
      }),
    );
    await expect(apiGet("/me")).rejects.toMatchObject({
      status: 502,
      code: "INVALID_RESPONSE",
      requestId: "req_gateway1",
    });
  });
});

describe("apiGetList", () => {
  it("returns items with pagination", async () => {
    const pagination = { limit: 20, count: 1, hasMore: false, nextCursor: null };
    fetchMock.mockResolvedValue(jsonResponse(ok([{ id: "t1" }], { pagination })));

    const response = await apiGetList<{ id: string }>("/customers/c1/transfers", {
      token: "t",
      query: { limit: 20, cursor: "abc" },
    });

    expect(response.data).toEqual([{ id: "t1" }]);
    expect(response.pagination).toEqual(pagination);
    expect(lastCall().url).toBe("http://api.test/customers/c1/transfers?limit=20&cursor=abc");
  });
});

describe("apiPost", () => {
  const body = {
    customerId: "c1a2b3c4-0000-4000-8000-000000000001",
    recipientId: "b7e4d2a1-0000-4000-8000-000000000001",
    amount: "100.00",
  };

  it("sends the JSON body and the Idempotency-Key", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(ok({ id: "t1" }, { status: 201, code: "CREATED" }), 201, {
        Location: "/transfers/t1",
      }),
    );

    const response = await apiPost<Transfer>("/transfers", {
      token: "t",
      idempotencyKey: "0b4c1e8a-2f7d-4a39-9c51-6e2d8f3a7b10",
      body,
    });

    expect(response.status).toBe(201);
    expect(response.code).toBe("CREATED");
    const { init, headers } = lastCall();
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual(body);
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("Idempotency-Key")).toBe("0b4c1e8a-2f7d-4a39-9c51-6e2d8f3a7b10");
  });

  it("returns REPLAYED for an idempotent replay", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(ok({ id: "t1" }, { code: "REPLAYED" }), 200, { "Idempotent-Replayed": "true" }),
    );
    const response = await apiPost("/transfers", { token: "t", idempotencyKey: "k", body });
    expect(response.code).toBe("REPLAYED");
  });

  it("handles 204 No Content (logout)", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const response = await apiPost("/auth/logout", { token: "t" });
    expect(response.status).toBe(204);
    expect(response.data).toBeNull();
    expect(lastCall().init.body).toBeUndefined();
  });
});

describe("apiPatch", () => {
  it("sends a PATCH without a body", async () => {
    fetchMock.mockResolvedValue(jsonResponse(ok({ id: "t1", status: "CANCELLED" })));
    const response = await apiPatch<{ status: string }>("/transfers/t1/cancel", { token: "t" });
    expect(response.data.status).toBe("CANCELLED");
    const { init, headers } = lastCall();
    expect(init.method).toBe("PATCH");
    expect(init.body).toBeUndefined();
    expect(headers.has("Content-Type")).toBe(false);
  });
});
