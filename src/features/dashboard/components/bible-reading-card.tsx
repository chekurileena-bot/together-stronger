"use client";

import Link from "next/link";
import { BookOpen, Check, Flame } from "lucide-react";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { BibleReadingStats } from "@/features/bible/reading-logic";
import { parseReadingPlanChapters } from "@/features/bible/reader-logic";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import type { BibleReadingRecord, ProfileId } from "@/lib/database/schema";
import { cn } from "@/lib/utils";

interface BibleReadingDashboardCardProps {
  todayReadings: BibleReadingRecord[];
  stats: BibleReadingStats;
  activeProfileId: ProfileId;
}

export function BibleReadingDashboardCard({
  todayReadings,
  stats,
  activeProfileId,
}: BibleReadingDashboardCardProps) {
  async function handleToggle(reading: BibleReadingRecord) {
    await bibleRepository.toggleReadingCompleted(
      reading.id,
      reading.completed === false,
      activeProfileId,
    );
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-white/90 shadow-[var(--shadow-card)] dark:bg-card">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Today's Bible Reading"
          subtitle="Daily assigned chapters & reading progress"
          icon={<BookOpen className="size-4" />}
          accentClassName="bg-pastel-mint text-[#1D4E3B]"
          action={
            <Link
              href="/bible"
              className="inline-flex h-8 items-center justify-center rounded-xl bg-pastel-mint px-3 text-xs font-semibold text-[#1D4E3B] transition-opacity hover:opacity-90"
            >
              Open Bible Reading
            </Link>
          }
        />

        <div className="space-y-1.5 rounded-2xl bg-pastel-cream/70 p-3 text-xs dark:bg-background/60">
          <div className="flex items-center justify-between">
            <span className="font-medium text-foreground">
              Daily Progress: {stats.dailyCompleted}/{stats.dailyTotal} (
              {stats.dailyPercent}%)
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#9A3A50]">
              <Flame className="size-3.5" />
              {stats.currentStreak}d streak
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/90">
            <div
              className="h-full rounded-full bg-pastel-mint transition-all"
              style={{ width: `${stats.dailyPercent}%` }}
            />
          </div>
        </div>

        {todayReadings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-white/75 p-4 text-xs text-muted-foreground dark:bg-card/60">
            No Bible reading scheduled or logged for this date yet. Open Bible
            Reading to start a plan or log chapters.
          </div>
        ) : (
          <div className="space-y-2">
            {todayReadings.slice(0, 3).map((reading) => {
              const isDone = reading.completed !== false;
              const startCh = parseReadingPlanChapters(
                reading.chapters,
              ).startChapter;
              const readerHref = `/bible?tab=reader&book=${encodeURIComponent(reading.book)}&chapter=${startCh}&verses=${encodeURIComponent(reading.verseRange ?? "")}&readingId=${encodeURIComponent(reading.id)}`;
              return (
                <div
                  key={reading.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-border/60 bg-white/80 p-3 dark:bg-background/60"
                >
                  <div className="min-w-0">
                    <Link
                      href={readerHref}
                      className={cn(
                        "block truncate text-sm font-semibold text-foreground hover:underline",
                        isDone && "line-through opacity-75",
                      )}
                    >
                      {reading.book} {reading.chapters}
                      {reading.verseRange ? `:${reading.verseRange}` : ""}
                    </Link>
                    <p className="text-[11px] text-muted-foreground">
                      {isDone ? "Completed" : "Pending"}
                      {reading.durationMinutes > 0
                        ? ` · ${reading.durationMinutes} min`
                        : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Link
                      href={readerHref}
                      className="inline-flex h-7 items-center rounded-xl bg-pastel-lavender/65 px-2.5 text-[11px] font-semibold text-[#3B3054] hover:opacity-90"
                    >
                      Read
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleToggle(reading)}
                      aria-label={
                        isDone
                          ? `Reopen ${reading.book} ${reading.chapters}`
                          : `Complete ${reading.book} ${reading.chapters}`
                      }
                      className={cn(
                        "inline-flex h-7 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors",
                        isDone
                          ? "border-primary/30 bg-pastel-mint text-[#1D4E3B]"
                          : "border-border bg-white text-foreground hover:bg-pastel-mint/40 dark:bg-card",
                      )}
                    >
                      <Check className="size-3" />
                      {isDone ? "Done" : "Mark Done"}
                    </button>
                  </div>
                </div>
              );
            })}
            {todayReadings.length > 3 ? (
              <Badge variant="outline" className="rounded-full text-[11px]">
                +{todayReadings.length - 3} more reading(s) today
              </Badge>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
