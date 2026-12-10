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

/**
 * True for the error the API reports when the request body is missing, not JSON or not an object:
 * field `body`, location `body`, code MALFORMED_JSON. It concerns the whole form, not one input.
 */
export function isBodyError(error: FieldError): boolean {
  return error.field === "body" && error.location === "body" && error.code === "MALFORMED_JSON";
}

/**
 * An `error: true` envelope, or a failure to get one. Switch on `code`; show `message` as is.
 *
 * When the API reports a malformed body, that field error's message becomes `message` (the
 * form-level error) and it is left out of `fieldErrors`, which only holds per-input errors.
 */
export class ApiError extends Error {
  /** HTTP status; 0 when no response arrived. */
  readonly status: number;
  readonly code: ApiErrorCode;
  /** The envelope's `errors[]` as sent. */
  readonly errors: FieldError[];
  /** Per-input messages keyed by `field` exactly as the API sends it ("amount", "idempotency-key"). */
  readonly fieldErrors: Record<string, string>;
  /** `meta.requestId` (or the id we sent), shown in small text on error states. */
  readonly requestId: string | null;

  constructor(init: ApiErrorInit) {
    const errors = init.errors ?? [];
    const bodyError = errors.find(isBodyError);
    super(
      bodyError ? bodyError.message : init.message,
      init.cause === undefined ? undefined : { cause: init.cause },
    );
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.errors = errors;
    this.fieldErrors = toFieldErrors(errors);
    this.requestId = init.requestId ?? null;
  }
}

/**
 * Per-input messages keyed by `field` exactly as sent (no case or name mapping, never matched on
 * message text). The contract sends each field at most once; should a field repeat, the first
 * message wins. The malformed-body error is left out: it is a form-level error.
 */
export function toFieldErrors(errors: FieldError[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const error of errors) {
    if (!isBodyError(error) && !Object.hasOwn(result, error.field)) {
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
