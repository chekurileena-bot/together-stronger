"use client";

import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  ListChecks,
  Minus,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
  Utensils,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  AnalyticsReportCategory,
  AnalyticsReportSnapshot,
  MetricTrendComparison,
  ProfileAnalyticsSummary,
} from "@/features/analytics/logic";

interface AnalyticsSectionsProps {
  report: AnalyticsReportSnapshot;
  category: AnalyticsReportCategory;
}

function ProgressBar({
  percent,
  barClassName = "bg-primary",
}: {
  percent: number;
  barClassName?: string;
}) {
  const safe = Math.max(0, Math.min(100, percent));
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted/80">
      <div
        className={cn("h-full rounded-full transition-all duration-300", barClassName)}
        style={{ width: `${safe}%` }}
      />
    </div>
  );
}

function TrendBadge({
  trend,
  suffix = "",
}: {
  trend: MetricTrendComparison;
  suffix?: string;
}) {
  const sign = trend.percentChange > 0 ? "+" : "";
  if (trend.direction === "increasing") {
    return (
      <Badge className="rounded-full bg-pastel-mint px-2.5 py-0.5 text-[11px] font-semibold text-[#1F4A3A]">
        <ArrowUpRight className="mr-1 size-3" />
        {sign}
        {trend.percentChange}%{suffix}
      </Badge>
    );
  }
  if (trend.direction === "decreasing") {
    return (
      <Badge className="rounded-full bg-pastel-pink px-2.5 py-0.5 text-[11px] font-semibold text-[#6B2532]">
        <ArrowDownRight className="mr-1 size-3" />
        {trend.percentChange}%{suffix}
      </Badge>
    );
  }
  return (
    <Badge
      variant="secondary"
      className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground"
    >
      <Minus className="mr-1 size-3" />
      0%{suffix}
    </Badge>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  toneClassName,
  icon,
  trend,
}: {
  title: string;
  value: string;
  subtitle: string;
  toneClassName: string;
  icon: React.ReactNode;
  trend?: MetricTrendComparison;
}) {
  return (
    <Card className={cn("rounded-3xl border border-border/60 shadow-sm", toneClassName)}>
      <CardContent className="space-y-2 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {title}
          </span>
          <span className="inline-flex size-8 items-center justify-center rounded-2xl bg-white/75 text-foreground shadow-2xs dark:bg-card/80">
            {icon}
          </span>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
            {value}
          </p>
          {trend ? <TrendBadge trend={trend} /> : null}
        </div>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

function ProfileComparisonCard({
  summary,
  accentClassName,
}: {
  summary: ProfileAnalyticsSummary;
  accentClassName: string;
}) {
  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
              accentClassName,
            )}
          >
            <Users className="size-3.5" />
            {summary.label}
          </span>
          <span className="text-xs text-muted-foreground">
            Goals avg {summary.goalAveragePercent}%
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl bg-pastel-cream/70 p-2.5 dark:bg-muted/40">
            <p className="text-muted-foreground">Tasks Done</p>
            <p className="mt-0.5 text-base font-semibold text-foreground">
              {summary.tasksCompleted}/{summary.tasksTotal}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                ({summary.taskCompletionPercent}%)
              </span>
            </p>
          </div>
          <div className="rounded-2xl bg-pastel-mint/45 p-2.5 dark:bg-muted/40">
            <p className="text-muted-foreground">Habits Rate</p>
            <p className="mt-0.5 text-base font-semibold text-foreground">
              {summary.habitCompletions}/{summary.habitScheduled}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                ({summary.habitPercent}%)
              </span>
            </p>
          </div>
          <div className="rounded-2xl bg-pastel-blue/45 p-2.5 dark:bg-muted/40">
            <p className="text-muted-foreground">Bible Chapters</p>
            <p className="mt-0.5 text-base font-semibold text-foreground">
              {summary.bibleChaptersRead}
            </p>
          </div>
          <div className="rounded-2xl bg-pastel-lavender/45 p-2.5 dark:bg-muted/40">
            <p className="text-muted-foreground">Prayers</p>
            <p className="mt-0.5 text-base font-semibold text-foreground">
              {summary.prayerCheckIns} logs · {summary.prayerRequestsCount} reqs
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function AnalyticsSections({
  report,
  category,
}: AnalyticsSectionsProps) {
  const showAll = category === "overview";

  return (
    <div className="space-y-6">
      {/* Top KPI summary + Activity Extremes */}
      <section className="space-y-3">
        <SectionHeader
          title="Progress Snapshot"
          subtitle="Live summary & previous-period comparisons computed from your IndexedDB records"
          icon={<Sparkles className="size-4" />}
          accentClassName="bg-pastel-pink text-[#5C2941]"
        />
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            title="Today's Progress"
            value={`${report.overview.todayProgressPercent}%`}
            subtitle={`${report.habits.todayPercent}% habits today`}
            toneClassName="bg-pastel-pink/55 dark:bg-card"
            icon={<CheckCircle2 className="size-4" />}
          />
          <KpiCard
            title="Weekly Progress"
            value={`${report.overview.weeklyProgressPercent}%`}
            subtitle={`${report.habits.weeklyPercent}% trailing 7-day habits`}
            toneClassName="bg-pastel-lavender/60 dark:bg-card"
            icon={<Flame className="size-4" />}
          />
          <KpiCard
            title="Monthly Progress"
            value={`${report.overview.monthlyProgressPercent}%`}
            subtitle={`${report.overview.completedTasks} done · ${report.overview.pendingTasks} pending tasks`}
            toneClassName="bg-pastel-blue/55 dark:bg-card"
            icon={<ListChecks className="size-4" />}
          />
          <KpiCard
            title="Period Activity & Trend"
            value={`${report.overview.totalEventsLogged} events`}
            subtitle={`vs ${report.trends.overall.previous} prev · Best streak ${report.overview.bestCurrentStreak}d`}
            toneClassName="bg-pastel-mint/60 dark:bg-card"
            icon={<TrendingUp className="size-4" />}
            trend={report.trends.overall}
          />
        </div>

        {/* Highest & Lowest Activity Days */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-2xl border border-border/60 bg-pastel-cream/75 px-4 py-3 text-xs dark:bg-card/70">
            <span className="font-medium text-muted-foreground">
              Highest Activity Day
            </span>
            <span className="font-semibold text-foreground">
              {report.extremes.highestDay
                ? `${report.extremes.highestDay.label} (${report.extremes.highestDay.total} events)`
                : "No logged activity in range"}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-2xl border border-border/60 bg-pastel-cream/75 px-4 py-3 text-xs dark:bg-card/70">
            <span className="font-medium text-muted-foreground">
              Lowest Activity Day
            </span>
            <span className="font-semibold text-foreground">
              {report.extremes.lowestDay
                ? `${report.extremes.lowestDay.label} (${report.extremes.lowestDay.total} events)`
                : "No logged activity in range"}
            </span>
          </div>
        </div>
      </section>

      {/* Profile-wise analytics */}
      <section className="space-y-3">
        <SectionHeader
          title="Partner & Shared Breakdown"
          subtitle="Individual and shared progress respecting local Shared/Private visibility"
          icon={<Users className="size-4" />}
          accentClassName="bg-pastel-lavender text-[#3B3054]"
        />
        <div className="grid gap-4 md:grid-cols-3">
          <ProfileComparisonCard
            summary={report.profileSummaries.female}
            accentClassName="bg-pastel-pink text-[#5C2941]"
          />
          <ProfileComparisonCard
            summary={report.profileSummaries.male}
            accentClassName="bg-pastel-blue text-[#224568]"
          />
          <ProfileComparisonCard
            summary={report.profileSummaries.shared}
            accentClassName="bg-pastel-mint text-[#1F4A3A]"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Local workspace visibility separates shared and private items between{" "}
          {report.femaleName} and {report.maleName} for convenience; local profiles
          are not cloud-authenticated accounts.
        </p>
      </section>

      {/* A. Habit analytics */}
      {showAll || category === "habits" ? (
        <section className="space-y-3">
          <SectionHeader
            title="A. Habit Analytics"
            subtitle="Consistency rates, active streaks, top habits, and missed targets"
            icon={<Flame className="size-4" />}
            accentClassName="bg-pastel-mint text-[#1F4A3A]"
            action={
              <div className="flex items-center gap-2">
                <TrendBadge trend={report.trends.habits} suffix=" vs prev" />
                <Link
                  href="/habits"
                  className="inline-flex items-center gap-1 rounded-full bg-pastel-mint px-3 py-1.5 text-xs font-medium text-[#1F4A3A] hover:opacity-90"
                >
                  Open Habits <ArrowRight className="size-3.5" />
                </Link>
              </div>
            }
          />

          {report.habits.totalActive === 0 ? (
            <EmptyState
              icon={<Flame className="size-4" />}
              title="No habits tracked in this filter"
              description="Create habits in the Habit Tracker to measure daily, weekly, and monthly consistency."
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-3 p-5">
                  <h3 className="font-heading text-base font-semibold">
                    Summary Metrics
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Range Completion</span>
                      <span className="font-semibold">
                        {report.habits.completedInRange}/{report.habits.scheduledInRange} (
                        {report.habits.rangeCompletionPercent}%)
                      </span>
                    </div>
                    <ProgressBar
                      percent={report.habits.rangeCompletionPercent}
                      barClassName="bg-[#65B891]"
                    />
                    <div className="grid grid-cols-3 gap-2 pt-2">
                      <div className="rounded-2xl bg-pastel-cream/70 p-2 text-center dark:bg-muted/40">
                        <p className="text-[11px] text-muted-foreground">Today</p>
                        <p className="font-semibold">{report.habits.todayPercent}%</p>
                      </div>
                      <div className="rounded-2xl bg-pastel-cream/70 p-2 text-center dark:bg-muted/40">
                        <p className="text-[11px] text-muted-foreground">Weekly</p>
                        <p className="font-semibold">{report.habits.weeklyPercent}%</p>
                      </div>
                      <div className="rounded-2xl bg-pastel-cream/70 p-2 text-center dark:bg-muted/40">
                        <p className="text-[11px] text-muted-foreground">Monthly</p>
                        <p className="font-semibold">{report.habits.monthlyPercent}%</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-3 p-5">
                  <h3 className="font-heading text-base font-semibold">
                    Most Consistent Habits
                  </h3>
                  {report.habits.mostConsistent.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No scheduled habit activity in this date range.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {report.habits.mostConsistent.map((h) => (
                        <div key={h.habitId} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium text-foreground">
                              {h.title}
                            </span>
                            <span className="shrink-0 text-muted-foreground">
                              {h.completionPercent}% · {h.currentStreak}
                              {h.unitLabel === "weeks" ? "w" : "d"}
                            </span>
                          </div>
                          <ProgressBar
                            percent={h.completionPercent}
                            barClassName="bg-[#9B7EDE]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-3 p-5">
                  <h3 className="font-heading text-base font-semibold">
                    Missed Habits &amp; Attention
                  </h3>
                  {report.habits.missedHabits.length === 0 ? (
                    <p className="rounded-2xl bg-pastel-mint/55 p-3 text-xs font-medium text-[#1F4A3A]">
                      Zero missed scheduled habits in this range. Keep going together!
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {report.habits.missedHabits.map((h) => (
                        <div
                          key={h.habitId}
                          className="flex items-center justify-between rounded-2xl bg-pastel-peach/55 px-3 py-2 text-xs dark:bg-muted/40"
                        >
                          <span className="truncate font-medium text-foreground">
                            {h.title}
                          </span>
                          <Badge
                            variant="secondary"
                            className="rounded-full bg-white/80 text-[11px] dark:bg-card"
                          >
                            {h.missedCount} missed
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </section>
      ) : null}

      {/* B. Bible & Faith Analytics */}
      {showAll || category === "bible" ? (
        <section className="space-y-3">
          <SectionHeader
            title="B. Bible Reading & Faith Analytics"
            subtitle="Canon reading across 66 books, consistency %, streaks, notes, and offline WEB storage"
            icon={<BookOpen className="size-4" />}
            accentClassName="bg-pastel-cream text-[#5C4B28]"
            action={
              <div className="flex items-center gap-2">
                <TrendBadge trend={report.trends.bible} suffix=" vs prev" />
                <Link
                  href="/bible"
                  className="inline-flex items-center gap-1 rounded-full bg-pastel-peach px-3 py-1.5 text-xs font-medium text-[#5C3A21] hover:opacity-90"
                >
                  Open Bible <ArrowRight className="size-3.5" />
                </Link>
              </div>
            }
          />

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
              <CardContent className="space-y-2 p-4 text-xs">
                <p className="text-muted-foreground">Chapters Read</p>
                <p className="font-heading text-2xl font-bold">
                  {report.bible.totalChaptersRead}
                </p>
                <p className="text-muted-foreground">
                  {report.bible.totalChaptersInRange} in range ·{" "}
                  {report.bible.readingConsistencyPercent}% days consistent
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
              <CardContent className="space-y-2 p-4 text-xs">
                <p className="text-muted-foreground">Canon Coverage</p>
                <p className="font-heading text-2xl font-bold">
                  {report.bible.booksCompleted} / {report.bible.totalCanonBooks} books
                </p>
                <ProgressBar
                  percent={report.bible.canonChaptersPercent}
                  barClassName="bg-[#65B891]"
                />
                <p className="text-muted-foreground">
                  {report.bible.canonChaptersPercent}% of 1,189 chapters read
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
              <CardContent className="space-y-2 p-4 text-xs">
                <p className="text-muted-foreground">Faith Study Records</p>
                <p className="font-heading text-2xl font-bold">
                  {report.bible.savedVersesCount} verses ·{" "}
                  {report.bible.bibleNotesCount} notes
                </p>
                <p className="text-muted-foreground">
                  Streak: {report.bible.currentReadingStreak}d ·{" "}
                  {report.bible.favoriteVersesCount} favourites
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
              <CardContent className="space-y-2 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <p className="text-muted-foreground">WEB Offline Bible</p>
                  <Badge className="rounded-full bg-pastel-mint text-[10px] text-[#1F4A3A]">
                    {report.bible.webAvailableOffline ? "Offline Ready" : "Not Installed"}
                  </Badge>
                </div>
                <p className="font-heading text-2xl font-bold">
                  {report.bible.webCachedChapters.toLocaleString()} / 1,189
                </p>
                <p className="text-muted-foreground">
                  {report.bible.webHighlightsCount} highlights ·{" "}
                  {report.bible.webBookmarksCount} bookmarks
                </p>
              </CardContent>
            </Card>
          </div>
        </section>
      ) : null}

      {/* C & D & F: Tasks, Assignments, Goals & Study Time */}
      {showAll ||
      category === "productivity" ||
      category === "goals" ||
      category === "study" ? (
        <section className="space-y-3">
          <SectionHeader
            title="C, D & F. Tasks, Assignments, Monthly Goals & Study Time"
            subtitle="Task completion, academic deadlines, goal achievement, and real recorded study/focus hours"
            icon={<GraduationCap className="size-4" />}
            accentClassName="bg-pastel-blue text-[#224568]"
            action={
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/tasks"
                  className="inline-flex items-center gap-1 rounded-full bg-pastel-blue px-3 py-1.5 text-xs font-medium text-[#224568] hover:opacity-90"
                >
                  Tasks <ArrowRight className="size-3.5" />
                </Link>
                <Link
                  href="/goals"
                  className="inline-flex items-center gap-1 rounded-full bg-pastel-lavender px-3 py-1.5 text-xs font-medium text-[#3B3054] hover:opacity-90"
                >
                  Goals <ArrowRight className="size-3.5" />
                </Link>
              </div>
            }
          />

          <div className="grid gap-4 lg:grid-cols-3">
            {showAll || category === "productivity" ? (
              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-3 p-5 text-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-heading text-base font-semibold">
                      Tasks &amp; Assignments
                    </h3>
                    <TrendBadge trend={report.trends.tasks} />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-pastel-blue/45 p-3 dark:bg-muted/40">
                      <p className="text-muted-foreground">Tasks Done</p>
                      <p className="mt-0.5 text-lg font-bold">
                        {report.productivity.completedTasks}/
                        {report.productivity.totalTasks}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {report.productivity.overdueTasks} overdue ·{" "}
                        {report.productivity.pendingTasks} pending
                      </p>
                    </div>
                    <div className="rounded-2xl bg-pastel-lavender/50 p-3 dark:bg-muted/40">
                      <p className="text-muted-foreground">Assignments</p>
                      <p className="mt-0.5 text-lg font-bold">
                        {report.productivity.completedAssignments}/
                        {report.productivity.totalAssignments}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {report.productivity.overdueAssignments} overdue ·{" "}
                        {report.productivity.assignmentCompletionPercent}% done
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Task Completion</span>
                      <span className="font-semibold">
                        {report.productivity.taskCompletionPercent}%
                      </span>
                    </div>
                    <ProgressBar
                      percent={report.productivity.taskCompletionPercent}
                      barClassName="bg-[#6CA6DF]"
                    />
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {showAll || category === "goals" || category === "productivity" ? (
              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-3 p-5 text-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-heading text-base font-semibold">
                      Monthly Goals Progress
                    </h3>
                    <TrendBadge trend={report.trends.goals} />
                  </div>
                  <p className="text-muted-foreground">
                    {report.productivity.completedGoals}/
                    {report.productivity.totalGoals} goals completed · Average{" "}
                    {report.productivity.averageGoalProgressPercent}%
                  </p>
                  {report.productivity.goals.length === 0 ? (
                    <p className="text-muted-foreground">
                      No active goals overlapping this date range.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {report.productivity.goals.slice(0, 5).map((g) => (
                        <div key={g.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium text-foreground">
                              {g.title}
                            </span>
                            <span className="shrink-0 text-muted-foreground">
                              {g.progressPercent}%
                            </span>
                          </div>
                          <ProgressBar
                            percent={g.progressPercent}
                            barClassName="bg-[#E285A8]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : null}

            {showAll || category === "study" || category === "productivity" ? (
              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-3 p-5 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="size-4 text-muted-foreground" />
                      <h3 className="font-heading text-base font-semibold">
                        Study &amp; Focus Time
                      </h3>
                    </div>
                    <TrendBadge trend={report.trends.study} />
                  </div>
                  <p className="font-heading text-2xl font-bold text-foreground">
                    {report.study.focusTimerAvailable
                      ? `${report.study.focusHoursInRange} hrs (${report.study.focusMinutesInRange}m focus)`
                      : "0m focus"}
                  </p>
                  <p className="leading-relaxed text-muted-foreground">
                    {report.study.focusNote}
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="rounded-2xl bg-pastel-cream/70 p-2.5 dark:bg-muted/40">
                      <p className="text-[11px] text-muted-foreground">
                        Today / Wk / Mo
                      </p>
                      <p className="font-semibold">
                        {report.study.dailyFocusMinutes}m · {report.study.weeklyFocusMinutes}m · {report.study.monthlyFocusMinutes}m
                      </p>
                    </div>
                    <div className="rounded-2xl bg-pastel-cream/70 p-2.5 dark:bg-muted/40">
                      <p className="text-[11px] text-muted-foreground">
                        Avg Session · Goal Days
                      </p>
                      <p className="font-semibold">
                        {report.study.averageSessionMinutes}m · {report.study.goalCompletionDays}d met
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* E. Prayer Analytics */}
      {showAll || category === "prayers" ? (
        <section className="space-y-3">
          <SectionHeader
            title="E. Prayer & Journal Analytics"
            subtitle="Requests, answered prayers, daily check-ins, streaks, and reflections"
            icon={<HeartHandshake className="size-4" />}
            accentClassName="bg-pastel-pink text-[#5C2941]"
            action={
              <div className="flex items-center gap-2">
                <TrendBadge trend={report.trends.prayers} suffix=" vs prev" />
                <Link
                  href="/prayers"
                  className="inline-flex items-center gap-1 rounded-full bg-pastel-pink px-3 py-1.5 text-xs font-medium text-[#5C2941] hover:opacity-90"
                >
                  Open Prayers <ArrowRight className="size-3.5" />
                </Link>
              </div>
            }
          />

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
              <CardContent className="space-y-1.5 p-4 text-xs">
                <p className="text-muted-foreground">Prayer Requests</p>
                <p className="font-heading text-2xl font-bold">
                  {report.prayers.totalRequests}
                </p>
                <p className="text-muted-foreground">
                  {report.prayers.activeRequests} active ·{" "}
                  {report.prayers.answeredRequests} answered ·{" "}
                  {report.prayers.archivedRequests} archived
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
              <CardContent className="space-y-1.5 p-4 text-xs">
                <p className="text-muted-foreground">Daily Check-Ins</p>
                <p className="font-heading text-2xl font-bold">
                  {report.prayers.dailyCheckInsInRange}
                </p>
                <p className="text-muted-foreground">
                  Weekly {report.prayers.weeklyCompletionPercent}% · Monthly{" "}
                  {report.prayers.monthlyCompletionPercent}%
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
              <CardContent className="space-y-1.5 p-4 text-xs">
                <p className="text-muted-foreground">Prayer Streaks</p>
                <p className="font-heading text-2xl font-bold">
                  {report.prayers.currentStreak}d current
                </p>
                <p className="text-muted-foreground">
                  Longest prayer streak: {report.prayers.longestStreak} days
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
              <CardContent className="space-y-1.5 p-4 text-xs">
                <p className="text-muted-foreground">Prayer Journal &amp; Updates</p>
                <p className="font-heading text-2xl font-bold">
                  {report.prayers.journalEntriesCount} entries
                </p>
                <p className="text-muted-foreground">
                  {report.prayers.updatesCount} testimony / prayer updates in range
                </p>
              </CardContent>
            </Card>
          </div>
        </section>
      ) : null}

      {/* G & H. Read-Only Existing Records Preview for Wellness & Meals/Memories */}
      {showAll ||
      category === "wellness" ||
      category === "meals_memories" ? (
        <section className="space-y-3">
          <SectionHeader
            title="G & H. Wellness, Meals & Memories Readiness"
            subtitle="Read-only analytics from existing IndexedDB stores (dedicated modules arrive in future stages)"
            icon={<HeartPulse className="size-4" />}
            accentClassName="bg-pastel-mint text-[#1F4A3A]"
          />

          <div className="grid gap-4 lg:grid-cols-2">
            {showAll || category === "wellness" ? (
              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-3 p-5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-heading text-base font-semibold">
                      <HeartPulse className="size-4 text-[#1F4A3A]" />
                      Wellness &amp; Health
                    </span>
                    <TrendBadge trend={report.trends.wellness} />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-2xl bg-pastel-mint/45 p-2.5 dark:bg-muted/40">
                      <p className="text-muted-foreground">Total Steps</p>
                      <p className="mt-0.5 text-base font-bold">
                        {report.wellness.totalStepsInRange.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-pastel-blue/45 p-2.5 dark:bg-muted/40">
                      <p className="text-muted-foreground">Water (ml)</p>
                      <p className="mt-0.5 text-base font-bold">
                        {report.wellness.totalWaterMlInRange.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-pastel-lavender/45 p-2.5 dark:bg-muted/40">
                      <p className="text-muted-foreground">Avg Sleep</p>
                      <p className="mt-0.5 text-base font-bold">
                        {report.wellness.averageSleepHours} hrs
                      </p>
                    </div>
                    <div className="rounded-2xl bg-pastel-peach/45 p-2.5 dark:bg-muted/40">
                      <p className="text-muted-foreground">Health Logs</p>
                      <p className="mt-0.5 text-base font-bold">
                        {report.wellness.healthLogsCount}
                      </p>
                    </div>
                  </div>
                  <p className="text-muted-foreground">{report.wellness.note}</p>
                </CardContent>
              </Card>
            ) : null}

            {showAll || category === "meals_memories" ? (
              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-3 p-5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-heading text-base font-semibold">
                      <Utensils className="size-4 text-[#5C3A21]" />
                      Meals, Memories &amp; Journal
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <TrendBadge trend={report.trends.meals} suffix=" meals" />
                      <TrendBadge trend={report.trends.memories} suffix=" mem" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-2xl bg-pastel-peach/50 p-2.5 dark:bg-muted/40">
                      <p className="text-muted-foreground">Meals Logged</p>
                      <p className="mt-0.5 text-base font-bold">
                        {report.mealsMemories.mealsCount}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-pastel-mint/45 p-2.5 dark:bg-muted/40">
                      <p className="text-muted-foreground">Meal Days %</p>
                      <p className="mt-0.5 text-base font-bold">
                        {report.mealsMemories.mealConsistencyPercent}%
                      </p>
                    </div>
                    <div className="rounded-2xl bg-pastel-pink/50 p-2.5 dark:bg-muted/40">
                      <p className="text-muted-foreground">Memories</p>
                      <p className="mt-0.5 text-base font-bold">
                        {report.mealsMemories.memoriesCount}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-pastel-lavender/45 p-2.5 dark:bg-muted/40">
                      <p className="text-muted-foreground">Journals</p>
                      <p className="mt-0.5 text-base font-bold">
                        {report.mealsMemories.journalEntriesCount}
                      </p>
                    </div>
                  </div>
                  <p className="text-muted-foreground">
                    {report.mealsMemories.note}
                  </p>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </section>
      ) : null}

      {showAll || category === "calendar_achievements" ? (
        <section className="space-y-3">
          <SectionHeader
            title="I. Calendar &amp; Achievements"
            subtitle="Scheduled activities across modules, achievement unlocks, and milestone consistency"
            icon={<Trophy className="size-4" />}
            accentClassName="bg-pastel-peach text-[#5C3A21]"
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              title="Scheduled in Period"
              value={String(report.calendarAchievements.totalScheduledEvents)}
              subtitle={`${report.calendarAchievements.completedScheduledCount} completed / ${report.calendarAchievements.pendingScheduledCount} pending`}
              toneClassName="bg-pastel-lavender/65"
              icon={<Sparkles className="size-4 text-[#3B3054]" />}
            />
            <KpiCard
              title="Badges Unlocked"
              value={`${report.calendarAchievements.unlockedAchievementsCount} / ${report.calendarAchievements.totalPossibleAchievements}`}
              subtitle="Earned automatically from local activity"
              toneClassName="bg-pastel-peach/65"
              icon={<Trophy className="size-4 text-[#5C3A21]" />}
            />
            <KpiCard
              title="Goal Milestones"
              value={`${report.calendarAchievements.goalMilestonesReached} / ${report.calendarAchievements.goalMilestonesTotal}`}
              subtitle={`${report.calendarAchievements.milestoneConsistencyPercent}% milestone consistency`}
              toneClassName="bg-pastel-mint/65"
              icon={<CheckCircle2 className="size-4 text-[#224737]" />}
            />
            <KpiCard
              title="Unlock Events Logged"
              value={String(report.calendarAchievements.achievementUnlockTimeline.length)}
              subtitle="Distinct badge milestone dates"
              toneClassName="bg-pastel-blue/65"
              icon={<TrendingUp className="size-4 text-[#263F59]" />}
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}
