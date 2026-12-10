import "server-only";

import { z } from "zod";

// The only place that reads environment variables. Every variable is server-only.

const booleanFlag = (fallback: "true" | "false") =>
  z
    .enum(["true", "false"], { error: 'must be "true" or "false"' })
    .default(fallback)
    .transform((value) => value === "true");

const envSchema = z
  .object({
    API_URL: z.url({
      protocol: /^https?$/,
      error: "must be an http(s) URL, e.g. http://localhost:8000",
    }),
    SESSION_COOKIE_SECURE: booleanFlag("true"),
    API_MOCKING: booleanFlag("false"),
    MOCK_SETTLEMENT_SECONDS: z.coerce
      .number({ error: "must be a whole number of seconds" })
      .int({ error: "must be a whole number of seconds" })
      .positive({ error: "must be at least 1" })
      .default(20),
    // Set by Vercel; read only to keep the mock API out of production.
    VERCEL_ENV: z.string().optional(),
  })
  .refine((env) => !(env.API_MOCKING && env.VERCEL_ENV === "production"), {
    path: ["API_MOCKING"],
    message: "must not be true in production",
  });

export type Env = Omit<z.infer<typeof envSchema>, "VERCEL_ENV">;

type Source = Record<string, string | undefined>;

/** Validates the given variables; throws one error naming every problem. */
export function parseEnv(source: Source): Env {
  // Treat empty values as unset, so `API_URL=` fails as missing rather than as a bad URL.
  const cleaned = Object.fromEntries(
    Object.entries(source).map(([key, value]) => [key, value === "" ? undefined : value]),
  );
  const result = envSchema.safeParse(cleaned);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => {
      const name = issue.path.join(".") || "env";
      const missing = issue.code === "invalid_type" && cleaned[name] === undefined;
      const message = missing ? "is required" : issue.message;
      return `- ${name} ${message}`;
    });
    throw new Error(`Invalid environment configuration:\n${problems.join("\n")}`);
  }
  const { API_URL, SESSION_COOKIE_SECURE, API_MOCKING, MOCK_SETTLEMENT_SECONDS } = result.data;
  return { API_URL, SESSION_COOKIE_SECURE, API_MOCKING, MOCK_SETTLEMENT_SECONDS };
}

let cached: Env | undefined;

/** The validated environment, read once. Fails on first use with a clear message. */
export function getEnv(): Env {
  cached ??= parseEnv({
    API_URL: process.env.API_URL,
    SESSION_COOKIE_SECURE: process.env.SESSION_COOKIE_SECURE,
    API_MOCKING: process.env.API_MOCKING,
    MOCK_SETTLEMENT_SECONDS: process.env.MOCK_SETTLEMENT_SECONDS,
    VERCEL_ENV: process.env.VERCEL_ENV,
  });
  return cached;
}
