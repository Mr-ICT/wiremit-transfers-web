"use client";

import { ErrorState } from "@/shared/components/error-state";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorState
      message={error.message || "Something went wrong."}
      requestId={error.digest}
      retry={reset}
    />
  );
}
