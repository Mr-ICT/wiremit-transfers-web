import type { Metadata } from "next";

export const instant = false;

import { getRecipients } from "@/features/recipients";
import { SendMoneyForm } from "@/features/transfers";
import { getWallet } from "@/features/wallets";
import { PageHeader } from "@/shared/components/page-header";
import { apiGet } from "@/shared/api/http-client";
import { createIdempotencyKey } from "@/shared/api/idempotency";
import { requireSession } from "@/shared/session";
import type { Customer } from "@/shared/types/api";

export const metadata: Metadata = {
  title: "Send money",
};

export default async function SendPage() {
  const token = await requireSession();
  const meRes = await apiGet<Customer>("/me", { token });
  const customer = meRes.data;

  const [recipientsRes, walletRes] = await Promise.all([
    getRecipients(customer.id, token),
    getWallet(customer.id, token),
  ]);

  return (
    <div className="space-y-4">
      <PageHeader title="Send money" />
      <SendMoneyForm
        customerId={customer.id}
        recipients={recipientsRes.data}
        balance={walletRes.data.balance}
        idempotencyKey={createIdempotencyKey()}
      />
    </div>
  );
}
