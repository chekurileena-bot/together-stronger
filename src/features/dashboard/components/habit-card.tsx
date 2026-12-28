"use client";

import Link from "next/link";
import { Check, Flame, Trophy } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  HABIT_COLOR_STYLES,
  HabitIcon,
} from "@/features/habits/components/habit-icon";
import { formatHabitFrequencyLabel } from "@/features/habits/logic";
import { habitsRepository } from "@/lib/database/repositories/habits.repository";
import type { ProfileId } from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import type { HabitOverviewItem } from "../use-dashboard-data";

interface HabitCardProps {
  habits: HabitOverviewItem[];
  selectedDate: string;
  activeProfileId: ProfileId;
}

export function HabitCard({
  habits,
  selectedDate,
  activeProfileId,
}: HabitCardProps) {
  const completedCount = habits.filter((h) => h.completedSelectedDate).length;
  const dailyPercent =
    habits.length > 0 ? Math.round((completedCount / habits.length) * 100) : 0;
  const topStreak = habits.reduce((max, h) => Math.max(max, h.streak), 0);

  async function handleToggle(habitId: string) {
    await habitsRepository.toggleHabitLog(habitId, selectedDate, {
      profileId: activeProfileId,
    });
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm dark:bg-card/90">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Today's Scheduled Habits"
          subtitle={
            habits.length > 0
              ? `${completedCount}/${habits.length} completed (${dailyPercent}%) · Top streak ${topStreak}`
              : "Check off today's scheduled habits to build streaks."
          }
          icon={<Flame className="size-4" />}
          accentClassName="bg-pastel-peach text-[#543824]"
          action={
            <Link
              href="/habits"
              className="inline-flex h-8 items-center justify-center rounded-xl bg-pastel-peach px-3 text-xs font-semibold text-[#543824] transition-opacity hover:opacity-90"
            >
              Open Habit Tracker
            </Link>
          }
        />

        {habits.length === 0 ? (
          <EmptyState
            icon={<Flame className="size-5" />}
            accentClassName="bg-pastel-peach text-[#543824]"
            title="No habits scheduled for today"
            description="Create a daily, weekday, weekly, or custom habit in Habit Tracker."
            action={
              <Link
                href="/habits"
                className="inline-flex h-8 items-center justify-center rounded-xl bg-pastel-peach px-3.5 text-xs font-semibold text-[#543824] hover:opacity-90"
              >
                Open Habit Tracker
              </Link>
            }
          />
        ) : (
          <ul className="space-y-3">
            {habits.slice(0, 5).map((item) => {
              const colorStyle =
                HABIT_COLOR_STYLES[item.habit.color ?? "peach"];
              return (
                <li
                  key={item.habit.id}
                  className="space-y-2 rounded-2xl border border-border/60 bg-pastel-cream/65 p-3 dark:bg-muted/20"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void handleToggle(item.habit.id)}
                        aria-label={`Toggle habit "${item.habit.title}"`}
                        className={cn(
                          "inline-flex size-6 shrink-0 items-center justify-center rounded-lg border transition-colors",
                          item.completedSelectedDate
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-white hover:border-primary dark:bg-card",
                        )}
                      >
                        {item.completedSelectedDate ? (
                          <Check className="size-3.5" />
                        ) : null}
                      </button>

                      <span
                        className={cn(
                          "inline-flex size-7 shrink-0 items-center justify-center rounded-xl",
                          colorStyle.bg,
                        )}
                      >
                        <HabitIcon
                          name={item.habit.icon ?? "flame"}
                          className="size-3.5"
                        />
                      </span>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {item.habit.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatHabitFrequencyLabel(item.habit)} ·{" "}
                          {item.weeklyCount}/{item.weeklyTarget} this week
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge className="rounded-full bg-pastel-peach/80 text-[#543824]">
                        <Flame className="mr-1 size-3" />
                        {item.streak}
                        {item.unitLabel === "weeks" ? "w" : "d"}
                      </Badge>
                      {item.longestStreak > item.streak ? (
                        <Badge
                          variant="outline"
                          className="hidden rounded-full text-[10px] sm:inline-flex"
                          title="Longest streak"
                        >
                          <Trophy className="mr-1 size-2.5" />
                          {item.longestStreak}
                        </Badge>
                      ) : null}
                    </div>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/60">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        colorStyle.bar,
                      )}
                      style={{ width: `${item.progressPercent}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
