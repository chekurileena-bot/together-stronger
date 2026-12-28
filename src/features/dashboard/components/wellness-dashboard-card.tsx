"use client";

import Link from "next/link";
import {
  ArrowRight,
  Droplets,
  Footprints,
  HeartPulse,
  Moon,
  Scale,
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
import type { WellnessSummarySnapshot } from "@/features/wellness/logic";
import { useMounted } from "@/hooks/use-mounted";

interface WellnessDashboardCardProps {
  wellness: WellnessSummarySnapshot;
}

export function WellnessDashboardCard({ wellness }: WellnessDashboardCardProps) {
  const mounted = useMounted();
  const series = wellness.charts.series;
  const latestWeight = wellness.weight.latestRecord;

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-4 p-5 sm:p-6">
        <SectionHeader
          title="Wellness Overview"
          subtitle="Today's steps, water intake, sleep duration, weight & compact activity graphs"
          icon={<HeartPulse className="size-4" />}
          accentClassName="bg-pastel-mint text-[#1F4A3A]"
          action={
            <div className="flex items-center gap-2">
              <Badge className="rounded-full bg-pastel-peach px-3 py-1 text-xs font-semibold text-[#5C3A21]">
                Daily wellness {wellness.overall.dailyWellnessPercent}%
              </Badge>
              <Link
                href="/wellness"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#393746] px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition-opacity hover:opacity-90 dark:bg-primary dark:text-primary-foreground"
              >
                View Wellness
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          }
        />

        {/* Compact KPI tiles */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-pastel-mint/45 p-3.5 text-xs dark:bg-muted/40">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Today&apos;s Steps</span>
              <Footprints className="size-3.5 text-[#1F4A3A]" />
            </div>
            <p className="mt-1 font-heading text-xl font-bold text-foreground">
              {wellness.steps.todaySteps.toLocaleString()}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Goal {wellness.steps.todayGoal.toLocaleString()} ({wellness.steps.todayPercent}%)
            </p>
          </div>

          <div className="rounded-2xl bg-pastel-blue/45 p-3.5 text-xs dark:bg-muted/40">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Water Intake</span>
              <Droplets className="size-3.5 text-[#224568]" />
            </div>
            <p className="mt-1 font-heading text-xl font-bold text-foreground">
              {wellness.water.todayMl.toLocaleString()} ml
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/75 dark:bg-muted">
              <div
                className="h-full rounded-full bg-[#6CA6DF]"
                style={{ width: `${wellness.water.todayPercent}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-pastel-lavender/50 p-3.5 text-xs dark:bg-muted/40">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Last Sleep</span>
              <Moon className="size-3.5 text-[#3B3054]" />
            </div>
            <p className="mt-1 font-heading text-xl font-bold text-foreground">
              {wellness.sleep.todayHours > 0
                ? `${wellness.sleep.todayHours} hrs`
                : wellness.sleep.latestRecord
                  ? `${wellness.sleep.latestRecord.hours} hrs`
                  : "Not logged"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              7-day avg {wellness.sleep.weeklyAverageHours} hrs
            </p>
          </div>

          <div className="rounded-2xl bg-pastel-pink/45 p-3.5 text-xs dark:bg-muted/40">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Latest Weight</span>
              <Scale className="size-3.5 text-[#5C2941]" />
            </div>
            <p className="mt-1 font-heading text-xl font-bold text-foreground">
              {latestWeight
                ? `${latestWeight.value} ${latestWeight.unit}`
                : "Optional"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {latestWeight
                ? wellness.weight.delta !== null
                  ? `${wellness.weight.delta > 0 ? "+" : ""}${wellness.weight.delta} ${latestWeight.unit} vs prev`
                  : latestWeight.date.slice(0, 10)
                : "No entries logged"}
            </p>
          </div>
        </div>

        {/* Compact 7-day wellness mini graphs */}
        <div className="grid gap-3.5 md:grid-cols-2">
          <div className="rounded-2xl border border-border/60 bg-pastel-cream/65 p-3.5 dark:bg-card/60">
            <p className="text-xs font-semibold text-foreground">
              7-Day Steps &amp; Water
            </p>
            <div className="mt-2 h-24 w-full min-w-0">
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
                      dataKey="steps"
                      name="Steps"
                      fill="#65B891"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-border/60 bg-pastel-lavender/35 p-3.5 dark:bg-card/60">
            <p className="text-xs font-semibold text-foreground">
              7-Day Sleep Consistency (hrs)
            </p>
            <div className="mt-2 h-24 w-full min-w-0">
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
                      dataKey="sleepHours"
                      name="Sleep (hrs)"
                      stroke="#9B7EDE"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
