import "server-only";

import type { ErrorCode, FieldError } from "@/shared/types/api";

/**
 * Codes the client raises itself, never sent by the API:
 * - NETWORK_ERROR: the API could not be reached or did not answer in time.
 * - INVALID_RESPONSE: the API answered with something that is not the contract's envelope.
 */
export type ClientErrorCode = "NETWORK_ERROR" | "INVALID_RESPONSE";

export type ApiErrorCode = ErrorCode | ClientErrorCode;

export const NETWORK_ERROR_MESSAGE = "We could not reach the server. Try again.";
export const INVALID_RESPONSE_MESSAGE = "The server sent a response we could not read. Try again.";

type ApiErrorInit = {
  status: number;
  code: ApiErrorCode;
  message: string;
  errors?: FieldError[];
  requestId?: string | null;
  cause?: unknown;
};

/** An `error: true` envelope, or a failure to get one. Switch on `code`; show `message` as is. */
export class ApiError extends Error {
  /** HTTP status; 0 when no response arrived. */
  readonly status: number;
  readonly code: ApiErrorCode;
  /** The envelope's `errors[]` as sent. */
  readonly errors: FieldError[];
  /** First message per field, for showing under form inputs. */
  readonly fieldErrors: Record<string, string>;
  /** `meta.requestId` (or the id we sent), shown in small text on error states. */
  readonly requestId: string | null;

  constructor(init: ApiErrorInit) {
    super(init.message, init.cause === undefined ? undefined : { cause: init.cause });
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.errors = init.errors ?? [];
    this.fieldErrors = toFieldErrors(this.errors);
    this.requestId = init.requestId ?? null;
  }
}

/** Keeps the first message for each field, keyed by the field name ("amount", "email"). */
export function toFieldErrors(errors: FieldError[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const error of errors) {
    if (!(error.field in result)) {
      result[error.field] = error.message;
    }
  }
  return result;
}

/** The one friendly error for a failed connection or a timeout. */
export function networkError(cause: unknown, requestId: string | null = null): ApiError {
  return new ApiError({
    status: 0,
    code: "NETWORK_ERROR",
    message: NETWORK_ERROR_MESSAGE,
    requestId,
    cause,
  });
}

export function invalidResponseError(status: number, requestId: string | null = null): ApiError {
  return new ApiError({
    status,
    code: "INVALID_RESPONSE",
    message: INVALID_RESPONSE_MESSAGE,
    requestId,
  });
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** True when the token is missing, expired or revoked: the caller clears the session and goes to /login. */
export function isUnauthenticated(error: unknown): boolean {
  return isApiError(error) && error.code === "UNAUTHENTICATED";
}
