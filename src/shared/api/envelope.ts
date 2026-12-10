import "server-only";

import { z } from "zod";

import type {
  ErrorCode,
  FieldError,
  Meta,
  Pagination,
  SuccessCode,
} from "@/shared/types/api";

import { ApiError, invalidResponseError } from "./errors";

/** What a successful call returns after unpacking the envelope. */
export type ApiResponse<T> = {
  status: number;
  code: SuccessCode;
  message: string;
  data: T;
  meta: Meta;
  /** List endpoints only; null otherwise. */
  pagination: Pagination | null;
};

export type ApiListResponse<T> = ApiResponse<T[]> & { pagination: Pagination };

// Checks the envelope's frame only; `data` is typed by the caller from the contract. Unknown keys
// are allowed because the contract lets the API add fields at any time.
const fieldErrorSchema = z.looseObject({
  field: z.string(),
  location: z.string(),
  code: z.string(),
  message: z.string(),
  context: z.record(z.string(), z.unknown()).optional(),
});

const metaSchema = z.looseObject({
  requestId: z.string(),
  timestamp: z.string(),
  docsUrl: z.string().optional(),
});

const paginationSchema = z.looseObject({
  limit: z.number(),
  count: z.number(),
  hasMore: z.boolean(),
  nextCursor: z.string().nullable(),
});

const successSchema = z.looseObject({
  error: z.literal(false),
  status: z.number(),
  code: z.enum(["OK", "CREATED", "REPLAYED"]),
  message: z.string(),
  data: z.unknown(),
  errors: z.array(fieldErrorSchema),
  meta: metaSchema,
  pagination: paginationSchema.optional(),
});

const errorSchema = z.looseObject({
  error: z.literal(true),
  status: z.number(),
  // New codes may be added to the catalog; keep any string rather than reject the response.
  code: z.string(),
  message: z.string(),
  data: z.null(),
  errors: z.array(fieldErrorSchema),
  meta: metaSchema,
});

const envelopeSchema = z.discriminatedUnion("error", [successSchema, errorSchema]);

/**
 * Unpacks a parsed JSON body. `error: false` returns the typed data (and pagination);
 * `error: true` throws ApiError; anything else throws ApiError INVALID_RESPONSE.
 */
export function unpackEnvelope<T>(
  httpStatus: number,
  body: unknown,
  fallbackRequestId: string | null = null,
): ApiResponse<T> {
  const parsed = envelopeSchema.safeParse(body);
  if (!parsed.success) {
    throw invalidResponseError(httpStatus, fallbackRequestId);
  }
  const envelope = parsed.data;

  if (envelope.error) {
    throw new ApiError({
      status: envelope.status,
      code: envelope.code as ErrorCode,
      message: envelope.message,
      errors: envelope.errors.map(toFieldError),
      requestId: envelope.meta.requestId,
    });
  }

  // `error: false` must never arrive with a failing HTTP status (contract rule R9).
  if (httpStatus >= 400) {
    throw invalidResponseError(httpStatus, envelope.meta.requestId);
  }

  return {
    status: envelope.status,
    code: envelope.code,
    message: envelope.message,
    data: envelope.data as T,
    meta: envelope.meta as Meta,
    pagination: envelope.pagination ?? null,
  };
}

/** Like unpackEnvelope, for list endpoints: the envelope must carry pagination and an array. */
export function unpackListEnvelope<T>(
  httpStatus: number,
  body: unknown,
  fallbackRequestId: string | null = null,
): ApiListResponse<T> {
  const response = unpackEnvelope<T[]>(httpStatus, body, fallbackRequestId);
  if (response.pagination === null || !Array.isArray(response.data)) {
    throw invalidResponseError(httpStatus, response.meta.requestId);
  }
  return { ...response, pagination: response.pagination };
}

function toFieldError(error: z.infer<typeof fieldErrorSchema>): FieldError {
  return {
    field: error.field,
    location: error.location as FieldError["location"],
    code: error.code as FieldError["code"],
    message: error.message,
    context: (error.context ?? {}) as FieldError["context"],
  };
}
