"use client";

import Link from "next/link";
import { ArrowLeft, Database, Sparkles } from "lucide-react";
import { NavIcon } from "@/components/layout/nav-icon";
import { PlannerShell } from "@/components/layout/planner-shell";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { findNavItemByPath } from "@/config/navigation";
import { useLiveQuery } from "@/hooks/use-live-query";
import { getDatabase } from "@/lib/database/db";

const ACCENT_BG = {
  pink: "bg-pastel-pink text-[#4D2D3D]",
  lavender: "bg-pastel-lavender text-[#3B3054]",
  blue: "bg-pastel-blue text-[#263F59]",
  mint: "bg-pastel-mint text-[#244A3A]",
  cream: "bg-pastel-cream text-[#393746]",
  peach: "bg-pastel-peach text-[#543824]",
} as const;

interface ModulePlaceholderViewProps {
  pathname: string;
}

export function ModulePlaceholderView({
  pathname,
}: ModulePlaceholderViewProps) {
  const navItem = findNavItemByPath(pathname);
  const storeName = navItem?.storeName;

  const { data: recordCount, isLoading } = useLiveQuery<number>(
    async () => {
      if (!storeName) return 0;
      const db = getDatabase();
      return db.table(storeName).count();
    },
    [storeName],
    0,
  );

  const accent = navItem ? ACCENT_BG[navItem.accent] : ACCENT_BG.lavender;

  return (
    <PlannerShell className="gap-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex h-9 items-center justify-center rounded-2xl border border-border bg-white/85 px-3.5 text-sm font-medium text-foreground hover:bg-pastel-cream dark:bg-card"
        >
          <ArrowLeft className="mr-1.5 size-4" />
          Back to Dashboard
        </Link>
        <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
          Stage 3 Module
        </Badge>
      </div>

      <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm dark:bg-card/90">
        <CardHeader className="space-y-3">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex size-12 items-center justify-center rounded-2xl shadow-xs ${accent}`}
            >
              {navItem ? (
                <NavIcon name={navItem.icon} className="size-5" />
              ) : (
                <Sparkles className="size-5" />
              )}
            </span>
            <div>
              <CardTitle className="text-2xl">
                {navItem?.title ?? "Planner Module"}
              </CardTitle>
              <CardDescription>
                {navItem?.description ??
                  "Dedicated module view scheduled for Stage 3."}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {storeName ? (
            <div className="flex items-center justify-between rounded-2xl border border-border/60 bg-pastel-cream/70 p-4 text-sm dark:bg-muted/20">
              <div className="flex items-center gap-2.5">
                <Database className="size-4 text-primary" />
                <span>
                  IndexedDB store: <code className="font-mono">{storeName}</code>
                </span>
              </div>
              <Badge variant="secondary" className="rounded-full font-mono">
                {isLoading ? "..." : `${recordCount} record(s)`}
              </Badge>
            </div>
          ) : null}

          <div className="rounded-2xl bg-pastel-peach/45 p-4 text-sm leading-relaxed text-[#543824] dark:bg-muted/30 dark:text-muted-foreground">
            The IndexedDB schema and repository for this module are already live
            and connected. Dedicated Stage 3 views and workflows will be built
            after Stage 2 is approved.
          </div>
        </CardContent>
      </Card>
    </PlannerShell>
  );
}
