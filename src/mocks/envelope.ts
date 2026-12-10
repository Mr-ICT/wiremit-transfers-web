import { HttpResponse } from "msw";

import type { ErrorCode, FieldError, FieldErrorCode, Pagination } from "@/shared/types/api";

import { now } from "./db";

function requestId(): string {
  return `req_${crypto.randomUUID().slice(0, 8)}`;
}

function meta(docsUrl?: string) {
  const m: Record<string, string> = { requestId: requestId(), timestamp: now() };
  if (docsUrl) m.docsUrl = docsUrl;
  return m;
}

export function ok<T>(data: T, message: string) {
  return HttpResponse.json(
    { error: false, status: 200, code: "OK", message, data, errors: [], meta: meta() },
    { status: 200 },
  );
}

export function created<T>(data: T, message: string, location: string) {
  return HttpResponse.json(
    { error: false, status: 201, code: "CREATED", message, data, errors: [], meta: meta() },
    { status: 201, headers: { Location: location } },
  );
}

export function replayed<T>(data: T, message: string) {
  return HttpResponse.json(
    { error: false, status: 200, code: "REPLAYED", message, data, errors: [], meta: meta() },
    { status: 200, headers: { "Idempotent-Replayed": "true" } },
  );
}

export function page<T>(data: T[], message: string, pagination: Pagination) {
  return HttpResponse.json(
    { error: false, status: 200, code: "OK", message, data, errors: [], meta: meta(), pagination },
    { status: 200 },
  );
}

export function noContent() {
  return new HttpResponse(null, { status: 204 });
}

export function error(status: number, code: ErrorCode, message: string, errors: FieldError[] = []) {
  return HttpResponse.json(
    {
      error: true,
      status,
      code,
      message,
      data: null,
      errors,
      meta: meta(`/docs#errors-${code.toLowerCase()}`),
    },
    { status },
  );
}

export function validationError(errors: FieldError[]) {
  const count = errors.length;
  const message = count === 1 ? "1 field is invalid." : `${count} fields are invalid.`;
  return error(400, "VALIDATION_FAILED", message, errors);
}

export function fieldError(
  field: string,
  location: FieldError["location"],
  code: FieldErrorCode,
  message: string,
  context: Record<string, unknown> = {},
): FieldError {
  return { field, location, code, message, context };
}

export function unauthenticated() {
  return error(401, "UNAUTHENTICATED", "Authentication required.");
}

export function forbidden() {
  return error(403, "FORBIDDEN", "You do not have access to this resource.");
}

export function encodeCursor(createdAt: string, id: string): string {
  return Buffer.from(JSON.stringify({ c: createdAt, i: id.slice(0, 4) })).toString("base64url");
}

export function decodeCursor(cursor: string): { c: string; i: string } | null {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString());
    if (typeof parsed.c === "string" && typeof parsed.i === "string") return parsed;
    return null;
  } catch {
    return null;
  }
}

export function paginate<T extends { createdAt: string; id: string | number }>(
  items: T[],
  limit: number,
  cursor: string | null,
): { data: T[]; pagination: Pagination } {
  let sorted = [...items].sort((a, b) => {
    const dateCmp = b.createdAt.localeCompare(a.createdAt);
    if (dateCmp !== 0) return dateCmp;
    return String(b.id).localeCompare(String(a.id));
  });

  if (cursor) {
    const decoded = decodeCursor(cursor);
    if (!decoded) throw new Error("INVALID_CURSOR");
    const idx = sorted.findIndex(
      (item) =>
        item.createdAt < decoded.c ||
        (item.createdAt === decoded.c && String(item.id).slice(0, 4) <= decoded.i),
    );
    if (idx >= 0) sorted = sorted.slice(idx);
    else sorted = [];
  }

  const data = sorted.slice(0, limit);
  const hasMore = sorted.length > limit;
  const last = data[data.length - 1];
  const nextCursor = hasMore && last ? encodeCursor(last.createdAt, String(last.id)) : null;

  return {
    data,
    pagination: { limit, count: data.length, hasMore, nextCursor },
  };
}
