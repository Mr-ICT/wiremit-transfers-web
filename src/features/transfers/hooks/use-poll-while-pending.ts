"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import type { Transfer } from "@/shared/types/api";

import { loadTransferAction } from "../api/detail-action";

const POLL_INTERVAL = 5_000;

export function usePollWhilePending(initial: Transfer) {
  const [transfer, setTransfer] = useState(initial);
  const intervalRef = useRef<ReturnType<typeof setInterval>>(undefined);

  const poll = useCallback(async () => {
    const result = await loadTransferAction(initial.id);
    if (result.ok) {
      setTransfer(result.data);
      if (result.data.status !== "PENDING") {
        if (result.data.status === "PAID") toast.success("Transfer paid.");
        else if (result.data.status === "FAILED") toast.error("Transfer failed.");
      }
    }
  }, [initial.id]);

  useEffect(() => {
    if (transfer.status !== "PENDING") {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(poll, POLL_INTERVAL);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [transfer.status, poll]);

  return transfer;
}
