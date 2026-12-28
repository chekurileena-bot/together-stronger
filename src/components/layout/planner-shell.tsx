"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AppSidebar } from "./app-sidebar";
import { MobileNavigation } from "./mobile-navigation";
import { TopNavbar } from "./top-navbar";

interface PlannerShellProps {
  children: ReactNode;
  selectedDate?: string;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  className?: string;
}

/**
 * Full responsive Stage 2 application shell with persistent desktop sidebar,
 * sticky top navbar, mobile bottom navigation, and ambient pastel canvas.
 */
export function PlannerShell({
  children,
  selectedDate,
  searchQuery,
  onSearchChange,
  className,
}: PlannerShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="relative flex min-h-dvh w-full overflow-x-hidden bg-pastel-cream dark:bg-background">
      {/* Ambient soft pastel background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden dark:opacity-20"
      >
        <div className="absolute -top-28 -left-24 h-80 w-80 rounded-full bg-pastel-pink/65 blur-3xl sm:h-96 sm:w-96" />
        <div className="absolute top-1/4 -right-24 h-80 w-80 rounded-full bg-pastel-lavender/70 blur-3xl sm:h-[26rem] sm:w-[26rem]" />
        <div className="absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-pastel-blue/60 blur-3xl sm:h-96 sm:w-96" />
        <div className="absolute right-1/4 bottom-12 h-64 w-64 rounded-full bg-pastel-mint/60 blur-3xl" />
      </div>

      <AppSidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopNavbar
          onOpenMobileMenu={() => setMobileOpen(true)}
          selectedDate={selectedDate}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
        />

        <main
          className={cn(
            "mx-auto flex w-full max-w-7xl flex-1 flex-col px-3.5 py-5 pb-24 sm:px-6 sm:py-7 lg:px-8 lg:pb-10",
            className,
          )}
        >
          {children}
        </main>
      </div>

      <MobileNavigation onOpenMoreMenu={() => setMobileOpen(true)} />
    </div>
  );
}
