import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { OfflineStatusBanner } from "./offline-status-banner";

interface AppShellProps {
  children: ReactNode;
  className?: string;
}

/**
 * Responsive pastel planner canvas wrapper with subtle ambient color washes
 * and offline status awareness.
 */
export function AppShell({ children, className }: AppShellProps) {
  return (
    <div className="relative flex min-h-dvh flex-1 flex-col overflow-x-hidden bg-pastel-cream">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-0 overflow-hidden"
      >
        <div className="absolute -top-28 -left-24 h-80 w-80 rounded-full bg-pastel-pink/70 blur-3xl sm:h-96 sm:w-96" />
        <div className="absolute top-1/4 -right-24 h-80 w-80 rounded-full bg-pastel-lavender/75 blur-3xl sm:h-[26rem] sm:w-[26rem]" />
        <div className="absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-pastel-blue/65 blur-3xl sm:h-96 sm:w-96" />
        <div className="absolute right-1/4 bottom-12 h-64 w-64 rounded-full bg-pastel-mint/65 blur-3xl" />
      </div>

      <main
        className={cn(
          "relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-10 lg:px-8",
          className,
        )}
      >
        <div className="mb-4">
          <OfflineStatusBanner />
        </div>
        {children}
      </main>
    </div>
  );
}
