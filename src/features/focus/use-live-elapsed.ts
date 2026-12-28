"use client";

import { useEffect, useState } from "react";
import {
  computeSessionElapsedSeconds,
  resolveSessionStatus,
} from "@/features/focus/logic";
import type { FocusSessionRecord } from "@/lib/database/schema";

/**
 * Returns live elapsed seconds for an active (`running` / `paused`) focus session
 * based strictly on persisted timestamps (`startedAt`, `lastResumedAt`, `accumulatedSeconds`),
 * updating on a 1s tick and immediately on tab visibility resume.
 */
export function useLiveElapsedSeconds(
  activeSession: FocusSessionRecord | null,
): number {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const status = activeSession ? resolveSessionStatus(activeSession) : null;

  useEffect(() => {
    if (!activeSession || status !== "running") {
      return;
    }

    const syncNow = () => setNowMs(Date.now());
    const interval = window.setInterval(syncNow, 1000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        syncNow();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [activeSession, status]);

  if (!activeSession) return 0;
  return computeSessionElapsedSeconds(activeSession, nowMs);
}
