"use client";

import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Droplets,
  Footprints,
  Minus,
  Moon,
  Scale,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type {
  WellnessSummarySnapshot,
  WellnessTrendDirection,
} from "@/features/wellness/logic";
import { cn } from "@/lib/utils";

interface WellnessOverviewCardsProps {
  summary: WellnessSummarySnapshot;
}

function TrendPill({
  direction,
  percentChange,
}: {
  direction: WellnessTrendDirection;
  percentChange: number;
}) {
  const sign = percentChange > 0 ? "+" : "";
  if (direction === "increasing") {
    return (
      <Badge className="rounded-full bg-pastel-mint px-2 py-0.5 text-[10px] font-semibold text-[#1F4A3A]">
        <ArrowUpRight className="mr-0.5 size-3" />
        {sign}
        {percentChange}%
      </Badge>
    );
  }
  if (direction === "decreasing") {
    return (
      <Badge className="rounded-full bg-pastel-pink px-2 py-0.5 text-[10px] font-semibold text-[#6B2532]">
        <ArrowDownRight className="mr-0.5 size-3" />
        {percentChange}%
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

export function WellnessOverviewCards({ summary }: WellnessOverviewCardsProps) {
  const latestWeight = summary.weight.latestRecord;

  return (
    <div className="space-y-3">
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="rounded-3xl border border-border/60 bg-pastel-mint/55 shadow-sm dark:bg-card">
          <CardContent className="space-y-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Today&apos;s Steps
              </span>
              <span className="inline-flex size-8 items-center justify-center rounded-2xl bg-white/80 text-[#1F4A3A] dark:bg-muted">
                <Footprints className="size-4" />
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-heading text-2xl font-bold text-foreground">
                {summary.steps.todaySteps.toLocaleString()}
              </p>
              <TrendPill
                direction={summary.steps.trend.direction}
                percentChange={summary.steps.trend.percentChange}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Goal {summary.steps.todayGoal.toLocaleString()} ({summary.steps.todayPercent}%) ·
              Wk avg {summary.steps.weeklyAverageSteps.toLocaleString()}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/60 bg-pastel-blue/55 shadow-sm dark:bg-card">
          <CardContent className="space-y-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Water Intake
              </span>
              <span className="inline-flex size-8 items-center justify-center rounded-2xl bg-white/80 text-[#224568] dark:bg-muted">
                <Droplets className="size-4" />
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-heading text-2xl font-bold text-foreground">
                {summary.water.todayMl.toLocaleString()} ml
              </p>
              <TrendPill
                direction={summary.water.trend.direction}
                percentChange={summary.water.trend.percentChange}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {summary.water.remainingMl.toLocaleString()} ml left ·{" "}
              {summary.water.todayPercent}% of {summary.water.todayGoalMl} ml
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/60 bg-pastel-lavender/60 shadow-sm dark:bg-card">
          <CardContent className="space-y-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Sleep Duration
              </span>
              <span className="inline-flex size-8 items-center justify-center rounded-2xl bg-white/80 text-[#3B3054] dark:bg-muted">
                <Moon className="size-4" />
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-heading text-2xl font-bold text-foreground">
                {summary.sleep.todayHours > 0
                  ? `${summary.sleep.todayHours} hrs`
                  : summary.sleep.latestRecord
                    ? `${summary.sleep.latestRecord.hours} hrs`
                    : "Not logged"}
              </p>
              <TrendPill
                direction={summary.sleep.trend.direction}
                percentChange={summary.sleep.trend.percentChange}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Wk avg {summary.sleep.weeklyAverageHours}h · Mo avg{" "}
              {summary.sleep.monthlyAverageHours}h
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/60 bg-pastel-pink/55 shadow-sm dark:bg-card">
          <CardContent className="space-y-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Latest Weight
              </span>
              <span className="inline-flex size-8 items-center justify-center rounded-2xl bg-white/80 text-[#5C2941] dark:bg-muted">
                <Scale className="size-4" />
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-heading text-2xl font-bold text-foreground">
                {latestWeight
                  ? `${latestWeight.value} ${latestWeight.unit}`
                  : "Optional"}
              </p>
              {summary.weight.delta !== null ? (
                <TrendPill
                  direction={summary.weight.direction}
                  percentChange={summary.weight.percentChange}
                />
              ) : null}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {latestWeight
                ? summary.weight.delta !== null
                  ? `${summary.weight.delta > 0 ? "+" : ""}${summary.weight.delta} ${latestWeight.unit} vs previous`
                  : `Recorded ${latestWeight.date.slice(0, 10)}`
                : "No weight entries yet"}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/60 bg-pastel-peach/60 shadow-sm dark:bg-card">
          <CardContent className="space-y-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Daily Wellness
              </span>
              <span className="inline-flex size-8 items-center justify-center rounded-2xl bg-white/80 text-[#5C3A21] dark:bg-muted">
                <Activity className="size-4" />
              </span>
            </div>
            <p className="font-heading text-2xl font-bold text-foreground">
              {summary.overall.dailyWellnessPercent}%
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/75 dark:bg-muted">
              <div
                className={cn(
                  "h-full rounded-full bg-[#65B891] transition-all duration-300",
                )}
                style={{ width: `${summary.overall.dailyWellnessPercent}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {summary.overall.completedDomainsToday}/3 daily targets met
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
