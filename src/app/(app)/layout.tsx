import { apiGet } from "@/shared/api/http-client";
import { siteConfig } from "@/shared/config/site";
import { requireSession } from "@/shared/session";
import type { Customer, Wallet } from "@/shared/types/api";

import { AppShell } from "./app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const token = await requireSession();

  const [meRes, walletRes] = await Promise.all([
    apiGet<Customer>("/me", { token }),
    null as null,
  ]);

  const customer = meRes.data;

  let balance = customer.balance;
  try {
    const wRes = await apiGet<Wallet>(`/customers/${customer.id}/wallet`, { token });
    balance = wRes.data.balance;
  } catch {
    // fall back to customer.balance
  }

  return (
    <AppShell customer={customer} balance={balance}>
      {children}
      <footer className="mt-auto border-t border-border px-4 py-3 md:px-6">
        <p className="text-xs text-muted-foreground">
          {siteConfig.name} — {siteConfig.description}
        </p>
      </footer>
    </AppShell>
  );
}
