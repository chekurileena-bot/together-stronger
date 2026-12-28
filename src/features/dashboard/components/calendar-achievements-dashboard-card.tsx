"use client";

import Link from "next/link";
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { EvaluatedAchievement, MilestonesAndStreaksSummary } from "@/features/achievements/logic";
import type { CalendarItem } from "@/features/calendar/logic";

export interface DashboardCalendarAchievementsSummary {
  todaySchedule: CalendarItem[];
  upcomingEvents: CalendarItem[];
  overdueCount: number;
  unlockedAchievements: EvaluatedAchievement[];
  totalAchievementsCount: number;
  monthlyProgressPercent: number;
  milestonesAndStreaks: MilestonesAndStreaksSummary;
}

interface CalendarAchievementsDashboardCardProps {
  summary: DashboardCalendarAchievementsSummary;
}

export function CalendarAchievementsDashboardCard({
  summary,
}: CalendarAchievementsDashboardCardProps) {
  return (
    <section
      aria-label="Calendar overview and achievement highlights"
      className="grid gap-6 lg:grid-cols-2"
    >
      {/* Calendar Overview Card */}
      <Card className="rounded-3xl border border-border/80 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/85">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054]">
                <Calendar className="size-4" />
              </span>
              <div>
                <h2 className="font-heading text-base font-semibold text-foreground">
                  Calendar &amp; Today&apos;s Schedule
                </h2>
                <p className="text-xs text-muted-foreground">
                  {summary.todaySchedule.length} scheduled today
                  {summary.overdueCount > 0
                    ? ` • ${summary.overdueCount} overdue`
                    : ""}
                </p>
              </div>
            </div>
            <Link
              href="/calendar"
              className="inline-flex items-center gap-1 rounded-full bg-pastel-lavender/75 px-3 py-1 text-xs font-semibold text-[#3B3054] transition-opacity hover:opacity-85"
            >
              Open Calendar
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {/* Today's schedule items */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Today&apos;s Schedule
            </p>
            {summary.todaySchedule.length === 0 ? (
              <p className="rounded-2xl bg-pastel-cream/70 p-3 text-xs text-muted-foreground dark:bg-muted/40">
                No items scheduled for today. Open Calendar to plan an event.
              </p>
            ) : (
              <div className="space-y-1.5">
                {summary.todaySchedule.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-border/60 bg-pastel-cream/55 px-3 py-2 text-xs transition-colors hover:bg-pastel-lavender/35 dark:bg-muted/35"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <CheckCircle2
                        className={
                          item.completed
                            ? "size-3.5 shrink-0 text-[#224737]"
                            : "size-3.5 shrink-0 text-muted-foreground"
                        }
                      />
                      <span className="truncate font-medium text-foreground">
                        {item.title}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {item.startTime ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                          <Clock className="size-2.5" />
                          {item.startTime}
                        </span>
                      ) : null}
                      <Badge
                        variant="outline"
                        className="rounded-full text-[10px]"
                      >
                        {item.category}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming deadlines/events */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Upcoming Events &amp; Deadlines
            </p>
            {summary.upcomingEvents.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No upcoming deadlines in the next 14 days.
              </p>
            ) : (
              <div className="space-y-1.5">
                {summary.upcomingEvents.slice(0, 3).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-pastel-blue/45 px-3 py-2 text-xs text-foreground transition-opacity hover:opacity-85 dark:bg-muted/40"
                  >
                    <span className="truncate font-medium">{item.title}</span>
                    <span className="shrink-0 text-[10px] font-semibold text-[#263F59]">
                      {item.date}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Achievement Highlights Card */}
      <Card className="rounded-3xl border border-border/80 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/85">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-peach text-[#5C3A21]">
                <Trophy className="size-4" />
              </span>
              <div>
                <h2 className="font-heading text-base font-semibold text-foreground">
                  Achievements &amp; Streaks
                </h2>
                <p className="text-xs text-muted-foreground">
                  {summary.unlockedAchievements.length} /{" "}
                  {summary.totalAchievementsCount} badges unlocked • Monthly
                  score {summary.monthlyProgressPercent}%
                </p>
              </div>
            </div>
            <Link
              href="/achievements"
              className="inline-flex items-center gap-1 rounded-full bg-pastel-peach/80 px-3 py-1 text-xs font-semibold text-[#5C3A21] transition-opacity hover:opacity-85"
            >
              View Badges
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {/* Active Streaks Row */}
          <div className="grid grid-cols-3 gap-2.5">
            <Link
              href="/habits"
              className="rounded-2xl bg-pastel-mint/65 p-3 text-center transition-opacity hover:opacity-85 dark:bg-muted/40"
            >
              <Flame className="mx-auto size-4 text-[#224737]" />
              <p className="mt-1 font-heading text-lg font-bold text-foreground">
                {summary.milestonesAndStreaks.bestHabitCurrentStreak}d
              </p>
              <p className="text-[10px] font-medium text-muted-foreground">
                Habit Streak
              </p>
            </Link>
            <Link
              href="/bible"
              className="rounded-2xl bg-pastel-lavender/65 p-3 text-center transition-opacity hover:opacity-85 dark:bg-muted/40"
            >
              <Sparkles className="mx-auto size-4 text-[#3B3054]" />
              <p className="mt-1 font-heading text-lg font-bold text-foreground">
                {summary.milestonesAndStreaks.bibleReadingStreak}d
              </p>
              <p className="text-[10px] font-medium text-muted-foreground">
                Bible Streak
              </p>
            </Link>
            <Link
              href="/prayers"
              className="rounded-2xl bg-pastel-pink/65 p-3 text-center transition-opacity hover:opacity-85 dark:bg-muted/40"
            >
              <Award className="mx-auto size-4 text-[#5D2940]" />
              <p className="mt-1 font-heading text-lg font-bold text-foreground">
                {summary.milestonesAndStreaks.prayerCurrentStreak}d
              </p>
              <p className="text-[10px] font-medium text-muted-foreground">
                Prayer Streak
              </p>
            </Link>
          </div>

          {/* Recently Unlocked Badges */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Recently Unlocked
            </p>
            {summary.unlockedAchievements.length === 0 ? (
              <Link
                href="/achievements"
                className="block rounded-2xl bg-pastel-cream/70 p-3 text-xs text-muted-foreground hover:bg-pastel-peach/45 dark:bg-muted/40"
              >
                Your earned badges appear here as you log tasks, habits, Bible
                readings, prayers, and focus sessions.
              </Link>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {summary.unlockedAchievements.slice(0, 4).map((item) => (
                  <Link
                    key={item.recordId}
                    href="/achievements"
                    className="rounded-2xl border border-border/60 bg-pastel-cream/65 p-2.5 text-xs transition-colors hover:bg-pastel-peach/45 dark:bg-muted/40"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-foreground">
                        {item.definition.title}
                      </span>
                      <CheckCircle2 className="size-3.5 shrink-0 text-[#224737]" />
                    </div>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {item.definition.category}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
