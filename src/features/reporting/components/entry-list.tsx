"use client";

import { useCallback, useState, useTransition } from "react";

import { EmptyState } from "@/shared/components/empty-state";
import { ErrorState } from "@/shared/components/error-state";
import { MoneyText } from "@/shared/components/money-text";
import type { Pagination, WalletEntry } from "@/shared/types/api";
import { Button } from "@/shared/ui/button";

import { loadWalletEntriesAction } from "../api/actions";

function entryDescription(entry: WalletEntry): string {
  switch (entry.entryType) {
    case "WELCOME_CREDIT":
      return "Welcome credit";
    case "TRANSFER_HOLD":
      return "Transfer hold";
    case "TRANSFER_REFUND":
      return "Refund — cancelled transfer";
    case "TRANSFER_CREDIT":
      return "Received transfer";
    case "FEE_INCOME":
      return "Fee";
    default:
      return entry.entryType;
  }
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type EntryListProps = {
  customerId: string;
  initial: WalletEntry[];
  pagination: Pagination;
};

export function EntryList({ customerId, initial, pagination: initPag }: EntryListProps) {
  const [entries, setEntries] = useState(initial);
  const [pagination, setPagination] = useState(initPag);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadMore = useCallback(() => {
    if (!pagination.hasMore || !pagination.nextCursor) return;
    startTransition(async () => {
      const result = await loadWalletEntriesAction(customerId, {
        cursor: pagination.nextCursor!,
      });
      if (result.ok) {
        setEntries((prev) => [...prev, ...result.data.entries]);
        setPagination(result.data.pagination);
        setError(null);
      } else {
        setError(result.message);
      }
    });
  }, [customerId, pagination]);

  if (entries.length === 0 && !error) {
    return <EmptyState message="No wallet activity yet." />;
  }

  return (
    <div className="space-y-4">
      {error && <ErrorState message={error} retry={loadMore} />}
      <div className="rounded-lg border border-border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-4 py-2 font-medium">Description</th>
              <th className="px-4 py-2 font-medium text-right">Amount</th>
              <th className="px-4 py-2 font-medium text-right">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {entries.map((entry) => {
              const isPositive = !entry.amount.startsWith("-");
              return (
                <tr key={entry.id} className="hover:bg-muted/50 transition-colors">
                  <td className="px-4 py-2.5 font-mono tabular-nums text-xs text-muted-foreground whitespace-nowrap">
                    {formatDate(entry.createdAt)}
                  </td>
                  <td className="px-4 py-2.5">{entryDescription(entry)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <MoneyText
                      amount={entry.amount}
                      showSign
                      className={isPositive ? "text-[--success]" : ""}
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <MoneyText amount={entry.balanceAfter} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pagination.hasMore && (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={loadMore} disabled={isPending}>
            {isPending ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </div>
  );
}
