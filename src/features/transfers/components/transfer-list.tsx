"use client";

import { useCallback, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { EmptyState } from "@/shared/components/empty-state";
import { ErrorState } from "@/shared/components/error-state";
import type { Pagination, Transfer } from "@/shared/types/api";
import { Button } from "@/shared/ui/button";

import { loadTransfersAction } from "../api/actions";
import { TransferRow } from "./transfer-row";

type TransferListProps = {
  customerId: string;
  initial: Transfer[];
  pagination: Pagination;
};

const TABS = [
  { value: "sent", label: "Sent" },
  { value: "received", label: "Received" },
] as const;

const STATUSES = [
  { value: "", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "PAID", label: "Paid" },
  { value: "FAILED", label: "Failed" },
  { value: "CANCELLED", label: "Cancelled" },
] as const;

export function TransferList({ customerId, initial, pagination: initPag }: TransferListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const direction = searchParams.get("direction") ?? "sent";
  const status = searchParams.get("status") ?? "";

  const [transfers, setTransfers] = useState(initial);
  const [pagination, setPagination] = useState(initPag);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const setFilter = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      router.push(`/transfers?${params.toString()}`);
    },
    [router, searchParams],
  );

  const loadMore = useCallback(() => {
    if (!pagination.hasMore || !pagination.nextCursor) return;
    startTransition(async () => {
      const result = await loadTransfersAction(customerId, {
        direction,
        status: status || undefined,
        cursor: pagination.nextCursor!,
      });
      if (result.ok) {
        setTransfers((prev) => [...prev, ...result.data.transfers]);
        setPagination(result.data.pagination);
        setError(null);
      } else {
        setError(result.message);
      }
    });
  }, [customerId, direction, status, pagination]);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-md bg-muted p-0.5">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setFilter("direction", tab.value === "sent" ? "" : tab.value)}
              className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-colors ${
                direction === tab.value
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <select
          value={status}
          onChange={(e) => setFilter("status", e.target.value)}
          className="h-8 rounded-md border border-border bg-background px-2 text-xs"
        >
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {/* Results */}
      {error && <ErrorState message={error} retry={loadMore} />}

      {transfers.length === 0 && !error ? (
        <EmptyState message="No transfers match your filter." />
      ) : (
        <div className="rounded-lg border border-border bg-card">
          <div className="divide-y divide-border p-2">
            {transfers.map((t) => (
              <TransferRow key={t.id} transfer={t} />
            ))}
          </div>
        </div>
      )}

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
