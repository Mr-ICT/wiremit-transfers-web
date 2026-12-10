import type { Metadata } from "next";

export const instant = false;

import { getTransfers, TransferList } from "@/features/transfers";
import { PageHeader } from "@/shared/components/page-header";
import { apiGet } from "@/shared/api/http-client";
import { requireSession } from "@/shared/session";
import type { Customer } from "@/shared/types/api";

export const metadata: Metadata = {
  title: "Transfers",
};

type Props = {
  searchParams: Promise<{ direction?: string; status?: string }>;
};

export default async function TransfersPage({ searchParams }: Props) {
  const params = await searchParams;
  const token = await requireSession();
  const meRes = await apiGet<Customer>("/me", { token });
  const customer = meRes.data;

  const direction = params.direction ?? "sent";
  const status = params.status;

  const res = await getTransfers(customer.id, token, {
    direction,
    status,
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Transfers" />
      <TransferList
        customerId={customer.id}
        initial={res.data}
        pagination={res.pagination}
      />
    </div>
  );
}
