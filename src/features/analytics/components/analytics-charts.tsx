"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarDays,
  Clock,
  Droplets,
  Footprints,
  Moon,
  PieChart as PieIcon,
  Scale,
  TrendingUp,
  Trophy,
  Users,
  Utensils,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Card, CardContent } from "@/components/ui/card";
import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";
import type {
  AnalyticsHeatmapDay,
  AnalyticsReportCategory,
  AnalyticsReportSnapshot,
} from "@/features/analytics/logic";

interface AnalyticsChartsProps {
  report: AnalyticsReportSnapshot;
  category: AnalyticsReportCategory;
}

const HEATMAP_STYLES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-muted/50 text-muted-foreground border-border/50",
  1: "bg-pastel-peach text-[#5C3A21] border-[#F0C8AE]",
  2: "bg-pastel-blue text-[#224568] border-[#BCD6F2]",
  3: "bg-pastel-lavender text-[#3B3054] border-[#C9BCEE]",
  4: "bg-pastel-mint text-[#1F4A3A] border-[#9FD9C0]",
};

function CalendarHeatmapGrid({
  days,
  unitLabel,
}: {
  days: AnalyticsHeatmapDay[];
  unitLabel: "habits" | "chapters";
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {days.map((day) => (
          <div
            key={day.date}
            title={
              unitLabel === "habits"
                ? `${day.date}: ${day.completedCount}/${day.scheduledCount} habits completed`
                : `${day.date}: ${day.completedCount} chapter(s) read`
            }
            className={cn(
              "flex flex-col items-center justify-center rounded-xl border py-1.5 text-center transition-transform hover:scale-105",
              HEATMAP_STYLES[day.intensity],
            )}
          >
            <span className="text-[11px] font-semibold">{day.dayNumber}</span>
            <span className="text-[9px] opacity-80">
              {unitLabel === "habits"
                ? day.scheduledCount > 0
                  ? `${day.completedCount}/${day.scheduledCount}`
                  : "—"
                : day.completedCount > 0
                  ? `${day.completedCount} ch`
                  : "—"}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
        <span>Less</span>
        <div className="flex items-center gap-1.5">
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <span
              key={level}
              className={cn(
                "inline-block size-4 rounded-md border",
                HEATMAP_STYLES[level],
              )}
            />
          ))}
        </div>
        <span>More</span>
      </div>
    </div>
  );
}

