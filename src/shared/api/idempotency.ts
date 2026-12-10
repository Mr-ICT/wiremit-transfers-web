import "server-only";

/**
 * A new Idempotency-Key (UUID v4) for one intended transfer. Create it when the send form renders,
 * reuse it on retry, and replace it only after a successful send or when the user edits the form.
 */
export function createIdempotencyKey(): string {
  return crypto.randomUUID();
}
