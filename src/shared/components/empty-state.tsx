import { Inbox } from "lucide-react";

import { cn } from "@/shared/lib/cn";

type EmptyStateProps = {
  message: string;
  children?: React.ReactNode;
  className?: string;
};

export function EmptyState({ message, children, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 py-12 text-center", className)}>
      <Inbox className="size-5 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{message}</p>
      {children}
    </div>
  );
}
