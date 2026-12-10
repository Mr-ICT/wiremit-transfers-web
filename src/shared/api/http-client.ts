import "server-only";

import { getEnv } from "@/shared/config/env";

import { type ApiListResponse, type ApiResponse, unpackEnvelope, unpackListEnvelope } from "./envelope";
import { invalidResponseError, networkError } from "./errors";

// The only place in the app that calls the API.

export const DEFAULT_TIMEOUT_MS = 10_000;

/** What the API accepts for X-Request-Id; anything else would be replaced by a generated id. */
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

type QueryValue = string | number | boolean | undefined | null;

export type RequestOptions = {
  /** The session's access token; sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Query parameters; undefined, null and empty values are left out. */
  query?: Record<string, QueryValue>;
  /** Required by POST /transfers. */
  idempotencyKey?: string;
  /** An X-Request-Id to forward; a new one is generated when absent or not in the API's format. */
  requestId?: string;
  timeoutMs?: number;
};

export type RequestWithBody = RequestOptions & { body?: unknown };

type Method = "GET" | "POST" | "PATCH";

type RawResponse = { status: number; body: unknown; requestId: string };

export function createRequestId(): string {
  return crypto.randomUUID();
}

export function buildUrl(path: string, query: Record<string, QueryValue> = {}): string {
  const base = getEnv().API_URL.replace(/\/+$/, "");
  const url = new URL(`${base}/${path.replace(/^\/+/, "")}`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

async function send(method: Method, path: string, options: RequestWithBody): Promise<RawResponse> {
  const requestId =
    options.requestId && REQUEST_ID_PATTERN.test(options.requestId)
      ? options.requestId
      : createRequestId();

  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Request-Id": requestId,
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
  } catch (cause) {
    // Connection refused, DNS failure, or the timeout firing: one friendly error for all of them.
    throw networkError(cause, requestId);
  }

  const echoedId = response.headers.get("X-Request-Id") ?? requestId;

  if (response.status === 204) {
    return { status: 204, body: null, requestId: echoedId };
  }

  let text: string;
  try {
    text = await response.text();
  } catch (cause) {
    throw networkError(cause, echoedId);
  }

  try {
    return { status: response.status, body: JSON.parse(text), requestId: echoedId };
  } catch {
    throw invalidResponseError(response.status, echoedId);
  }
}

async function request<T>(method: Method, path: string, options: RequestWithBody): Promise<ApiResponse<T>> {
  const raw = await send(method, path, options);
  if (raw.status === 204) {
    // No envelope on 204 (POST /auth/logout).
    return {
      status: 204,
      code: "OK",
      message: "",
      data: null as T,
      meta: { requestId: raw.requestId, timestamp: new Date().toISOString() },
      pagination: null,
    };
  }
  return unpackEnvelope<T>(raw.status, raw.body, raw.requestId);
}

/** GET a single resource. Throws ApiError on `error: true`, network failure or timeout. */
export function apiGet<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  return request<T>("GET", path, options);
}

/** GET a cursor-paginated list; the result always carries `pagination`. */
export async function apiGetList<T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiListResponse<T>> {
  const raw = await send("GET", path, options);
  return unpackListEnvelope<T>(raw.status, raw.body, raw.requestId);
}

/** POST a JSON body. `data` is null for a 204 response. */
export function apiPost<T>(path: string, options: RequestWithBody = {}): Promise<ApiResponse<T>> {
  return request<T>("POST", path, options);
}

/** PATCH, with or without a body (PATCH /transfers/{id}/cancel has none). */
export function apiPatch<T>(path: string, options: RequestWithBody = {}): Promise<ApiResponse<T>> {
  return request<T>("PATCH", path, options);
}
