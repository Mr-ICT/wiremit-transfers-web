"use client";

import { TriangleAlert } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";

type ErrorStateProps = {
  message: string;
  requestId?: string | null;
  retry?: () => void;
  className?: string;
};

export function ErrorState({ message, requestId, retry, className }: ErrorStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 py-12 text-center", className)}>
      <TriangleAlert className="size-5 text-destructive" />
      <p className="text-sm text-foreground">{message}</p>
      {retry && (
        <Button variant="outline" size="sm" onClick={retry}>
          Try again
        </Button>
      )}
      {requestId && (
        <p className="text-xs text-muted-foreground">Request ID: {requestId}</p>
      )}
    </div>
  );
}
