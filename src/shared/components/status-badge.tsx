import { cn } from "@/shared/lib/cn";
import { Badge } from "@/shared/ui/badge";

const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-[--warning]",
  PAID: "bg-[--success]",
  FAILED: "bg-[--danger]",
  CANCELLED: "bg-muted-foreground",
};

type StatusBadgeProps = {
  status: string;
  className?: string;
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const dotColor = STATUS_COLORS[status] ?? "bg-muted-foreground";
  const label = status.charAt(0) + status.slice(1).toLowerCase();

  return (
    <Badge variant="outline" className={cn("gap-1.5", className)}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", dotColor)} />
      {label}
    </Badge>
  );
}
