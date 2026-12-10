import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { parseEnv } from "./env";

const valid = {
  API_URL: "http://localhost:8000",
  SESSION_COOKIE_SECURE: "false",
  API_MOCKING: "true",
  MOCK_SETTLEMENT_SECONDS: "20",
};

describe("parseEnv", () => {
  it("parses a complete local configuration", () => {
    expect(parseEnv(valid)).toEqual({
      API_URL: "http://localhost:8000",
      SESSION_COOKIE_SECURE: false,
      API_MOCKING: true,
      MOCK_SETTLEMENT_SECONDS: 20,
    });
  });

  it("uses safe defaults when only API_URL is set", () => {
    expect(parseEnv({ API_URL: "https://api.example.com" })).toEqual({
      API_URL: "https://api.example.com",
      SESSION_COOKIE_SECURE: true,
      API_MOCKING: false,
      MOCK_SETTLEMENT_SECONDS: 20,
    });
  });

  it("fails with a clear message when API_URL is missing", () => {
    expect(() => parseEnv({ ...valid, API_URL: undefined })).toThrow(
      /Invalid environment configuration:\n- API_URL is required/,
    );
  });

  it("treats an empty API_URL as missing", () => {
    expect(() => parseEnv({ ...valid, API_URL: "" })).toThrow(/API_URL is required/);
  });

  it("rejects an API_URL that is not http(s)", () => {
    expect(() => parseEnv({ ...valid, API_URL: "localhost:8000" })).toThrow(/API_URL must be an http\(s\) URL/);
    expect(() => parseEnv({ ...valid, API_URL: "ftp://example.com" })).toThrow(/API_URL/);
  });

  it("rejects flags that are not true or false", () => {
    expect(() => parseEnv({ ...valid, API_MOCKING: "yes" })).toThrow(/API_MOCKING must be "true" or "false"/);
    expect(() => parseEnv({ ...valid, SESSION_COOKIE_SECURE: "1" })).toThrow(/SESSION_COOKIE_SECURE/);
  });

  it("rejects a settlement delay that is not a positive whole number", () => {
    expect(() => parseEnv({ ...valid, MOCK_SETTLEMENT_SECONDS: "abc" })).toThrow(/MOCK_SETTLEMENT_SECONDS/);
    expect(() => parseEnv({ ...valid, MOCK_SETTLEMENT_SECONDS: "0" })).toThrow(/MOCK_SETTLEMENT_SECONDS must be at least 1/);
    expect(() => parseEnv({ ...valid, MOCK_SETTLEMENT_SECONDS: "1.5" })).toThrow(/MOCK_SETTLEMENT_SECONDS/);
  });

  it("refuses the mock API in production", () => {
    expect(() => parseEnv({ ...valid, API_MOCKING: "true", VERCEL_ENV: "production" })).toThrow(
      /API_MOCKING must not be true in production/,
    );
  });

  it("allows the mock API on previews and production without mocks", () => {
    expect(parseEnv({ ...valid, VERCEL_ENV: "preview" }).API_MOCKING).toBe(true);
    expect(parseEnv({ ...valid, API_MOCKING: "false", VERCEL_ENV: "production" }).API_MOCKING).toBe(false);
  });

  it("names every problem at once", () => {
    expect(() => parseEnv({ API_MOCKING: "maybe" })).toThrow(/API_URL is required\n- API_MOCKING/);
  });
});
