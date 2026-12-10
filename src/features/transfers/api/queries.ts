import "server-only";

import { apiGet, apiGetList } from "@/shared/api/http-client";
import type { Transfer, TransferEvent } from "@/shared/types/api";

export async function getTransfers(
  customerId: string,
  token: string,
  options?: { status?: string; direction?: string; limit?: number; cursor?: string },
) {
  return apiGetList<Transfer>(`/customers/${customerId}/transfers`, {
    token,
    query: {
      status: options?.status,
      direction: options?.direction,
      limit: options?.limit,
      cursor: options?.cursor,
    },
  });
}

export async function getTransfer(transferId: string, token: string) {
  return apiGet<Transfer>(`/transfers/${transferId}`, { token });
}

export async function getTransferEvents(transferId: string, token: string) {
  return apiGet<TransferEvent[]>(`/transfers/${transferId}/events`, { token });
}
