import "server-only";

import { apiGet, apiGetList } from "@/shared/api/http-client";
import type { MonthlySummary, WalletEntry } from "@/shared/types/api";

export async function getMonthlySummary(customerId: string, token: string, month?: string) {
  return apiGet<MonthlySummary>(`/customers/${customerId}/summary`, {
    token,
    query: { month },
  });
}

export async function getWalletEntries(customerId: string, token: string, cursor?: string) {
  return apiGetList<WalletEntry>(`/customers/${customerId}/wallet/entries`, {
    token,
    query: { cursor },
  });
}
