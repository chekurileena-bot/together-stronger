"use client";

import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getLocalDateIso, shiftIsoDate } from "../metrics";

interface WelcomeSectionProps {
  activeProfileName: string;
  selectedDate: string;
  onChangeDate: (nextDate: string) => void;
  onOpenAddTask: () => void;
}

function getGreeting(selectedDate: string): string {
  if (!selectedDate) return "Welcome";
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatLongDate(dateIso: string): string {
  if (!dateIso) return "Loading today's date...";
  const [y, m, d] = dateIso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function WelcomeSection({
  activeProfileName,
  selectedDate,
  onChangeDate,
  onOpenAddTask,
}: WelcomeSectionProps) {
  const todayIso = selectedDate ? getLocalDateIso() : "";
  const isToday = !selectedDate || selectedDate === todayIso;

  return (
    <section
      aria-label="Welcome overview"
      className="animate-fade-up rounded-3xl border border-border/70 bg-gradient-to-br from-pastel-pink/65 via-pastel-cream/90 to-pastel-lavender/65 p-5 shadow-[var(--shadow-card)] sm:p-7 dark:from-card dark:via-card dark:to-secondary/40"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2.5">
          <Badge className="rounded-full border border-border/60 bg-white/85 px-3 py-1 text-xs font-medium text-foreground shadow-xs dark:bg-card">
            <Sparkles className="mr-1.5 size-3.5 text-primary" />
            {getGreeting(selectedDate)}, {activeProfileName}
          </Badge>

          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
            Let&apos;s become stronger together!
          </h1>

          <p className="text-sm text-muted-foreground sm:text-base">
            {formatLongDate(selectedDate)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date navigation */}
          <div
            role="group"
            aria-label="Date navigation"
            className="inline-flex items-center rounded-2xl border border-border/80 bg-white/85 p-1 shadow-xs dark:bg-card"
          >
            <button
              type="button"
              onClick={() => onChangeDate(shiftIsoDate(selectedDate, -1))}
              aria-label="Previous day"
              className="inline-flex size-8 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-pastel-cream"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => onChangeDate(todayIso)}
              disabled={isToday}
              className="px-2.5 text-xs font-semibold text-foreground disabled:opacity-60"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => onChangeDate(shiftIsoDate(selectedDate, 1))}
              aria-label="Next day"
              className="inline-flex size-8 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-pastel-cream"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          <Button
            type="button"
            onClick={onOpenAddTask}
            className="h-10 rounded-2xl bg-primary px-4 text-primary-foreground shadow-[var(--shadow-soft)] hover:bg-primary/90"
          >
            <Plus className="mr-1.5 size-4" />
            Add Task
          </Button>

          <Link
            href="/goals"
            className="inline-flex h-10 items-center justify-center rounded-2xl border border-border/80 bg-white/85 px-4 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-pastel-mint/60 dark:bg-card"
          >
            <Target className="mr-1.5 size-4 text-primary" />
            Goals
          </Link>
        </div>
      </div>
    </section>
  );
}
