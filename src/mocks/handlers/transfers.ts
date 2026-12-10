import { http } from "msw";

import type { Transfer } from "@/shared/types/api";

import {
  addTransferEvent,
  addWalletEntry,
  compareMoney,
  computeFee,
  computeTotal,
  customerIdFromToken,
  db,
  findCustomerById,
  findWallet,
  getEventsForTransfer,
  getTransferWithDirection,
  now,
} from "../db";
import {
  created,
  error,
  fieldError,
  forbidden,
  ok,
  replayed,
  unauthenticated,
  validationError,
} from "../envelope";
import { extractToken } from "./auth";

const API_URL = "http://localhost:8000";

const SETTLEMENT_DELAY_MS = (parseInt(process.env.MOCK_SETTLEMENT_SECONDS ?? "20", 10) || 20) * 1000;

function requireAuth(request: Request): string | ReturnType<typeof unauthenticated> {
  const token = extractToken(request);
  if (!token) return unauthenticated();
  const customerId = customerIdFromToken(token);
  if (!customerId) return unauthenticated();
  return customerId;
}

function settleTransfer(transferId: string): void {
  const transfer = db.transfers.find((t) => t.id === transferId);
  if (!transfer || transfer.status !== "PENDING") return;

  const timestamp = now();
  const amountEndsIn13 = transfer.amount.endsWith(".13");

  if (amountEndsIn13) {
    // FAILED: refund the total to the sender
    transfer.status = "FAILED";
    transfer.updatedAt = timestamp;
    addWalletEntry(transfer.customerId, "TRANSFER_REFUND", transfer.total, transferId, timestamp);
    addTransferEvent(transferId, "PENDING", "FAILED", "Payment provider declined the transfer.", timestamp);
  } else {
    // PAID: credit the amount to the recipient
    transfer.status = "PAID";
    transfer.updatedAt = timestamp;

    const recipient = db.recipients.find((r) => r.id === transfer.recipientId);
    if (recipient) {
      addWalletEntry(recipient.customerId, "TRANSFER_CREDIT", transfer.amount, transferId, timestamp);
    }
    addTransferEvent(transferId, "PENDING", "PAID", "Transfer settled.", timestamp);
  }

  db.settlementTimers.delete(transferId);
}