export function AnalyticsCharts({ report, category }: AnalyticsChartsProps) {
  const mounted = useMounted();
  const series = report.charts.granularTrend;
  const showAll = category === "overview";

  const hasTrendActivity = series.some((d) => d.total > 0);
  const hasDistribution = report.charts.activityDistribution.length > 0;
  const hasComparison = report.charts.completionComparison.some(
    (c) => c.completed + c.remaining > 0,
  );
  const hasPeriodActivity = report.charts.periodComparison.some(
    (p) => p.current > 0 || p.previous > 0,
  );
  const hasBibleTrend = series.some(
    (d) => d.bibleReadings > 0 || d.readingMinutes > 0,
  );
  const hasStudyTrend = series.some(
    (d) => d.focusMinutes > 0 || d.readingMinutes > 0,
  );
  const hasSleepTrend = series.some((d) => d.sleepHours > 0);
  const hasWeightTrend = report.wellness.weightSeries.length > 0;

  const tooltipStyle = {
    borderRadius: "16px",
    border: "1px solid #EADFD7",
    backgroundColor: "#FFFCF6",
    fontSize: "12px",
  };

  return (
    <div className="space-y-5">
      {/* Row 1: Activity Trends + Current vs Previous Period Comparison */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <SectionHeader
              title="Activity Trends"
              subtitle={`${report.granularity} view across ${report.range.label.toLowerCase()}`}
              icon={<TrendingUp className="size-4" />}
              accentClassName="bg-pastel-pink text-[#5C2941]"
            />

            {!hasTrendActivity ? (
              <EmptyState
                icon={<TrendingUp className="size-4" />}
                title="No activity logged in this window"
                description="Complete a habit, finish a task, log Bible reading, or record a daily prayer check-in to visualize trends."
                className="min-h-64"
              />
            ) : !mounted ? (
              <div className="h-72 w-full rounded-2xl bg-muted/40" />
            ) : (
              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={series}
                    margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#EADFD7"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#6C6776" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#6C6776" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Line
                      type="monotone"
                      dataKey="habits"
                      name="Habits"
                      stroke="#E285A8"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="tasks"
                      name="Tasks"
                      stroke="#6CA6DF"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="bibleReadings"
                      name="Bible"
                      stroke="#65B891"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="prayers"
                      name="Prayers"
                      stroke="#9B7EDE"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <SectionHeader
              title="Current vs. Previous Period"
              subtitle={`Comparing ${report.range.startDate}..${report.range.endDate} against ${report.previousRange.startDate}..${report.previousRange.endDate}`}
              icon={<Activity className="size-4" />}
              accentClassName="bg-pastel-lavender text-[#3B3054]"
            />

            {!hasPeriodActivity ? (
              <EmptyState
                icon={<Activity className="size-4" />}
                title="No period comparison data yet"
                description="Log activities in either period to see increasing or decreasing performance comparisons."
                className="min-h-64"
              />
            ) : !mounted ? (
              <div className="h-72 w-full rounded-2xl bg-muted/40" />
            ) : (
              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.charts.periodComparison}
                    margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#EADFD7"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: "#6C6776" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#6C6776" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="current"
                      name="Current Period"
                      fill="#9B7EDE"
                      radius={[8, 8, 0, 0]}
                    />
                    <Bar
                      dataKey="previous"
                      name="Previous Period"
                      fill="#DFD6F7"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Completion Comparison Bar + Activity Distribution Donut */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <SectionHeader
              title="Completion Comparison"
              subtitle="Completed vs. remaining across Habits, Tasks, Assignments, Goals & Prayers"
              icon={<BarChart3 className="size-4" />}
              accentClassName="bg-pastel-blue text-[#224568]"
            />

            {!hasComparison ? (
              <EmptyState
                icon={<BarChart3 className="size-4" />}
                title="No comparable items yet"
                description="Create habits, tasks, assignments, or goals to compare completion rates across categories."
                className="min-h-64"
              />
            ) : !mounted ? (
              <div className="h-72 w-full rounded-2xl bg-muted/40" />
            ) : (
              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.charts.completionComparison}
                    margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#EADFD7"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: "#6C6776" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#6C6776" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="completed"
                      name="Completed"
                      fill="#7BC8A4"
                      radius={[8, 8, 0, 0]}
                    />
                    <Bar
                      dataKey="remaining"
                      name="Remaining"
                      fill="#F0B8CD"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <SectionHeader
              title="Activity Distribution"
              subtitle="Share of logged progress across areas"
              icon={<PieIcon className="size-4" />}
              accentClassName="bg-pastel-mint text-[#1F4A3A]"
            />

            {!hasDistribution ? (
              <EmptyState
                icon={<PieIcon className="size-4" />}
                title="No activity distribution yet"
                description="Once activities are recorded in this date window, their share will appear here."
                className="min-h-64"
              />
            ) : !mounted ? (
              <div className="h-72 w-full rounded-2xl bg-muted/40" />
            ) : (
              <div className="grid items-center gap-4 sm:grid-cols-[1.1fr_0.9fr]">
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={report.charts.activityDistribution}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={84}
                        paddingAngle={3}
                      >
                        {report.charts.activityDistribution.map((slice) => (
                          <Cell key={slice.name} fill={slice.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-2">
                  {report.charts.activityDistribution.map((slice) => (
                    <div
                      key={slice.name}
                      className="flex items-center justify-between rounded-2xl bg-pastel-cream/70 px-3 py-2 text-xs dark:bg-muted/40"
                    >
                      <span className="flex items-center gap-2 font-medium text-foreground">
                        <span
                          className="inline-block size-3 rounded-full"
                          style={{ backgroundColor: slice.color }}
                        />
                        {slice.name}
                      </span>
                      <span className="font-semibold text-foreground">
                        {slice.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 2b: Completion Percentage Donuts + Partner & Shared BarChart */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <SectionHeader
              title="Completion Percentage Donuts"
              subtitle="Live completion rings across Habits, Tasks, Assignments & Monthly Goals"
              icon={<PieIcon className="size-4" />}
              accentClassName="bg-pastel-pink text-[#5C2941]"
            />

            {!mounted ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-32 rounded-2xl bg-muted/40" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  {
                    label: "Habits",
                    percent: report.habits.rangeCompletionPercent,
                    color: "#E88DAE",
                    track: "#F8DFE9",
                  },
                  {
                    label: "Tasks",
                    percent: report.productivity.taskCompletionPercent,
                    color: "#6CA6DF",
                    track: "#DFECFA",
                  },
                  {
                    label: "Assignments",
                    percent: report.productivity.assignmentCompletionPercent,
                    color: "#9B7EDE",
                    track: "#E8E1FA",
                  },
                  {
                    label: "Goals",
                    percent: report.productivity.averageGoalProgressPercent,
                    color: "#65B891",
                    track: "#DDF1E8",
                  },
                ].map((ring) => {
                  const pct = Math.max(0, Math.min(100, ring.percent));
                  const donutData = [
                    { name: "Done", value: pct },
                    { name: "Remaining", value: Math.max(0, 100 - pct) },
                  ];
                  return (
                    <div
                      key={ring.label}
                      className="flex flex-col items-center justify-center rounded-2xl bg-pastel-cream/70 p-3 dark:bg-muted/40"
                    >
                      <div className="relative h-24 w-24 min-w-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={donutData}
                              dataKey="value"
                              cx="50%"
                              cy="50%"
                              startAngle={90}
                              endAngle={-270}
                              innerRadius={28}
                              outerRadius={40}
                              stroke="none"
                            >
                              <Cell fill={ring.color} />
                              <Cell fill={ring.track} />
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                          <span className="font-heading text-sm font-bold text-foreground">
                            {pct}%
                          </span>
                        </div>
                      </div>
                      <span className="mt-1 text-xs font-semibold text-foreground">
                        {ring.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <SectionHeader
              title="Profile-Wise Comparison"
              subtitle="Partner & Shared activity counts across key areas"
              icon={<Users className="size-4" />}
              accentClassName="bg-pastel-blue text-[#224568]"
            />

            {[
              report.profileSummaries.female,
              report.profileSummaries.male,
              report.profileSummaries.shared,
            ].every(
              (p) =>
                p.tasksCompleted +
                  p.habitCompletions +
                  p.bibleChaptersRead +
                  p.prayerCheckIns ===
                0,
            ) ? (
              <EmptyState
                icon={<Users className="size-4" />}
                title="No partner activity logged yet"
                description="Complete tasks, habits, Bible readings, or prayer check-ins to compare partner & shared contributions."
                className="min-h-56"
              />
            ) : !mounted ? (
              <div className="h-56 w-full rounded-2xl bg-muted/40" />
            ) : (
              <div className="h-56 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[
                      report.profileSummaries.female,
                      report.profileSummaries.male,
                      report.profileSummaries.shared,
                    ]}
                    margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#EADFD7"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#6C6776" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#6C6776" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      dataKey="habitCompletions"
                      name="Habits"
                      fill="#E88DAE"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="tasksCompleted"
                      name="Tasks"
                      fill="#6CA6DF"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="bibleChaptersRead"
                      name="Bible Ch."
                      fill="#65B891"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="prayerCheckIns"
                      name="Prayers"
                      fill="#9B7EDE"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Habit Calendar Heatmap + Bible Reading Calendar Heatmap */}
      {showAll || category === "habits" || category === "bible" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {showAll || category === "habits" ? (
            <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
              <CardContent className="space-y-4 p-5">
                <SectionHeader
                  title="Habit Calendar Heatmap"
                  subtitle={`Monthly habit consistency for ${report.habits.heatmapMonth}`}
                  icon={<CalendarDays className="size-4" />}
                  accentClassName="bg-pastel-peach text-[#5C3A21]"
                />

                {report.habits.totalActive === 0 ? (
                  <EmptyState
                    icon={<CalendarDays className="size-4" />}
                    title="No active habits yet"
                    description="Add a habit in the Habit Tracker to see your monthly completion heatmap."
                    className="min-h-64"
                  />
                ) : (
                  <CalendarHeatmapGrid
                    days={report.habits.heatmapDays}
                    unitLabel="habits"
                  />
                )}
              </CardContent>
            </Card>
          ) : null}

          {showAll || category === "bible" ? (
            <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
              <CardContent className="space-y-4 p-5">
                <SectionHeader
                  title="Bible Reading Activity Heatmap"
                  subtitle={`Daily scripture reading intensity for ${report.bible.heatmapMonth}`}
                  icon={<BookOpen className="size-4" />}
                  accentClassName="bg-pastel-mint text-[#1F4A3A]"
                />

                {report.bible.totalChaptersRead === 0 ? (
                  <EmptyState
                    icon={<BookOpen className="size-4" />}
                    title="No Bible reading logs yet"
                    description="Log completed chapters in Bible Reading to fill your monthly scripture heatmap."
                    className="min-h-64"
                  />
                ) : (
                  <CalendarHeatmapGrid
                    days={report.bible.heatmapDays}
                    unitLabel="chapters"
                  />
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {/* Row 4: Bible Reading & Study/Focus Charts */}
      {showAll || category === "bible" || category === "study" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {showAll || category === "bible" ? (
            <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
              <CardContent className="space-y-4 p-5">
                <SectionHeader
                  title="Bible Reading Volume"
                  subtitle={`Chapters read & minutes logged (${report.granularity} view)`}
                  icon={<BookOpen className="size-4" />}
                  accentClassName="bg-pastel-cream text-[#5C4B28]"
                />

                {!hasBibleTrend ? (
                  <EmptyState
                    icon={<BookOpen className="size-4" />}
                    title="No Bible chapters logged in range"
                    description="Mark chapters read in the Bible workspace to inspect daily, weekly, and monthly trends."
                    className="min-h-56"
                  />
                ) : !mounted ? (
                  <div className="h-64 w-full rounded-2xl bg-muted/40" />
                ) : (
                  <div className="h-64 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={series}
                        margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#EADFD7"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: "#6C6776" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: "#6C6776" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                        <Bar
                          dataKey="bibleReadings"
                          name="Chapters Read"
                          fill="#65B891"
                          radius={[8, 8, 0, 0]}
                        />
                        <Bar
                          dataKey="readingMinutes"
                          name="Reading Mins"
                          fill="#9CC2EC"
                          radius={[8, 8, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}

          {showAll || category === "study" ? (
            <>
              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-4 p-5">
                  <SectionHeader
                    title="Study &amp; Reading Time Trends"
                    subtitle={`Real recorded focus sessions vs Bible reading logs (${report.granularity} view)`}
                    icon={<Clock className="size-4" />}
                    accentClassName="bg-pastel-blue text-[#224568]"
                  />

                  {!hasStudyTrend ? (
                    <EmptyState
                      icon={<Clock className="size-4" />}
                      title="No study or reading minutes logged"
                      description={report.study.focusNote}
                      className="min-h-56"
                    />
                  ) : !mounted ? (
                    <div className="h-64 w-full rounded-2xl bg-muted/40" />
                  ) : (
                    <div className="h-64 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={series}
                          margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#EADFD7"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fill: "#6C6776" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: "#6C6776" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Legend wrapperStyle={{ fontSize: "12px" }} />
                          <Bar
                            dataKey="focusMinutes"
                            name="Focus Mins"
                            fill="#6CA6DF"
                            radius={[8, 8, 0, 0]}
                          />
                          <Bar
                            dataKey="readingMinutes"
                            name="Bible Reading Mins"
                            fill="#B8A6EA"
                            radius={[8, 8, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-4 p-5">
                  <SectionHeader
                    title="Activity Type Breakdown"
                    subtitle="Share of focus minutes across Study, Reading, Bible Study, Assignment & Research"
                    icon={<PieIcon className="size-4" />}
                    accentClassName="bg-pastel-peach text-[#5C3A21]"
                  />

                  {report.study.activityBreakdown.length === 0 ? (
                    <EmptyState
                      icon={<PieIcon className="size-4" />}
                      title="No focus activity breakdown yet"
                      description="Complete a focus session to view activity type breakdowns."
                      className="min-h-56"
                    />
                  ) : !mounted ? (
                    <div className="h-64 w-full rounded-2xl bg-muted/40" />
                  ) : (
                    <div className="grid items-center gap-3 sm:grid-cols-[1.05fr_0.95fr]">
                      <div className="h-56 w-full min-w-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={report.study.activityBreakdown}
                              dataKey="minutes"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              innerRadius={45}
                              outerRadius={76}
                              paddingAngle={3}
                            >
                              {report.study.activityBreakdown.map((slice) => (
                                <Cell key={slice.name} fill={slice.color} />
                              ))}
                            </Pie>
                            <Tooltip contentStyle={tooltipStyle} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="space-y-1.5 text-xs">
                        {report.study.activityBreakdown.map((slice) => (
                          <div
                            key={slice.name}
                            className="flex items-center justify-between rounded-xl bg-pastel-cream/75 px-3 py-1.5 dark:bg-muted/40"
                          >
                            <span className="flex items-center gap-2 font-medium">
                              <span
                                className="inline-block size-2.5 rounded-full"
                                style={{ backgroundColor: slice.color }}
                              />
                              {slice.name}
                            </span>
                            <span className="font-semibold">
                              {slice.minutes}m ({slice.sessions})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-4 p-5">
                  <SectionHeader
                    title="Subject-Wise Study Time"
                    subtitle="Minutes logged per subject or topic"
                    icon={<BarChart3 className="size-4" />}
                    accentClassName="bg-pastel-mint text-[#1F4A3A]"
                  />

                  {report.study.subjectBreakdown.length === 0 ? (
                    <EmptyState
                      icon={<BarChart3 className="size-4" />}
                      title="No subject focus records yet"
                      description="Save focus sessions with subjects like Java Programming or Romans 8 to see breakdowns."
                      className="min-h-56"
                    />
                  ) : !mounted ? (
                    <div className="h-60 w-full rounded-2xl bg-muted/40" />
                  ) : (
                    <div className="h-60 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={report.study.subjectBreakdown}
                          margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#EADFD7"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="subject"
                            tick={{ fontSize: 10, fill: "#6C6776" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: "#6C6776" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Bar
                            dataKey="minutes"
                            name="Minutes"
                            fill="#65B891"
                            radius={[8, 8, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
                <CardContent className="space-y-4 p-5">
                  <SectionHeader
                    title="Profile-Wise Study Comparison"
                    subtitle={`Focus minutes & completed sessions · Daily goal: ${report.study.dailyFocusGoalMinutes}m (${report.study.goalCompletionDays} day(s) met)`}
                    icon={<Users className="size-4" />}
                    accentClassName="bg-pastel-pink text-[#5C2941]"
                  />

                  {report.study.profileBreakdown.every(
                    (p) => p.focusMinutes === 0,
                  ) ? (
                    <EmptyState
                      icon={<Users className="size-4" />}
                      title="No partner study time logged yet"
                      description="Complete sessions to compare Female Partner, Male Partner, and Shared study time."
                      className="min-h-56"
                    />
                  ) : !mounted ? (
                    <div className="h-60 w-full rounded-2xl bg-muted/40" />
                  ) : (
                    <div className="h-60 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={report.study.profileBreakdown}
                          margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#EADFD7"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fill: "#6C6776" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: "#6C6776" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Bar
                            dataKey="focusMinutes"
                            name="Focus Minutes"
                            fill="#E88DAE"
                            radius={[8, 8, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          ) : null}
        </div>
      ) : null}

      {/* Row 5: Wellness & Health Interactive Graphs (Steps, Water, Sleep, Weight) + Meals & Memories */}
      {showAll || category === "wellness" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Step Activity Graph"
                subtitle={`Steps logged across ${report.granularity} view`}
                icon={<Footprints className="size-4" />}
                accentClassName="bg-pastel-mint text-[#1F4A3A]"
              />

              {!series.some((d) => d.steps > 0) ? (
                <EmptyState
                  icon={<Footprints className="size-4" />}
                  title="No step records in this window"
                  description="Log steps in the Wellness tracker to visualize daily, weekly, and monthly movement."
                  className="min-h-56"
                />
              ) : !mounted ? (
                <div className="h-60 w-full rounded-2xl bg-muted/40" />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={series}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#EADFD7"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar
                        dataKey="steps"
                        name="Steps"
                        fill="#65B891"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Water Intake Graph"
                subtitle={`Hydration in ml (${report.granularity} view)`}
                icon={<Droplets className="size-4" />}
                accentClassName="bg-pastel-blue text-[#224568]"
              />

              {!series.some((d) => d.waterMl > 0) ? (
                <EmptyState
                  icon={<Droplets className="size-4" />}
                  title="No water intake logs in range"
                  description="Record water cups in the Wellness tracker to display hydration bar comparisons."
                  className="min-h-56"
                />
              ) : !mounted ? (
                <div className="h-60 w-full rounded-2xl bg-muted/40" />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={series}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#EADFD7"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar
                        dataKey="waterMl"
                        name="Water (ml)"
                        fill="#6CA6DF"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Sleep Duration Graph"
                subtitle={`Sleep hours across ${report.granularity} view`}
                icon={<Moon className="size-4" />}
                accentClassName="bg-pastel-lavender text-[#3B3054]"
              />

              {!hasSleepTrend ? (
                <EmptyState
                  icon={<Moon className="size-4" />}
                  title="No sleep records in range"
                  description="Log sleep sessions in the Wellness tracker to view sleep duration trends."
                  className="min-h-56"
                />
              ) : !mounted ? (
                <div className="h-60 w-full rounded-2xl bg-muted/40" />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={series}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#EADFD7"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line
                        type="monotone"
                        dataKey="sleepHours"
                        name="Sleep (hrs)"
                        stroke="#9B7EDE"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Weight Trend Graph"
                subtitle="Optional body weight history from Health logs"
                icon={<Scale className="size-4" />}
                accentClassName="bg-pastel-pink text-[#5C2941]"
              />

              {!hasWeightTrend ? (
                <EmptyState
                  icon={<Scale className="size-4" />}
                  title="No weight entries in this window"
                  description="Weight tracking is optional; add entries on the Wellness page to plot weight trends."
                  className="min-h-56"
                />
              ) : !mounted ? (
                <div className="h-60 w-full rounded-2xl bg-muted/40" />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={report.wellness.weightSeries}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#EADFD7"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={["auto", "auto"]}
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line
                        type="monotone"
                        dataKey="value"
                        name={`Weight (${report.wellness.weightSeries[0]?.unit ?? "kg"})`}
                        stroke="#E285A8"
                        strokeWidth={2.5}
                        dot={{ r: 3.5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {showAll || category === "meals_memories" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Meal Logging Activity"
                subtitle={`Meals recorded across ${report.granularity} view (no calorie/nutrition math)`}
                icon={<Utensils className="size-4" />}
                accentClassName="bg-pastel-peach text-[#5C3A21]"
              />

              {!series.some((d) => d.meals > 0) ? (
                <EmptyState
                  icon={<Utensils className="size-4" />}
                  title="No meals logged in this range"
                  description="Record daily meals on the Meals page to view daily, weekly, and monthly logging trends."
                  className="min-h-56"
                />
              ) : !mounted ? (
                <div className="h-60 w-full rounded-2xl bg-muted/40" />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={series}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#EADFD7"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar
                        dataKey="meals"
                        name="Meals Logged"
                        fill="#F3B89A"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Memory Creation Trends"
                subtitle={`Saved memories across ${report.granularity} view`}
                icon={<TrendingUp className="size-4" />}
                accentClassName="bg-pastel-pink text-[#5C2941]"
              />

              {!series.some((d) => d.memories > 0) ? (
                <EmptyState
                  icon={<TrendingUp className="size-4" />}
                  title="No memories recorded in this range"
                  description="Capture daily memories to visualize increasing or decreasing memory trends."
                  className="min-h-56"
                />
              ) : !mounted ? (
                <div className="h-60 w-full rounded-2xl bg-muted/40" />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={series}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#EADFD7"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line
                        type="monotone"
                        dataKey="memories"
                        name="Memories"
                        stroke="#E285A8"
                        strokeWidth={2.5}
                        dot={{ r: 3.5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm lg:col-span-2">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Profile-Wise Meal &amp; Memory Activity"
                subtitle="Meals and memories per partner and shared activities"
                icon={<Users className="size-4" />}
                accentClassName="bg-pastel-lavender text-[#3B3054]"
              />

              {report.mealsMemories.profileBreakdown.every(
                (p) => p.meals + p.memories === 0,
              ) ? (
                <EmptyState
                  icon={<Users className="size-4" />}
                  title="No partner meal or memory activity yet"
                  description="Save meals or memories to compare partner and shared participation."
                  className="min-h-52"
                />
              ) : !mounted ? (
                <div className="h-56 w-full rounded-2xl bg-muted/40" />
              ) : (
                <div className="h-56 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.mealsMemories.profileBreakdown}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#EADFD7"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        dataKey="meals"
                        name="Meals"
                        fill="#F3B89A"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="memories"
                        name="Memories"
                        fill="#E285A8"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {showAll || category === "calendar_achievements" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Monthly Event Distribution Donut */}
          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Calendar Event Category Distribution"
                subtitle="Breakdown of scheduled items across Personal, Study, Work, Bible, Prayer, Health & Important"
                icon={<CalendarDays className="size-4" />}
                accentClassName="bg-pastel-lavender text-[#3B3054]"
              />
              {report.calendarAchievements.monthlyEventDistribution.length === 0 ? (
                <EmptyState
                  icon={<CalendarDays className="size-4" />}
                  title="No scheduled calendar events in range"
                  description="Add personal events, tasks, habits, or Bible readings to visualize category distribution."
                  className="min-h-56"
                />
              ) : !mounted ? (
                <div className="h-60 w-full rounded-2xl bg-muted/40" />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={report.calendarAchievements.monthlyEventDistribution}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {report.calendarAchievements.monthlyEventDistribution.map(
                          (entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ),
                        )}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Completed vs Pending Scheduled Activities */}
          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Completed vs Pending Scheduled Activities"
                subtitle="Module completion balance inside your selected date range"
                icon={<BarChart3 className="size-4" />}
                accentClassName="bg-pastel-mint text-[#1F4A3A]"
              />
              {report.calendarAchievements.completedVsPending.length === 0 ? (
                <EmptyState
                  icon={<BarChart3 className="size-4" />}
                  title="No scheduled activities in range"
                  description="Scheduled tasks, assignments, habits, Bible readings, and events appear here."
                  className="min-h-56"
                />
              ) : !mounted ? (
                <div className="h-60 w-full rounded-2xl bg-muted/40" />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.calendarAchievements.completedVsPending}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#EADFD7"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        dataKey="completed"
                        name="Completed"
                        fill="#65B891"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="pending"
                        name="Pending"
                        fill="#F3B89A"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Achievement Category Breakdown */}
          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Achievement Category Breakdown"
                subtitle="Unlocked vs total available badges across all 8 domains"
                icon={<Trophy className="size-4" />}
                accentClassName="bg-pastel-peach text-[#5C3A21]"
              />
              {!mounted ? (
                <div className="h-60 w-full rounded-2xl bg-muted/40" />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.calendarAchievements.achievementCategoriesBreakdown}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#EADFD7"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="category"
                        tick={{ fontSize: 10, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        dataKey="unlocked"
                        name="Unlocked"
                        fill="#B8A6EA"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="total"
                        name="Total"
                        fill="#DFECFA"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Achievement Unlock Timeline */}
          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Achievement Unlock Timeline"
                subtitle="Unlock frequency over recorded achievement dates"
                icon={<TrendingUp className="size-4" />}
                accentClassName="bg-pastel-pink text-[#5D2940]"
              />
              {report.calendarAchievements.achievementUnlockTimeline.length === 0 ? (
                <EmptyState
                  icon={<Trophy className="size-4" />}
                  title="No unlocked achievements recorded yet"
                  description="Visit the Achievements page or complete habits, tasks, prayers, or readings to unlock badges."
                  className="min-h-56"
                />
              ) : !mounted ? (
                <div className="h-60 w-full rounded-2xl bg-muted/40" />
              ) : (
                <div className="h-60 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={report.calendarAchievements.achievementUnlockTimeline}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#EADFD7"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#6C6776" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line
                        type="monotone"
                        dataKey="count"
                        name="Badges Unlocked"
                        stroke="#E285A8"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
