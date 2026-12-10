"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ChevronsUpDown } from "lucide-react";
import { toast } from "sonner";

import { MoneyText } from "@/shared/components/money-text";
import { cn } from "@/shared/lib/cn";
import type { Recipient, Quote } from "@/shared/types/api";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Skeleton } from "@/shared/ui/skeleton";

import { createTransferAction } from "../api/actions";
import { getQuoteAction } from "../api/quote-action";
import { sendMoneySchema, type SendMoneyValues } from "../schemas";

type SendMoneyFormProps = {
  customerId: string;
  recipients: Recipient[];
  balance: string;
  idempotencyKey: string;
};

function initials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function maskEmail(email: string): string {
  return email;
}

export function SendMoneyForm({
  customerId,
  recipients,
  balance,
  idempotencyKey,
}: SendMoneyFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const submittingRef = useRef(false);

  const [step, setStep] = useState<"form" | "confirm">("form");
  const [recipientOpen, setRecipientOpen] = useState(false);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const form = useForm<SendMoneyValues>({
    resolver: zodResolver(sendMoneySchema),
    defaultValues: { recipientId: "", amount: "" },
  });

  const watchedRecipientId = useWatch({ control: form.control, name: "recipientId" });
  const amount = useWatch({ control: form.control, name: "amount" });
  const selectedRecipient = recipients.find((r) => r.id === watchedRecipientId);

  /* eslint-disable react-hooks/set-state-in-effect -- debounced async fetch */
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!amount || !/^\d+(\.\d{1,2})?$/.test(amount)) {
      setQuote(null);
      setQuoteLoading(false);
      return;
    }
    const n = parseFloat(amount);
    if (n < 10 || n > 1000) {
      setQuote(null);
      setQuoteLoading(false);
      return;
    }

    let cancelled = false;
    setQuoteLoading(true);
    debounceRef.current = setTimeout(async () => {
      const result = await getQuoteAction(amount);
      if (cancelled) return;
      if (result.ok) {
        setQuote(result.data);
      } else {
        setQuote(null);
      }
      setQuoteLoading(false);
    }, 300);

    return () => {
      cancelled = true;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [amount]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const filteredRecipients = recipientSearch
    ? recipients.filter((r) =>
        r.fullName.toLowerCase().includes(recipientSearch.toLowerCase()),
      )
    : recipients;

  function onReview() {
    form.handleSubmit(() => {
      if (!quote) return;
      setStep("confirm");
      setServerError(null);
    })();
  }

  const onSend = useCallback(() => {
    if (!quote || !selectedRecipient) return;
    if (submittingRef.current) return;
    submittingRef.current = true;
    startTransition(async () => {
      const result = await createTransferAction(
        customerId,
        form.getValues("recipientId"),
        form.getValues("amount"),
        idempotencyKey,
      );
      if (result.ok) {
        toast.success(result.message);
        router.push(`/transfers/${result.data.id}`);
      } else {
        submittingRef.current = false;
        setServerError(result.message);
        if (result.code !== "INSUFFICIENT_FUNDS") {
          setStep("form");
        }
      }
    });
  }, [quote, selectedRecipient, customerId, form, idempotencyKey, router, startTransition]);

  if (step === "confirm" && quote && selectedRecipient) {
    return (
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Review transfer</h2>
          {serverError && (
            <Alert variant="destructive">
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}
          <p className="text-sm text-muted-foreground">
            Send <MoneyText amount={quote.amount} className="text-foreground font-semibold" /> to{" "}
            {selectedRecipient.fullName}
          </p>
          <div className="rounded-lg border border-border bg-card p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Amount</span>
              <MoneyText amount={quote.amount} />
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Fee (3%, min 2.00)</span>
              <MoneyText amount={quote.fee} />
            </div>
            <div className="flex justify-between border-t border-border pt-2 font-semibold">
              <span>Total debited</span>
              <MoneyText amount={quote.total} />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Balance after</span>
              <MoneyText amount={balanceAfter(balance, quote.total)} />
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep("form")} disabled={isPending}>
              Back
            </Button>
            <Button onClick={onSend} disabled={isPending}>
              {isPending ? "Sending…" : `Send ${quote.currency} ${quote.total}`}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Form */}
      <div className="space-y-4">
        {serverError && (
          <Alert variant="destructive">
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        {/* Recipient picker */}
        <div className="space-y-1.5">
          <Label>Recipient</Label>
          <div className="relative">
            <button
              type="button"
              onClick={() => setRecipientOpen(!recipientOpen)}
              className={cn(
                "flex w-full items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-sm",
                !selectedRecipient && "text-muted-foreground",
              )}
            >
              {selectedRecipient ? (
                <span className="flex items-center gap-2">
                  <Avatar className="size-6">
                    <AvatarFallback className="text-[10px]">
                      {initials(selectedRecipient.fullName)}
                    </AvatarFallback>
                  </Avatar>
                  {selectedRecipient.fullName}
                </span>
              ) : (
                "Choose a recipient"
              )}
              <ChevronsUpDown className="size-4 text-muted-foreground" />
            </button>
            {recipientOpen && (
              <div className="absolute z-50 mt-1 w-full rounded-md border border-border bg-popover shadow-md">
                <input
                  type="text"
                  placeholder="Search…"
                  value={recipientSearch}
                  onChange={(e) => setRecipientSearch(e.target.value)}
                  className="w-full border-b border-border bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground"
                  autoFocus
                />
                <div className="max-h-48 overflow-y-auto p-1">
                  {filteredRecipients.length === 0 && (
                    <p className="px-3 py-2 text-xs text-muted-foreground">No recipients found.</p>
                  )}
                  {filteredRecipients.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        form.setValue("recipientId", r.id, { shouldValidate: true });
                        setRecipientOpen(false);
                        setRecipientSearch("");
                      }}
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-muted"
                    >
                      <Avatar className="size-6">
                        <AvatarFallback className="text-[10px]">
                          {initials(r.fullName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 text-left">
                        <p>{r.fullName}</p>
                        <p className="text-xs text-muted-foreground">{maskEmail(r.maskedEmail)}</p>
                      </div>
                      {form.getValues("recipientId") === r.id && (
                        <Check className="size-4 text-primary" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {form.formState.errors.recipientId && (
            <p className="text-xs text-destructive">{form.formState.errors.recipientId.message}</p>
          )}
        </div>

        {/* Amount */}
        <div className="space-y-1.5">
          <Label htmlFor="amount">Amount</Label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              USD
            </span>
            <Input
              id="amount"
              inputMode="decimal"
              placeholder="0.00"
              className="pl-12 font-mono tabular-nums"
              {...form.register("amount")}
            />
          </div>
          <p className="text-xs text-muted-foreground">10.00 – 1,000.00</p>
          {form.formState.errors.amount && (
            <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>
          )}
        </div>

        <Button onClick={onReview} disabled={!quote || quoteLoading}>
          Review
        </Button>
      </div>

      {/* Quote summary */}
      <div className="rounded-lg border border-border bg-card p-4 space-y-2 text-sm h-fit sticky top-4">
        <h3 className="font-medium">Summary</h3>
        {quoteLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-28" />
          </div>
        ) : quote ? (
          <>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Amount</span>
              <MoneyText amount={quote.amount} />
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Fee (3%, min 2.00)</span>
              <MoneyText amount={quote.fee} />
            </div>
            <div className="flex justify-between border-t border-border pt-2 font-semibold">
              <span>Total debited</span>
              <MoneyText amount={quote.total} />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Balance after</span>
              <MoneyText amount={balanceAfter(balance, quote.total)} />
            </div>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            Enter an amount to see the fee breakdown.
          </p>
        )}
      </div>
    </div>
  );
}

function toCents(decimal: string): number {
  const [whole = "0", frac = "0"] = decimal.split(".");
  return parseInt(whole, 10) * 100 + parseInt(frac.padEnd(2, "0").slice(0, 2), 10);
}

function balanceAfter(balance: string, total: string): string {
  const cents = toCents(balance) - toCents(total);
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}
