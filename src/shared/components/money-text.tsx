import { cn } from "@/shared/lib/cn";

type MoneyTextProps = {
  amount: string;
  currency?: string;
  className?: string;
  showSign?: boolean;
};

export function MoneyText({ amount, currency = "USD", className, showSign }: MoneyTextProps) {
  const isNegative = amount.startsWith("-");
  const display = isNegative ? amount.slice(1) : amount;
  const sign = showSign ? (isNegative ? "-" : "+") : isNegative ? "-" : "";

  return (
    <span className={cn("font-mono tabular-nums", className)}>
      <span className="text-muted-foreground">{currency}</span>{" "}
      {sign}{formatWithCommas(display)}
    </span>
  );
}

function formatWithCommas(amount: string): string {
  const [whole, frac] = amount.split(".");
  const formatted = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return frac ? `${formatted}.${frac}` : formatted;
}
