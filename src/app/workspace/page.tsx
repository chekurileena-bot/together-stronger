import Link from "next/link";
import { ArrowLeft, HeartHandshake, Settings, Sparkles } from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { Badge } from "@/components/ui/badge";
import { LocalProfileSwitcher } from "@/features/workspace/components/local-profile-switcher";
import { LocalStorageNotice } from "@/features/workspace/components/local-storage-notice";

export default function WorkspacePage() {
  return (
    <PlannerShell className="gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054] shadow-[var(--shadow-soft)]">
            <HeartHandshake className="size-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
                Local Shared Workspace
              </h1>
              <Badge className="rounded-full bg-pastel-mint text-[#244A3A]">
                Local Storage Mode
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Two-profile offline storage on this device and browser.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-2xl border border-border bg-white/85 px-4 text-sm font-medium text-foreground hover:bg-pastel-cream dark:bg-card"
          >
            <ArrowLeft className="mr-1.5 size-4" />
            Dashboard
          </Link>
          <Link
            href="/settings"
            className="inline-flex h-10 items-center justify-center rounded-2xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-[var(--shadow-soft)] hover:bg-primary/90"
          >
            <Settings className="mr-1.5 size-4" />
            Storage &amp; Backups
          </Link>
        </div>
      </header>

      <LocalStorageNotice />

      <LocalProfileSwitcher />

      <div className="flex items-start gap-3 rounded-3xl border border-border/60 bg-pastel-cream/85 p-4 text-sm text-muted-foreground shadow-[var(--shadow-soft)] dark:bg-card/80">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          IndexedDB database foundation (31 Dexie stores, transactional
          repositories, two-profile visibility, Blob photo storage, and offline
          support) is active.
        </p>
      </div>
    </PlannerShell>
  );
}
