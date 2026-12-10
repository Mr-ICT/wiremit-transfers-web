import { http } from "msw";

import {
  db,
  findCustomerByEmail,
  findCustomerById,
  generateToken,
  customerIdFromToken,
  now,
  addWalletEntry,
  maskEmail,
} from "../db";
import {
  created,
  error,
  fieldError,
  noContent,
  ok,
  unauthenticated,
  validationError,
} from "../envelope";

const API_URL = "http://localhost:8000";

function extractToken(request: Request): string | undefined {
  const header = request.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return undefined;
  return header.slice(7);
}

export const authHandlers = [
  // POST /auth/register
  http.post(`${API_URL}/auth/register`, async ({ request }) => {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return validationError([
        fieldError("body", "body", "MALFORMED_JSON", "The request body is not valid JSON."),
      ]);
    }

    const { fullName, email, password, ...rest } = body as Record<string, unknown>;
    const errors = [];

    if (Object.keys(rest).length > 0) {
      for (const key of Object.keys(rest)) {
        errors.push(fieldError(key, "body", "UNKNOWN_FIELD", `${key} is not a recognised field.`));
      }
    }
    if (!fullName || typeof fullName !== "string" || fullName.trim().length === 0) {
      errors.push(fieldError("fullName", "body", "REQUIRED", "fullName is required."));
    } else if (fullName.trim().length > 120) {
      errors.push(
        fieldError("fullName", "body", "TOO_LONG", "fullName must be at most 120 characters.", {
          max: 120,
        }),
      );
    }
    if (!email || typeof email !== "string") {
      errors.push(fieldError("email", "body", "REQUIRED", "email is required."));
    } else if (!email.includes("@")) {
      errors.push(fieldError("email", "body", "INVALID_FORMAT", "email must be a valid email."));
    }
    if (!password || typeof password !== "string") {
      errors.push(fieldError("password", "body", "REQUIRED", "password is required."));
    } else if (password.length < 12) {
      errors.push(
        fieldError("password", "body", "TOO_SHORT", "password must be at least 12 characters.", {
          min: 12,
        }),
      );
    } else if (password.length > 128) {
      errors.push(
        fieldError("password", "body", "TOO_LONG", "password must be at most 128 characters.", {
          max: 128,
        }),
      );
    }

    if (errors.length > 0) return validationError(errors);

    const emailStr = email as string;
    if (findCustomerByEmail(emailStr)) {
      return error(409, "EMAIL_TAKEN", "An account with this email already exists.");
    }

    const id = crypto.randomUUID();
    const timestamp = now();
    const customer = {
      id,
      fullName: (fullName as string).trim(),
      email: emailStr.toLowerCase(),
      password: password as string,
      balance: "0.00",
      currency: "USD",
      createdAt: timestamp,
    };
    db.customers.push(customer);
    db.wallets.push({
      customerId: id,
      balance: "0.00",
      currency: "USD",
      updatedAt: timestamp,
    });
    addWalletEntry(id, "WELCOME_CREDIT", "2500.00", null, timestamp);

    // Create recipient entries: new customer can send to everyone, everyone can send to new customer
    for (const other of db.customers) {
      if (other.id === id) continue;
      db.recipients.push(
        {
          id: crypto.randomUUID(),
          ownerId: id,
          customerId: other.id,
          fullName: other.fullName,
          maskedEmail: maskEmail(other.email),
          createdAt: timestamp,
        },
        {
          id: crypto.randomUUID(),
          ownerId: other.id,
          customerId: id,
          fullName: customer.fullName,
          maskedEmail: maskEmail(customer.email),
          createdAt: timestamp,
        },
      );
    }

    const { password: _pw, ...publicCustomer } = customer;
    void _pw;
    return created(publicCustomer, "Account created.", "/me");
  }),

  // POST /auth/login
  http.post(`${API_URL}/auth/login`, async ({ request }) => {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return validationError([
        fieldError("body", "body", "MALFORMED_JSON", "The request body is not valid JSON."),
      ]);
    }

    const { email, password, ...rest } = body as Record<string, unknown>;
    const errors = [];

    if (Object.keys(rest).length > 0) {
      for (const key of Object.keys(rest)) {
        errors.push(fieldError(key, "body", "UNKNOWN_FIELD", `${key} is not a recognised field.`));
      }
    }
    if (!email || typeof email !== "string") {
      errors.push(fieldError("email", "body", "REQUIRED", "email is required."));
    }
    if (!password || typeof password !== "string") {
      errors.push(fieldError("password", "body", "REQUIRED", "password is required."));
    }
    if (errors.length > 0) return validationError(errors);

    const customer = findCustomerByEmail(email as string);
    if (!customer || customer.password !== password) {
      return error(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
    }

    const token = generateToken();
    db.tokens.set(token, customer.id);

    return ok(
      { accessToken: token, tokenType: "Bearer" as const, expiresIn: 900 },
      "Logged in.",
    );
  }),

  // POST /auth/logout
  http.post(`${API_URL}/auth/logout`, ({ request }) => {
    const token = extractToken(request);
    if (!token || !customerIdFromToken(token)) return unauthenticated();
    db.tokens.delete(token);
    return noContent();
  }),

  // GET /me
  http.get(`${API_URL}/me`, ({ request }) => {
    const token = extractToken(request);
    if (!token) return unauthenticated();
    const customerId = customerIdFromToken(token);
    if (!customerId) return unauthenticated();
    const customer = findCustomerById(customerId);
    if (!customer) return unauthenticated();
    const { password: _pw, ...publicCustomer } = customer;
    void _pw;
    return ok(publicCustomer, "OK");
  }),
];

// Re-export the helper for other handlers
export { extractToken };
