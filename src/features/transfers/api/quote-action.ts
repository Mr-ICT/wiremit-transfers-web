"use server";

import { apiGet } from "@/shared/api/http-client";
import { actionError, actionOk, type ActionResult } from "@/shared/api/action-result";
import { requireSession } from "@/shared/session";
import type { Quote } from "@/shared/types/api";

export async function getQuoteAction(amount: string): Promise<ActionResult<Quote>> {
  try {
    const token = await requireSession();
    const res = await apiGet<Quote>("/fees/quote", { token, query: { amount } });
    return actionOk(res.data, "");
  } catch (err) {
    return actionError(err);
  }
}
