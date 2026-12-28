"use client";

import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  HeartHandshake,
  Minus,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type {
  AnalyticsReportSnapshot,
  MetricTrendComparison,
} from "@/features/analytics/logic";
import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";

interface DashboardAnalyticsOverviewProps {
  analytics: AnalyticsReportSnapshot;
}

function TrendPill({ trend }: { trend: MetricTrendComparison }) {
  const sign = trend.percentChange > 0 ? "+" : "";
  if (trend.direction === "increasing") {
    return (
      <Badge className="rounded-full bg-pastel-mint px-2 py-0.5 text-[10px] font-semibold text-[#1F4A3A]">
        <ArrowUpRight className="mr-0.5 size-3" />
        {sign}
        {trend.percentChange}%
      </Badge>
    );
  }
  if (trend.direction === "decreasing") {
    return (
      <Badge className="rounded-full bg-pastel-pink px-2 py-0.5 text-[10px] font-semibold text-[#6B2532]">
        <ArrowDownRight className="mr-0.5 size-3" />
        {trend.percentChange}%
      </Badge>
    );
  }
  return (
    <Badge
      variant="secondary"
      className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
    >
      <Minus className="mr-0.5 size-3" />
      0%
    </Badge>
  );
}

export function DashboardAnalyticsOverview({
  analytics,
}: DashboardAnalyticsOverviewProps) {
  const mounted = useMounted();
  const series = analytics.charts.granularTrend;

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-5 p-5 sm:p-6">
        <SectionHeader
          title="Analytics Overview"
          subtitle="7-day live progress trends, completion snapshots & period changes from IndexedDB"
          icon={<BarChart3 className="size-4" />}
          accentClassName="bg-pastel-lavender text-[#3B3054]"
          action={
            <Link
              href="/analytics"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#393746] px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition-opacity hover:opacity-90 dark:bg-primary dark:text-primary-foreground"
            >
              View All Analytics
              <ArrowRight className="size-3.5" />
            </Link>
          }
        />

        {/* Today / Weekly / Monthly + Overall Trend Summary */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-pastel-pink/55 p-3.5 dark:bg-muted/40">
            <p className="text-[11px] font-medium text-muted-foreground">
              Today&apos;s Progress
            </p>
            <p className="mt-0.5 font-heading text-2xl font-bold text-foreground">
              {analytics.overview.todayProgressPercent}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              Daily habit &amp; task completion
            </p>
          </div>

          <div className="rounded-2xl bg-pastel-lavender/60 p-3.5 dark:bg-muted/40">
            <p className="text-[11px] font-medium text-muted-foreground">
              Weekly Progress
            </p>
            <p className="mt-0.5 font-heading text-2xl font-bold text-foreground">
              {analytics.overview.weeklyProgressPercent}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              Trailing 7-day consistency
            </p>
          </div>

          <div className="rounded-2xl bg-pastel-blue/55 p-3.5 dark:bg-muted/40">
            <p className="text-[11px] font-medium text-muted-foreground">
              Monthly Progress
            </p>
            <p className="mt-0.5 font-heading text-2xl font-bold text-foreground">
              {analytics.overview.monthlyProgressPercent}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              Month-to-date workspace score
            </p>
          </div>

          <div className="rounded-2xl bg-pastel-mint/55 p-3.5 dark:bg-muted/40">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-muted-foreground">
                7-Day Activity Trend
              </p>
              <TrendPill trend={analytics.trends.overall} />
            </div>
            <p className="mt-0.5 font-heading text-2xl font-bold text-foreground">
              {analytics.overview.totalEventsLogged} events
            </p>
            <p className="text-[11px] text-muted-foreground">
              vs {analytics.trends.overall.previous} in prior 7 days
            </p>
          </div>
        </div>

        {/* Compact Mini Graphs across all key domains */}
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* 1. Overall Daily Activity */}
          <div className="rounded-2xl border border-border/60 bg-pastel-cream/65 p-3.5 dark:bg-card/60">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <TrendingUp className="size-3.5 text-[#3B3054]" />
                Overall Activity
              </span>
              <TrendPill trend={analytics.trends.overall} />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {analytics.extremes.highestDay
                ? `Peak: ${analytics.extremes.highestDay.label} (${analytics.extremes.highestDay.total})`
                : "No logged activity yet"}
            </p>
            <div className="mt-2 h-20 w-full min-w-0">
              {!mounted ? (
                <div className="h-full w-full rounded-xl bg-muted/40" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series}>
                    <XAxis dataKey="label" hide />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #EADFD7",
                        backgroundColor: "#FFFCF6",
                        fontSize: "11px",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="total"
                      name="Events"
                      stroke="#393746"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* 2. Habit Completion Trends */}
          <div className="rounded-2xl border border-border/60 bg-pastel-pink/35 p-3.5 dark:bg-card/60">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Flame className="size-3.5 text-[#8A395B]" />
                Habit Trends
              </span>
              <TrendPill trend={analytics.trends.habits} />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {analytics.habits.rangeCompletionPercent}% rate · Streak{" "}
              {analytics.habits.bestCurrentStreak}d
            </p>
            <div className="mt-2 h-20 w-full min-w-0">
              {!mounted ? (
                <div className="h-full w-full rounded-xl bg-muted/40" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series}>
                    <XAxis dataKey="label" hide />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #EADFD7",
                        backgroundColor: "#FFFCF6",
                        fontSize: "11px",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="habits"
                      name="Habits"
                      stroke="#D86C94"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* 3. Bible Reading Activity */}
          <div className="rounded-2xl border border-border/60 bg-pastel-mint/35 p-3.5 dark:bg-card/60">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <BookOpen className="size-3.5 text-[#1F4A3A]" />
                Bible Reading
              </span>
              <TrendPill trend={analytics.trends.bible} />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {analytics.bible.totalChaptersInRange} ch in 7d ·{" "}
              {analytics.bible.booksCompleted}/66 books
            </p>
            <div className="mt-2 h-20 w-full min-w-0">
              {!mounted ? (
                <div className="h-full w-full rounded-xl bg-muted/40" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={series}>
                    <XAxis dataKey="label" hide />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #EADFD7",
                        backgroundColor: "#FFFCF6",
                        fontSize: "11px",
                      }}
                    />
                    <Bar
                      dataKey="bibleReadings"
                      name="Chapters"
                      fill="#65B891"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* 4. Prayer Activity */}
          <div className="rounded-2xl border border-border/60 bg-pastel-lavender/40 p-3.5 dark:bg-card/60">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <HeartHandshake className="size-3.5 text-[#3B3054]" />
                Prayer Activity
              </span>
              <TrendPill trend={analytics.trends.prayers} />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {analytics.prayers.dailyCheckInsInRange} check-ins ·{" "}
              {analytics.prayers.answeredRequests} answered
            </p>
            <div className="mt-2 h-20 w-full min-w-0">
              {!mounted ? (
                <div className="h-full w-full rounded-xl bg-muted/40" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={series}>
                    <XAxis dataKey="label" hide />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #EADFD7",
                        backgroundColor: "#FFFCF6",
                        fontSize: "11px",
                      }}
                    />
                    <Bar
                      dataKey="prayers"
                      name="Prayers"
                      fill="#9B7EDE"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Bottom compact bars for Tasks/Assignments, Monthly Goals, and Study/Focus Time */}
        <div className="grid gap-3.5 md:grid-cols-3">
          <div className="space-y-2 rounded-2xl border border-border/60 bg-pastel-blue/35 p-3.5 text-xs dark:bg-card/60">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <CheckCircle2 className="size-3.5 text-[#224568]" />
                Tasks &amp; Assignments
              </span>
              <TrendPill trend={analytics.trends.tasks} />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Tasks {analytics.productivity.completedTasks}/
              {analytics.productivity.totalTasks} (
              {analytics.productivity.taskCompletionPercent}%) · Assignments{" "}
              {analytics.productivity.assignmentCompletionPercent}%
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/75 dark:bg-muted">
              <div
                className="h-full rounded-full bg-[#6CA6DF] transition-all"
                style={{
                  width: `${analytics.productivity.taskCompletionPercent}%`,
                }}
              />
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-border/60 bg-pastel-peach/45 p-3.5 text-xs dark:bg-card/60">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <Target className="size-3.5 text-[#5C3A21]" />
                Monthly Goals Progress
              </span>
              <TrendPill trend={analytics.trends.goals} />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {analytics.productivity.completedGoals}/
              {analytics.productivity.totalGoals} achieved · Average{" "}
              {analytics.productivity.averageGoalProgressPercent}%
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/75 dark:bg-muted">
              <div
                className={cn(
                  "h-full rounded-full bg-[#E285A8] transition-all",
                )}
                style={{
                  width: `${analytics.productivity.averageGoalProgressPercent}%`,
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5 rounded-2xl border border-border/60 bg-pastel-cream/80 p-3.5 text-xs dark:bg-card/60">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <Clock className="size-3.5 text-foreground" />
                Study &amp; Productivity Time
              </span>
              <TrendPill trend={analytics.trends.study} />
            </div>
            <p className="font-heading text-base font-bold text-foreground">
              {analytics.study.focusTimerAvailable
                ? `${analytics.study.totalStudyHoursInRange} hrs (${analytics.study.focusMinutesInRange}m focus)`
                : "Timer not yet active"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {analytics.study.focusTimerAvailable
                ? `${analytics.study.focusSessionsCount} focus session(s) + ${analytics.study.readingMinutesInRange}m reading`
                : `0 focus sessions logged · ${analytics.study.readingMinutesInRange}m Bible reading logged`}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
