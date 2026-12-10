import { describe, expect, it } from "vitest";

import { formatAgo, formatDate, formatDateTime } from "./dates";

describe("formatDate", () => {
  it("formats a UTC timestamp in the given zone", () => {
    expect(formatDate("2026-12-09T10:15:00Z", { timeZone: "UTC" })).toBe("9 Dec 2026");
  });

  it("moves to the next day when the zone is ahead", () => {
    expect(formatDate("2026-12-09T23:30:00Z", { timeZone: "Africa/Harare" })).toBe("10 Dec 2026");
  });

  it("rejects text that is not a timestamp", () => {
    expect(() => formatDate("yesterday")).toThrow(TypeError);
  });
});

describe("formatDateTime", () => {
  it("shows a 24-hour local time", () => {
    expect(formatDateTime("2026-12-09T10:15:00Z", { timeZone: "UTC" })).toBe("9 Dec 2026, 10:15");
    expect(formatDateTime("2026-12-09T10:15:00Z", { timeZone: "Africa/Harare" })).toBe(
      "9 Dec 2026, 12:15",
    );
  });
});

describe("formatAgo", () => {
  const now = new Date("2026-12-09T10:15:12Z");

  it.each([
    ["2026-12-09T10:15:00Z", "12 s ago"],
    ["2026-12-09T10:15:12Z", "0 s ago"],
    ["2026-12-09T10:12:00Z", "3 min ago"],
    ["2026-12-09T08:00:00Z", "2 h ago"],
    ["2026-12-07T10:15:12Z", "2 d ago"],
  ])("formats %s as %s", (iso, expected) => {
    expect(formatAgo(iso, now)).toBe(expected);
  });

  it("never shows a negative age for a clock slightly ahead", () => {
    expect(formatAgo("2026-12-09T10:15:20Z", now)).toBe("0 s ago");
  });
});
