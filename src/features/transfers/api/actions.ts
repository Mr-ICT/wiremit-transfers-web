"use server";

import { apiGetList, apiPatch, apiPost } from "@/shared/api/http-client";
import { actionError, actionOk, type ActionResult } from "@/shared/api/action-result";
import { isApiError } from "@/shared/api/errors";
import { requireSession } from "@/shared/session";
import type { Transfer, Pagination } from "@/shared/types/api";

type TransferPage = { transfers: Transfer[]; pagination: Pagination };

export async function loadTransfersAction(
  customerId: string,
  options: { direction?: string; status?: string; cursor?: string; limit?: number },
): Promise<ActionResult<TransferPage>> {
  try {
    const token = await requireSession();
    const res = await apiGetList<Transfer>(`/customers/${customerId}/transfers`, {
      token,
      query: {
        direction: options.direction,
        status: options.status,
        cursor: options.cursor,
        limit: options.limit,
      },
    });
    return actionOk({ transfers: res.data, pagination: res.pagination }, "");
  } catch (err) {
    return actionError(err);
  }
}

export async function createTransferAction(
  customerId: string,
  recipientId: string,
  amount: string,
  idempotencyKey: string,
): Promise<ActionResult<Transfer>> {
  try {
    const token = await requireSession();
    const res = await apiPost<Transfer>("/transfers", {
      token,
      body: { customerId, recipientId, amount },
      idempotencyKey,
    });
    const isReplay = res.code === "REPLAYED";
    return actionOk(res.data, isReplay ? "This transfer was already sent." : "Transfer created.");
  } catch (err) {
    if (isApiError(err) && err.code === "INSUFFICIENT_FUNDS") {
      return { ok: false, code: err.code, message: err.message, fieldErrors: {} };
    }
    return actionError(err);
  }
}

export async function cancelTransferAction(transferId: string): Promise<ActionResult<Transfer>> {
  try {
    const token = await requireSession();
    const res = await apiPatch<Transfer>(`/transfers/${transferId}/cancel`, { token });
    return actionOk(res.data, "Transfer cancelled.");
  } catch (err) {
    return actionError(err);
  }
}
