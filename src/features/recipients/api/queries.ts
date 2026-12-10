import "server-only";

import { apiGetList } from "@/shared/api/http-client";
import type { Recipient } from "@/shared/types/api";

export async function getRecipients(customerId: string, token: string, q?: string) {
  return apiGetList<Recipient>(`/customers/${customerId}/recipients`, {
    token,
    query: { q },
  });
}
