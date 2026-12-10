import { describe, expect, it } from "vitest";

import { loginSchema, registerSchema } from "./schemas";

describe("loginSchema", () => {
  it("accepts valid credentials", () => {
    const result = loginSchema.safeParse({ email: "a@b.com", password: "x" });
    expect(result.success).toBe(true);
  });

  it("rejects missing email", () => {
    const result = loginSchema.safeParse({ email: "", password: "x" });
    expect(result.success).toBe(false);
  });

  it("rejects invalid email", () => {
    const result = loginSchema.safeParse({ email: "not-an-email", password: "x" });
    expect(result.success).toBe(false);
  });

  it("rejects empty password", () => {
    const result = loginSchema.safeParse({ email: "a@b.com", password: "" });
    expect(result.success).toBe(false);
  });
});

describe("registerSchema", () => {
  const valid = { fullName: "Test User", email: "a@b.com", password: "long-enough-pw" };

  it("accepts valid input", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects empty full name", () => {
    expect(registerSchema.safeParse({ ...valid, fullName: "" }).success).toBe(false);
  });

  it("rejects full name over 120 chars", () => {
    expect(registerSchema.safeParse({ ...valid, fullName: "a".repeat(121) }).success).toBe(false);
  });

  it("rejects password under 12 chars", () => {
    expect(registerSchema.safeParse({ ...valid, password: "short" }).success).toBe(false);
  });

  it("accepts password of exactly 12 chars", () => {
    expect(registerSchema.safeParse({ ...valid, password: "a".repeat(12) }).success).toBe(true);
  });

  it("rejects password over 128 chars", () => {
    expect(registerSchema.safeParse({ ...valid, password: "a".repeat(129) }).success).toBe(false);
  });
});
