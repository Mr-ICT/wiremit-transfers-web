import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { ApiListResponse } from "./envelope";
import { listQuery, nextCursorOf, toPage } from "./pagination";

const meta = { requestId: "req_1", timestamp: "2026-12-09T10:16:03Z" };

describe("toPage", () => {
  it("returns the items and the cursor for Load more", () => {
    const response: ApiListResponse<string> = {
      status: 200,
      code: "OK",
      message: "2 transfers returned.",
      data: ["a", "b"],
      meta,
      pagination: { limit: 2, count: 2, hasMore: true, nextCursor: "abc" },
    };
    expect(toPage(response)).toEqual({ items: ["a", "b"], nextCursor: "abc", hasMore: true });
  });
});

describe("nextCursorOf", () => {
  it("is null on the last page", () => {
    expect(nextCursorOf({ limit: 20, count: 3, hasMore: false, nextCursor: null })).toBeNull();
    expect(nextCursorOf({ limit: 20, count: 3, hasMore: false, nextCursor: "stale" })).toBeNull();
  });
});

describe("listQuery", () => {
  it("is empty for the first page with the default limit", () => {
    expect(listQuery()).toEqual({});
    expect(listQuery({ cursor: "" })).toEqual({});
  });

  it("passes the cursor back as is", () => {
    expect(listQuery({ limit: 20, cursor: "eyJj" })).toEqual({ limit: "20", cursor: "eyJj" });
  });

  it("keeps the limit within 1–100", () => {
    expect(listQuery({ limit: 500 })).toEqual({ limit: "100" });
    expect(listQuery({ limit: 0 })).toEqual({ limit: "1" });
    expect(listQuery({ limit: 5.7 })).toEqual({ limit: "5" });
  });
});