export const transferHandlers = [
  // POST /transfers
  http.post(`${API_URL}/transfers`, async ({ request }) => {
    const authResult = requireAuth(request);
    if (typeof authResult !== "string") return authResult;
    const loggedInCustomerId = authResult;

    // Idempotency-Key required
    const idempotencyKey = request.headers.get("Idempotency-Key");
    if (!idempotencyKey) {
      return error(400, "IDEMPOTENCY_KEY_REQUIRED", "The Idempotency-Key header is required.");
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return validationError([
        fieldError("body", "body", "MALFORMED_JSON", "The request body is not valid JSON."),
      ]);
    }

    const { customerId, recipientId, amount, ...rest } = body as Record<string, unknown>;
    const errors = [];

    if (Object.keys(rest).length > 0) {
      for (const key of Object.keys(rest)) {
        errors.push(fieldError(key, "body", "UNKNOWN_FIELD", `${key} is not a recognised field.`));
      }
    }
    if (!customerId || typeof customerId !== "string") {
      errors.push(fieldError("customerId", "body", "REQUIRED", "customerId is required."));
    }
    if (!recipientId || typeof recipientId !== "string") {
      errors.push(fieldError("recipientId", "body", "REQUIRED", "recipientId is required."));
    }
    if (amount === undefined || amount === null) {
      errors.push(fieldError("amount", "body", "REQUIRED", "amount is required."));
    } else {
      const amountStr = String(amount);
      const amountNum = parseFloat(amountStr);
      if (isNaN(amountNum)) {
        errors.push(fieldError("amount", "body", "INVALID_FORMAT", "amount must be a number."));
      } else {
        const parts = amountStr.split(".");
        if (parts[1] && parts[1].length > 2) {
          errors.push(
            fieldError("amount", "body", "TOO_MANY_DECIMALS", "amount must have at most 2 decimal places.", {
              maxDecimals: 2,
            }),
          );
        } else if (amountNum < 10 || amountNum > 1000) {
          errors.push(
            fieldError("amount", "body", "OUT_OF_RANGE", "amount must be between 10.00 and 1000.00 USD.", {
              min: "10.00",
              max: "1000.00",
            }),
          );
        }
      }
    }

    if (errors.length > 0) return validationError(errors);

    // Ownership check
    if (customerId !== loggedInCustomerId) return forbidden();

    // Recipient check
    const recipientEntry = db.recipients.find(
      (r) => r.id === recipientId && r.ownerId === loggedInCustomerId,
    );
    if (!recipientEntry) {
      return error(400, "RECIPIENT_NOT_OWNED", "Recipient not found or does not belong to you.");
    }

    // Normalize amount to 2 decimal places
    const normalizedAmount = parseFloat(String(amount)).toFixed(2);
    const bodyKey = JSON.stringify({ customerId, recipientId, amount: normalizedAmount });

    // Idempotency check
    const existing = db.idempotencyKeys.get(`${loggedInCustomerId}:${idempotencyKey}`);
    if (existing) {
      if (existing.body === bodyKey) {
        const transfer = db.transfers.find((t) => t.id === existing.transferId)!;
        return replayed(
          getTransferWithDirection(transfer, loggedInCustomerId),
          "Transfer already created.",
        );
      }
      return error(409, "IDEMPOTENCY_KEY_REUSED", "This idempotency key was used with a different request body.");
    }

    // Funds check
    const fee = computeFee(normalizedAmount);
    const total = computeTotal(normalizedAmount, fee);
    const wallet = findWallet(loggedInCustomerId)!;
    if (compareMoney(wallet.balance, total) < 0) {
      return error(409, "INSUFFICIENT_FUNDS", "Your balance is too low for this transfer.");
    }

    // Create the transfer
    const transferId = crypto.randomUUID();
    const timestamp = now();
    const sender = findCustomerById(loggedInCustomerId)!;

    const transfer: Transfer = {
      id: transferId,
      customerId: loggedInCustomerId,
      recipientId: recipientId as string,
      senderName: sender.fullName,
      recipientName: recipientEntry.fullName,
      direction: "SENT",
      amount: normalizedAmount,
      fee,
      total,
      currency: "USD",
      status: "PENDING",
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    db.transfers.push(transfer);
    db.idempotencyKeys.set(`${loggedInCustomerId}:${idempotencyKey}`, {
      customerId: loggedInCustomerId,
      body: bodyKey,
      transferId,
    });

    // Hold the total from sender's wallet
    addWalletEntry(loggedInCustomerId, "TRANSFER_HOLD", `-${total}`, transferId, timestamp);
    addTransferEvent(transferId, null, "PENDING", "Transfer created.", timestamp);

    // Schedule settlement
    const timer = setTimeout(() => settleTransfer(transferId), SETTLEMENT_DELAY_MS);
    db.settlementTimers.set(transferId, timer);

    return created(transfer, "Transfer created.", `/transfers/${transferId}`);
  }),

  // GET /transfers/{id}
  http.get(`${API_URL}/transfers/:id`, ({ request, params }) => {
    const authResult = requireAuth(request);
    if (typeof authResult !== "string") return authResult;
    const loggedInCustomerId = authResult;

    const transfer = db.transfers.find((t) => t.id === params.id);
    if (!transfer) {
      return error(404, "TRANSFER_NOT_FOUND", "Transfer not found.");
    }

    // Visible to sender and recipient
    const recipientEntry = db.recipients.find((r) => r.id === transfer.recipientId);
    const isRecipient = recipientEntry?.customerId === loggedInCustomerId;
    if (transfer.customerId !== loggedInCustomerId && !isRecipient) {
      return error(404, "TRANSFER_NOT_FOUND", "Transfer not found.");
    }

    return ok(getTransferWithDirection(transfer, loggedInCustomerId), "OK");
  }),

  // GET /transfers/{id}/events
  http.get(`${API_URL}/transfers/:id/events`, ({ request, params }) => {
    const authResult = requireAuth(request);
    if (typeof authResult !== "string") return authResult;
    const loggedInCustomerId = authResult;

    const transfer = db.transfers.find((t) => t.id === params.id);
    if (!transfer) {
      return error(404, "TRANSFER_NOT_FOUND", "Transfer not found.");
    }

    const recipientEntry = db.recipients.find((r) => r.id === transfer.recipientId);
    const isRecipient = recipientEntry?.customerId === loggedInCustomerId;
    if (transfer.customerId !== loggedInCustomerId && !isRecipient) {
      return error(404, "TRANSFER_NOT_FOUND", "Transfer not found.");
    }

    const events = getEventsForTransfer(transfer.id);
    return ok(events, `${events.length} event${events.length === 1 ? "" : "s"} returned.`);
  }),

  // PATCH /transfers/{id}/cancel
  http.patch(`${API_URL}/transfers/:id/cancel`, ({ request, params }) => {
    const authResult = requireAuth(request);
    if (typeof authResult !== "string") return authResult;
    const loggedInCustomerId = authResult;

    const transfer = db.transfers.find((t) => t.id === params.id);
    if (!transfer) {
      return error(404, "TRANSFER_NOT_FOUND", "Transfer not found.");
    }

    if (transfer.customerId !== loggedInCustomerId) {
      return error(404, "TRANSFER_NOT_FOUND", "Transfer not found.");
    }

    if (transfer.status !== "PENDING") {
      return error(
        409,
        "TRANSFER_NOT_CANCELLABLE",
        `Only PENDING transfers can be cancelled; this one is ${transfer.status}.`,
      );
    }

    const timestamp = now();
    transfer.status = "CANCELLED";
    transfer.updatedAt = timestamp;

    // Clear settlement timer
    const timer = db.settlementTimers.get(transfer.id);
    if (timer) {
      clearTimeout(timer);
      db.settlementTimers.delete(transfer.id);
    }

    // Refund the total
    addWalletEntry(loggedInCustomerId, "TRANSFER_REFUND", transfer.total, transfer.id, timestamp);
    addTransferEvent(transfer.id, "PENDING", "CANCELLED", "Transfer cancelled.", timestamp);

    return ok(getTransferWithDirection(transfer, loggedInCustomerId), "Transfer cancelled.");
  }),
];
