import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createIdempotencyKey } from "./idempotency";

describe("createIdempotencyKey", () => {
  it("creates a fresh UUID v4 each time", () => {
    const keys = new Set(Array.from({ length: 50 }, createIdempotencyKey));
    expect(keys.size).toBe(50);
    for (const key of keys) {
      expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });
});
