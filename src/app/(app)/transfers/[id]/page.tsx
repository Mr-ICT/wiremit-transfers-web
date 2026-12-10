import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const instant = false;

import { getTransfer, getTransferEvents, TransferDetail } from "@/features/transfers";
import { apiGet } from "@/shared/api/http-client";
import { ApiError } from "@/shared/api/errors";
import { requireSession } from "@/shared/session";
import type { Customer } from "@/shared/types/api";

export const metadata: Metadata = {
  title: "Transfer",
};

type Props = {
  params: Promise<{ id: string }>;
};

export default async function TransferDetailPage({ params }: Props) {
  const { id } = await params;
  const token = await requireSession();

  let transfer;
  try {
    const res = await getTransfer(id, token);
    transfer = res.data;
  } catch (err) {
    if (err instanceof ApiError && err.code === "TRANSFER_NOT_FOUND") notFound();
    throw err;
  }

  const [eventsRes, meRes] = await Promise.all([
    getTransferEvents(id, token),
    apiGet<Customer>("/me", { token }),
  ]);

  const isSender = meRes.data.id === transfer.customerId;

  return (
    <TransferDetail
      initial={transfer}
      events={eventsRes.data}
      isSender={isSender}
    />
  );
}
