import "server-only";

import { unstable_rethrow } from "next/navigation";

import { isApiError } from "./errors";

/** What every Server Action returns, so every form handles success and failure the same way. */
export type ActionResult<T> =
  | { ok: true; data: T; message: string }
  | { ok: false; code: string; message: string; fieldErrors: Record<string, string> };

export const UNEXPECTED_ERROR_MESSAGE = "Something went wrong. Try again.";

export function actionOk<T>(data: T, message: string): ActionResult<T> {
  return { ok: true, data, message };
}

/**
 * Turns a thrown error into `{ ok: false, ... }` for a form. ApiError keeps its code, message and
 * field errors; anything else becomes INTERNAL_ERROR with a generic message, so no internal detail
 * reaches the browser. Next.js control-flow errors (redirect, notFound) are rethrown.
 */
export function actionError(error: unknown): ActionResult<never> {
  unstable_rethrow(error);
  if (isApiError(error)) {
    return { ok: false, code: error.code, message: error.message, fieldErrors: error.fieldErrors };
  }
  return { ok: false, code: "INTERNAL_ERROR", message: UNEXPECTED_ERROR_MESSAGE, fieldErrors: {} };
}
