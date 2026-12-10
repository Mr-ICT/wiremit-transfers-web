import type { Metadata } from "next";

export const instant = false;

import { getWalletEntries, EntryList } from "@/features/reporting";
import { getWallet } from "@/features/wallets";
import { MoneyText } from "@/shared/components/money-text";
import { PageHeader } from "@/shared/components/page-header";
import { apiGet } from "@/shared/api/http-client";
import { requireSession } from "@/shared/session";
import type { Customer } from "@/shared/types/api";

export const metadata: Metadata = {
  title: "Statement",
};

export default async function StatementPage() {
  const token = await requireSession();
  const meRes = await apiGet<Customer>("/me", { token });
  const customer = meRes.data;

  const [walletRes, entriesRes] = await Promise.all([
    getWallet(customer.id, token),
    getWalletEntries(customer.id, token),
  ]);

  return (
    <div className="space-y-4">
      <PageHeader title="Statement" />
      <p className="text-sm text-muted-foreground">
        Current balance{" "}
        <MoneyText amount={walletRes.data.balance} className="font-semibold text-foreground" />
      </p>
      <EntryList
        customerId={customer.id}
        initial={entriesRes.data}
        pagination={entriesRes.pagination}
      />
    </div>
  );
}
