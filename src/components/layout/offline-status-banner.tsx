"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Wifi, WifiOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";

function subscribeOnlineStatus(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}

function getOnlineServerSnapshot(): boolean {
  return true;
}

/**
 * Registers the offline shell service worker and displays a live network status indicator.
 */
export function OfflineStatusBanner() {
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getOnlineServerSnapshot,
  );

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      window.isSecureContext
    ) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {
        // Registration can fail silently in unsupported contexts
      });
    }
  }, []);

  return (
    <div className="flex items-center justify-end">
      <Badge
        variant="secondary"
        className={
          isOnline
            ? "rounded-full border border-border/60 bg-white/80 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs"
            : "rounded-full border border-amber-300/60 bg-pastel-peach px-3 py-1 text-xs font-medium text-[#543824] shadow-xs"
        }
      >
        {isOnline ? (
          <>
            <Wifi className="mr-1.5 size-3 text-[#244A3A]" />
            Local IndexedDB · Offline-ready
          </>
        ) : (
          <>
            <WifiOff className="mr-1.5 size-3" />
            Offline mode · Saving locally
          </>
        )}
      </Badge>
    </div>
  );
}
