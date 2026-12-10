import "server-only";

import { apiGet } from "@/shared/api/http-client";
import type { MonthlySummary } from "@/shared/types/api";

export async function getMonthlySummary(customerId: string, token: string, month?: string) {
  return apiGet<MonthlySummary>(`/customers/${customerId}/summary`, {
    token,
    query: { month },
  });
}
