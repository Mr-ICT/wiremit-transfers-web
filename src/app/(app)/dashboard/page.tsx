import type { Metadata } from "next";
import Link from "next/link";
import { Send } from "lucide-react";

export const instant = false;

import { getMonthlySummary } from "@/features/reporting";
import { getTransfers, TransferRow } from "@/features/transfers";
import { getWallet } from "@/features/wallets";
import { EmptyState } from "@/shared/components/empty-state";
import { MoneyText } from "@/shared/components/money-text";
import { apiGet } from "@/shared/api/http-client";
import { requireSession } from "@/shared/session";
import type { Customer } from "@/shared/types/api";
import { Button } from "@/shared/ui/button";

export const metadata: Metadata = {
  title: "Dashboard",
};

function greeting(name: string): string {
  const hour = new Date().getHours();
  const firstName = name.split(" ")[0];
  if (hour < 12) return `Good morning, ${firstName}`;
  if (hour < 17) return `Good afternoon, ${firstName}`;
  return `Good evening, ${firstName}`;
}

function relativeTime(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `Updated ${seconds} s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `Updated ${minutes} min ago`;
  return `Updated ${Math.floor(minutes / 60)} h ago`;
}

export default async function DashboardPage() {
  const token = await requireSession();
  const meRes = await apiGet<Customer>("/me", { token });
  const customer = meRes.data;

  const [walletRes, summaryRes, transfersRes] = await Promise.all([
    getWallet(customer.id, token),
    getMonthlySummary(customer.id, token),
    getTransfers(customer.id, token, { limit: 5 }),
  ]);

  const wallet = walletRes.data;
  const summary = summaryRes.data;
  const transfers = transfersRes.data;

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">{greeting(customer.fullName)}</h1>
        <Button asChild size="sm">
          <Link href="/send" prefetch={false}>
            <Send className="size-4" />
            Send money
          </Link>
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Balance</p>
          <MoneyText amount={wallet.balance} className="text-2xl font-semibold mt-1" />
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Sent this month</p>
          <MoneyText amount={summary.totalAmount} className="text-2xl font-semibold mt-1" />
          <p className="text-xs text-muted-foreground mt-1">
            {summary.transferCount} transfer{summary.transferCount !== 1 ? "s" : ""} · {relativeTime(summary.asOf)}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Fees this month</p>
          <MoneyText amount={summary.totalFees} className="text-2xl font-semibold mt-1" />
          <p className="text-xs text-muted-foreground mt-1">
            {relativeTime(summary.asOf)}
          </p>
        </div>
      </div>

      {/* Recent transfers */}
      <div className="rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-sm font-medium">Recent transfers</h2>
          {transfers.length > 0 && (
            <Link href="/transfers" prefetch={false} className="text-xs text-primary hover:underline">
              View all
            </Link>
          )}
        </div>
        <div className="p-2">
          {transfers.length === 0 ? (
            <EmptyState message="No transfers yet">
              <Button asChild size="sm" variant="outline">
                <Link href="/send" prefetch={false}>Send your first transfer</Link>
              </Button>
            </EmptyState>
          ) : (
            <div className="divide-y divide-border">
              {transfers.map((t) => (
                <TransferRow key={t.id} transfer={t} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
