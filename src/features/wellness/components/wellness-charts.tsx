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
  Droplets,
  Footprints,
  Moon,
  PieChart as PieIcon,
  Scale,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Card, CardContent } from "@/components/ui/card";
import type { WellnessSummarySnapshot } from "@/features/wellness/logic";
import { useMounted } from "@/hooks/use-mounted";

interface WellnessChartsProps {
  summary: WellnessSummarySnapshot;
}

export function WellnessCharts({ summary }: WellnessChartsProps) {
  const mounted = useMounted();
  const series = summary.charts.series;
  const hasSteps = series.some((d) => d.steps > 0);
  const hasWater = series.some((d) => d.waterMl > 0);
  const hasSleep = series.some((d) => d.sleepHours > 0);
  const hasWeight = summary.weight.trendPoints.length > 0;

  const tooltipStyle = {
    borderRadius: "16px",
    border: "1px solid #EADFD7",
    backgroundColor: "#FFFCF6",
    fontSize: "12px",
  };

  return (
    <div className="space-y-5">
      {/* Row 1: Daily/Weekly/Monthly Step Trends + Water Intake & Goal Completion */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <SectionHeader
              title="Step Activity Trends"
              subtitle={`${summary.granularity} steps vs. goal (${summary.range.label.toLowerCase()})`}
              icon={<Footprints className="size-4" />}
              accentClassName="bg-pastel-mint text-[#1F4A3A]"
            />

            {!hasSteps ? (
              <EmptyState
                icon={<Footprints className="size-4" />}
                title="No step activity in this range"
                description="Log daily steps in the Step Tracker to view daily, weekly, and monthly step charts."
                className="min-h-64"
              />
            ) : !mounted ? (
              <div className="h-64 w-full rounded-2xl bg-muted/40" />
            ) : (
              <div className="h-64 w-full min-w-0">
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
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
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
              title="Water Intake Trends"
              subtitle={`${summary.granularity} hydration in milliliters`}
              icon={<Droplets className="size-4" />}
              accentClassName="bg-pastel-blue text-[#224568]"
            />

            {!hasWater ? (
              <EmptyState
                icon={<Droplets className="size-4" />}
                title="No water logs in this range"
                description="Use a quick-add cup or custom water entry to visualize daily hydration progress."
                className="min-h-64"
              />
            ) : !mounted ? (
              <div className="h-64 w-full rounded-2xl bg-muted/40" />
            ) : (
              <div className="h-64 w-full min-w-0">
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
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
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
      </div>

      {/* Row 2: Sleep Duration Consistency + Body Weight History */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
          <CardContent className="space-y-4 p-5">
            <SectionHeader
              title="Sleep Duration & Consistency"
              subtitle={`Logged hours per period · Consistency ${summary.sleep.consistencyPercent}%`}
              icon={<Moon className="size-4" />}
              accentClassName="bg-pastel-lavender text-[#3B3054]"
            />

            {!hasSleep ? (
              <EmptyState
                icon={<Moon className="size-4" />}
                title="No sleep records in this range"
                description="Log bedtime and wake-up time to view sleep consistency line charts."
                className="min-h-64"
              />
            ) : !mounted ? (
              <div className="h-64 w-full rounded-2xl bg-muted/40" />
            ) : (
              <div className="h-64 w-full min-w-0">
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
                      tick={{ fontSize: 11, fill: "#6C6776" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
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
              title="Weight Trend Graph (Optional)"
              subtitle="Historical weight trend across recorded entries"
              icon={<Scale className="size-4" />}
              accentClassName="bg-pastel-pink text-[#5C2941]"
            />

            {!hasWeight ? (
              <EmptyState
                icon={<Scale className="size-4" />}
                title="No weight entries in this window"
                description="Weight tracking is optional; add entries anytime to see weight trend lines."
                className="min-h-64"
              />
            ) : !mounted ? (
              <div className="h-64 w-full rounded-2xl bg-muted/40" />
            ) : (
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={summary.weight.trendPoints}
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
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Line
                      type="monotone"
                      dataKey="weight"
                      name={`Weight (${summary.weight.latestRecord?.unit ?? "kg"})`}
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

      {/* Row 3: Goal Completion Donuts & Daily Activity Extremes */}
      <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
        <CardContent className="space-y-4 p-5">
          <SectionHeader
            title="Wellness Goal Completion Donuts & Activity Extremes"
            subtitle="Selected day completion rings and peak/lowest step activity"
            icon={<PieIcon className="size-4" />}
            accentClassName="bg-pastel-peach text-[#5C3A21]"
          />

          <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            {!mounted ? (
              <div className="grid grid-cols-3 gap-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-32 rounded-2xl bg-muted/40" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {summary.charts.completionDonuts.map((ring) => {
                  const pct = Math.max(0, Math.min(100, ring.percent));
                  const data = [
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
                              data={data}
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

            <div className="flex flex-col justify-center gap-2.5 text-xs">
              <div className="flex items-center justify-between rounded-2xl bg-pastel-mint/45 px-4 py-3 dark:bg-muted/40">
                <span className="flex items-center gap-2 font-medium text-muted-foreground">
                  <Activity className="size-4 text-[#1F4A3A]" />
                  Highest Step Day
                </span>
                <span className="font-semibold text-foreground">
                  {summary.steps.highestDay
                    ? `${summary.steps.highestDay.label} (${summary.steps.highestDay.steps.toLocaleString()})`
                    : "None logged"}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-2xl bg-pastel-peach/50 px-4 py-3 dark:bg-muted/40">
                <span className="flex items-center gap-2 font-medium text-muted-foreground">
                  <Activity className="size-4 text-[#5C3A21]" />
                  Lowest Step Day
                </span>
                <span className="font-semibold text-foreground">
                  {summary.steps.lowestDay
                    ? `${summary.steps.lowestDay.label} (${summary.steps.lowestDay.steps.toLocaleString()})`
                    : "None logged"}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
