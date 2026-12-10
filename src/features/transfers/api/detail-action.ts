"use server";

import { apiGet } from "@/shared/api/http-client";
import { actionError, actionOk, type ActionResult } from "@/shared/api/action-result";
import { requireSession } from "@/shared/session";
import type { Transfer, TransferEvent } from "@/shared/types/api";

export async function loadTransferAction(transferId: string): Promise<ActionResult<Transfer>> {
  try {
    const token = await requireSession();
    const res = await apiGet<Transfer>(`/transfers/${transferId}`, { token });
    return actionOk(res.data, "");
  } catch (err) {
    return actionError(err);
  }
}

export async function loadTransferEventsAction(
  transferId: string,
): Promise<ActionResult<TransferEvent[]>> {
  try {
    const token = await requireSession();
    const res = await apiGet<TransferEvent[]>(`/transfers/${transferId}/events`, { token });
    return actionOk(res.data, "");
  } catch (err) {
    return actionError(err);
  }
}
