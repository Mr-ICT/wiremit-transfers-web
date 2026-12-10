import "server-only";

import { apiGet } from "@/shared/api/http-client";
import type { Wallet } from "@/shared/types/api";

export async function getWallet(customerId: string, token: string) {
  return apiGet<Wallet>(`/customers/${customerId}/wallet`, { token });
}
