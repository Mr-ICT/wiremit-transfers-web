"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, CircleCheck, CircleX, Clock, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { MoneyText } from "@/shared/components/money-text";
import { StatusBadge } from "@/shared/components/status-badge";
import type { Transfer, TransferEvent } from "@/shared/types/api";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";

import { cancelTransferAction } from "../api/actions";
import { usePollWhilePending } from "../hooks/use-poll-while-pending";

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function timelineIcon(status: string) {
  switch (status) {
    case "PENDING":
      return <Clock className="size-4 text-[--warning]" />;
    case "PAID":
      return <CircleCheck className="size-4 text-[--success]" />;
    case "FAILED":
      return <CircleX className="size-4 text-[--danger]" />;
    case "CANCELLED":
      return <CircleX className="size-4 text-muted-foreground" />;
    default:
      return <Clock className="size-4" />;
  }
}

type TransferDetailProps = {
  initial: Transfer;
  events: TransferEvent[];
  isSender: boolean;
};

export function TransferDetail({ initial, events, isSender }: TransferDetailProps) {
  const transfer = usePollWhilePending(initial);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const cancellingRef = useRef(false);

  const counterparty = transfer.direction === "SENT"
    ? transfer.recipientName
    : transfer.senderName;

  function handleCancel() {
    if (cancellingRef.current) return;
    cancellingRef.current = true;
    startTransition(async () => {
      const result = await cancelTransferAction(transfer.id);
      if (result.ok) {
        toast.success(`Transfer cancelled. USD ${result.data.total} refunded.`);
        setCancelError(null);
      } else {
        cancellingRef.current = false;
        setCancelError(result.message);
      }
    });
  }

  function copyRef() {
    navigator.clipboard.writeText(transfer.id);
    toast.success("Reference ID copied.");
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link href="/transfers" prefetch={false} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Transfers
      </Link>

      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center gap-3">
          <MoneyText amount={transfer.amount} className="text-2xl font-semibold" />
          <StatusBadge status={transfer.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          {transfer.direction === "SENT" ? "to" : "from"} {counterparty} · {formatDateTime(transfer.createdAt)}
        </p>
      </div>

      {/* Settling banner */}
      {transfer.status === "PENDING" && (
        <Alert>
          <Loader2 className="size-4 animate-spin" />
          <AlertDescription>
            Settling — this usually takes about a minute.
          </AlertDescription>
        </Alert>
      )}

      {cancelError && (
        <Alert variant="destructive">
          <AlertDescription>{cancelError}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {/* Details card */}
        <div className="rounded-lg border border-border bg-card p-4 space-y-3 text-sm">
          <h3 className="font-medium">Details</h3>
          <dl className="space-y-2">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Recipient</dt>
              <dd>{transfer.recipientName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Amount</dt>
              <dd><MoneyText amount={transfer.amount} /></dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Fee</dt>
              <dd><MoneyText amount={transfer.fee} /></dd>
            </div>
            <div className="flex justify-between font-semibold border-t border-border pt-2">
              <dt>Total debited</dt>
              <dd><MoneyText amount={transfer.total} /></dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Created</dt>
              <dd className="font-mono tabular-nums text-xs">{formatDateTime(transfer.createdAt)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Reference ID</dt>
              <dd className="flex items-center gap-1">
                <span className="font-mono text-xs truncate max-w-32">{transfer.id}</span>
                <button onClick={copyRef} className="text-muted-foreground hover:text-foreground">
                  <Copy className="size-3.5" />
                </button>
              </dd>
            </div>
          </dl>
        </div>

        {/* Timeline card */}
        <div className="rounded-lg border border-border bg-card p-4 space-y-3 text-sm">
          <h3 className="font-medium">Timeline</h3>
          <div className="space-y-3">
            {events.map((event) => (
              <div key={event.id} className="flex items-start gap-2">
                {timelineIcon(event.toStatus)}
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{event.reason}</p>
                  <p className="text-xs text-muted-foreground font-mono tabular-nums">
                    {formatDateTime(event.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Cancel action */}
      {isSender && transfer.status === "PENDING" && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="text-destructive border-destructive hover:bg-destructive/10">
              Cancel transfer
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel this transfer?</AlertDialogTitle>
              <AlertDialogDescription>
                USD {transfer.total} goes back to your wallet.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep transfer</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleCancel}
                disabled={isPending}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isPending ? "Cancelling…" : "Cancel transfer"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
