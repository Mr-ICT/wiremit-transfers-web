"use server";

import { apiGetList } from "@/shared/api/http-client";
import { actionError, actionOk, type ActionResult } from "@/shared/api/action-result";
import { requireSession } from "@/shared/session";
import type { WalletEntry, Pagination } from "@/shared/types/api";

type EntryPage = { entries: WalletEntry[]; pagination: Pagination };

export async function loadWalletEntriesAction(
  customerId: string,
  options: { cursor?: string; limit?: number },
): Promise<ActionResult<EntryPage>> {
  try {
    const token = await requireSession();
    const res = await apiGetList<WalletEntry>(`/customers/${customerId}/wallet/entries`, {
      token,
      query: {
        cursor: options.cursor,
        limit: options.limit,
      },
    });
    return actionOk({ entries: res.data, pagination: res.pagination }, "");
  } catch (err) {
    return actionError(err);
  }
}
