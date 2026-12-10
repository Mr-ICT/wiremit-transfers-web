import { http } from "msw";

import type { StoredWalletEntry } from "../db";
import { customerIdFromToken, db, findWallet } from "../db";
import { error, forbidden, ok, page, paginate, unauthenticated } from "../envelope";
import { extractToken } from "./auth";

const API_URL = "http://localhost:8000";

function requireAuth(request: Request): string | ReturnType<typeof unauthenticated> {
  const token = extractToken(request);
  if (!token) return unauthenticated();
  const customerId = customerIdFromToken(token);
  if (!customerId) return unauthenticated();
  return customerId;
}

function requireOwnership(
  request: Request,
  paramId: string,
): string | ReturnType<typeof unauthenticated | typeof forbidden> {
  const result = requireAuth(request);
  if (typeof result !== "string") return result;
  if (result !== paramId) return forbidden();
  return result;
}

export const customerHandlers = [
  // GET /customers/{id}/recipients
  http.get(`${API_URL}/customers/:id/recipients`, ({ request, params }) => {
    const customerId = requireOwnership(request, params.id as string);
    if (typeof customerId !== "string") return customerId;

    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.toLowerCase();
    const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? "20", 10) || 20, 1), 100);
    const cursor = url.searchParams.get("cursor");

    let recipients = db.recipients.filter((r) => r.ownerId === customerId);
    if (q) {
      recipients = recipients.filter((r) => r.fullName.toLowerCase().includes(q));
    }

    try {
      const { data, pagination } = paginate(recipients, limit, cursor);
      return page(data, `${data.length} recipient${data.length === 1 ? "" : "s"} returned.`, pagination);
    } catch {
      return error(400, "INVALID_CURSOR", "The cursor cannot be decoded.");
    }
  }),

  // GET /customers/{id}/wallet
  http.get(`${API_URL}/customers/:id/wallet`, ({ request, params }) => {
    const customerId = requireOwnership(request, params.id as string);
    if (typeof customerId !== "string") return customerId;

    const wallet = findWallet(customerId);
    if (!wallet) return unauthenticated();
    return ok(wallet, "OK");
  }),

  // GET /customers/{id}/wallet/entries
  http.get(`${API_URL}/customers/:id/wallet/entries`, ({ request, params }) => {
    const customerId = requireOwnership(request, params.id as string);
    if (typeof customerId !== "string") return customerId;

    const url = new URL(request.url);
    const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? "20", 10) || 20, 1), 100);
    const cursor = url.searchParams.get("cursor");

    const entries = (db.walletEntries as StoredWalletEntry[])
      .filter((e) => e.customerId === customerId)
      .map(({ customerId: _cid, ...entry }) => (void _cid, entry));

    try {
      const { data, pagination } = paginate(entries, limit, cursor);
      return page(data, `${data.length} entr${data.length === 1 ? "y" : "ies"} returned.`, pagination);
    } catch {
      return error(400, "INVALID_CURSOR", "The cursor cannot be decoded.");
    }
  }),

  // GET /customers/{id}/transfers
  http.get(`${API_URL}/customers/:id/transfers`, ({ request, params }) => {
    const customerId = requireOwnership(request, params.id as string);
    if (typeof customerId !== "string") return customerId;

    const url = new URL(request.url);
    const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? "20", 10) || 20, 1), 100);
    const cursor = url.searchParams.get("cursor");
    const statusFilter = url.searchParams.get("status") as string | null;
    const directionFilter = url.searchParams.get("direction") ?? "sent";

    let transfers = db.transfers.filter((t) => {
      if (directionFilter === "sent") return t.customerId === customerId;
      if (directionFilter === "received") {
        const recipient = db.recipients.find((r) => r.id === t.recipientId);
        return recipient?.customerId === customerId;
      }
      return false;
    });

    if (statusFilter) {
      transfers = transfers.filter((t) => t.status === statusFilter);
    }

    const withDirection = transfers.map((t) => ({
      ...t,
      direction: (t.customerId === customerId ? "SENT" : "RECEIVED") as "SENT" | "RECEIVED",
    }));

    try {
      const { data, pagination } = paginate(withDirection, limit, cursor);
      return page(data, `${data.length} transfer${data.length === 1 ? "" : "s"} returned.`, pagination);
    } catch {
      return error(400, "INVALID_CURSOR", "The cursor cannot be decoded.");
    }
  }),

  // GET /customers/{id}/summary
  http.get(`${API_URL}/customers/:id/summary`, ({ request, params }) => {
    const customerId = requireOwnership(request, params.id as string);
    if (typeof customerId !== "string") return customerId;

    const url = new URL(request.url);
    const monthParam = url.searchParams.get("month") ?? new Date().toISOString().slice(0, 7);

    const monthTransfers = db.transfers.filter((t) => {
      if (t.customerId !== customerId) return false;
      if (t.status === "CANCELLED" || t.status === "FAILED") return false;
      return t.createdAt.slice(0, 7) === monthParam;
    });

    let totalAmountCents = 0;
    let totalFeesCents = 0;
    for (const t of monthTransfers) {
      totalAmountCents += parseMoneyCents(t.amount);
      totalFeesCents += parseMoneyCents(t.fee);
    }

    return ok(
      {
        customerId,
        month: monthParam,
        transferCount: monthTransfers.length,
        totalAmount: formatMoneyCents(totalAmountCents),
        totalFees: formatMoneyCents(totalFeesCents),
        currency: "USD",
        asOf: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      },
      "OK",
    );
  }),
];

function parseMoneyCents(money: string): number {
  const [whole, frac = "00"] = money.replace(/,/g, "").split(".");
  return Math.abs(parseInt(whole, 10)) * 100 + parseInt(frac.padEnd(2, "0"), 10);
}

function formatMoneyCents(cents: number): string {
  const whole = Math.floor(cents / 100);
  const frac = String(cents % 100).padStart(2, "0");
  return `${whole}.${frac}`;
}
