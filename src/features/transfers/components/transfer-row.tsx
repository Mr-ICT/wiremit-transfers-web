import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

import { MoneyText } from "@/shared/components/money-text";
import { StatusBadge } from "@/shared/components/status-badge";
import type { Transfer } from "@/shared/types/api";

type TransferRowProps = {
  transfer: Transfer;
};

export function TransferRow({ transfer }: TransferRowProps) {
  const isSent = transfer.direction === "SENT";
  const counterparty = isSent ? transfer.recipientName : transfer.senderName;
  const date = new Date(transfer.createdAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <Link
      href={`/transfers/${transfer.id}`}
      prefetch={false}
      className="flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-muted/50 transition-colors"
    >
      <span className="flex size-8 items-center justify-center rounded-full bg-muted">
        {isSent ? (
          <ArrowUpRight className="size-4 text-muted-foreground" />
        ) : (
          <ArrowDownLeft className="size-4 text-[--success]" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{counterparty}</p>
        <p className="text-xs text-muted-foreground font-mono tabular-nums">{date}</p>
      </div>
      <MoneyText amount={transfer.amount} className="text-sm" />
      <StatusBadge status={transfer.status} />
    </Link>
  );
}
