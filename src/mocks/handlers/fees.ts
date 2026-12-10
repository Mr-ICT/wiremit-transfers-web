import { http, HttpResponse } from "msw";

import { computeFee, computeTotal, customerIdFromToken } from "../db";
import { fieldError, ok, unauthenticated, validationError } from "../envelope";

const API_URL = "http://localhost:8000";

function extractToken(request: Request): string | undefined {
  const header = request.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return undefined;
  return header.slice(7);
}

export const feesHandlers = [
  // GET /health (not enveloped)
  http.get(`${API_URL}/health`, () => {
    return HttpResponse.json({ status: "ok" });
  }),

  // GET /fees/quote
  http.get(`${API_URL}/fees/quote`, ({ request }) => {
    const token = extractToken(request);
    if (!token || !customerIdFromToken(token)) return unauthenticated();

    const url = new URL(request.url);
    const amountParam = url.searchParams.get("amount");

    if (!amountParam) {
      return validationError([
        fieldError("amount", "query", "REQUIRED", "amount is required."),
      ]);
    }

    const amountNum = parseFloat(amountParam);
    if (isNaN(amountNum)) {
      return validationError([
        fieldError("amount", "query", "INVALID_FORMAT", "amount must be a number."),
      ]);
    }

    const parts = amountParam.split(".");
    if (parts[1] && parts[1].length > 2) {
      return validationError([
        fieldError("amount", "query", "TOO_MANY_DECIMALS", "amount must have at most 2 decimal places.", {
          maxDecimals: 2,
        }),
      ]);
    }

    if (amountNum < 10 || amountNum > 1000) {
      return validationError([
        fieldError("amount", "query", "OUT_OF_RANGE", "amount must be between 10.00 and 1000.00 USD.", {
          min: "10.00",
          max: "1000.00",
        }),
      ]);
    }

    const normalizedAmount = amountNum.toFixed(2);
    const fee = computeFee(normalizedAmount);
    const total = computeTotal(normalizedAmount, fee);

    return ok({ amount: normalizedAmount, fee, total, currency: "USD" }, "OK");
  }),
];
