"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { HeartPulse, Users } from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { LoadingState } from "@/components/shared/loading-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  computeWellnessSummary,
  getWellnessLocalDateIso,
  type WellnessChartGranularity,
  type WellnessProfileFilter,
  type WellnessRangePreset,
} from "@/features/wellness/logic";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { getDatabase } from "@/lib/database/db";
import type {
  HealthLogRecord,
  ProfileRecord,
  SleepLogRecord,
  StepLogRecord,
  WaterLogRecord,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import { SleepTrackerCard } from "./sleep-tracker-card";
import { StepTrackerCard } from "./step-tracker-card";
import { WaterTrackerCard } from "./water-tracker-card";
import { WeightTrackerCard } from "./weight-tracker-card";
import { WellnessCharts } from "./wellness-charts";
import { WellnessOverviewCards } from "./wellness-overview-cards";

function subscribeNoop() {
  return () => {};
}

interface WellnessRawData {
  profiles: ProfileRecord[];
  stepLogs: StepLogRecord[];
  waterLogs: WaterLogRecord[];
  sleepLogs: SleepLogRecord[];
  healthLogs: HealthLogRecord[];
}

const EMPTY_DATA: WellnessRawData = {
  profiles: [],
  stepLogs: [],
  waterLogs: [],
  sleepLogs: [],
  healthLogs: [],
};

export function WellnessWorkspace() {
  const settings = useLocalSettings();
  const clientToday = useSyncExternalStore(
    subscribeNoop,
    () => getWellnessLocalDateIso(),
    () => "",
  );
  const todayIso = clientToday || "2026-12-26";
  const [dateOverride, setDateOverride] = useState<string | null>(null);
  const selectedDate = dateOverride ?? todayIso;
  const [rangePreset, setRangePreset] = useState<WellnessRangePreset>("7d");
  const [granularity, setGranularity] =
    useState<WellnessChartGranularity>("daily");
  const [profileFilter, setProfileFilter] =
    useState<WellnessProfileFilter>("all");

  const liveState = useLiveQuery<WellnessRawData>(
    async () => {
      const db = getDatabase();
      const [profiles, stepLogs, waterLogs, sleepLogs, healthLogs] =
        await Promise.all([
          db.profiles.toArray(),
          db.stepLogs.toArray(),
          db.waterLogs.toArray(),
          db.sleepLogs.toArray(),
          db.healthLogs.toArray(),
        ]);
      return { profiles, stepLogs, waterLogs, sleepLogs, healthLogs };
    },
    [],
    EMPTY_DATA,
  );

  const femaleName =
    liveState.data.profiles.find((p) => p.id === "female")?.displayName ??
    settings.profiles.female.displayName;
  const maleName =
    liveState.data.profiles.find((p) => p.id === "male")?.displayName ??
    settings.profiles.male.displayName;

  const summary = useMemo(
    () =>
      computeWellnessSummary({
        stepLogs: liveState.data.stepLogs,
        waterLogs: liveState.data.waterLogs,
        sleepLogs: liveState.data.sleepLogs,
        healthLogs: liveState.data.healthLogs,
        selectedDate,
        todayIso,
        viewerProfileId: settings.activeProfileId,
        profileFilter,
        rangePreset,
        granularity,
      }),
    [
      liveState.data,
      selectedDate,
      todayIso,
      settings.activeProfileId,
      profileFilter,
      rangePreset,
      granularity,
    ],
  );

  return (
    <PlannerShell selectedDate={selectedDate}>
      <div className="space-y-6">
        <SectionHeader
          title="Wellness & Health"
          subtitle="Track daily steps, water intake, sleep duration, optional body weight, and interactive wellness trends"
          icon={<HeartPulse className="size-4" />}
          accentClassName="bg-pastel-mint text-[#1F4A3A]"
        />

        {/* Interactive date, graph view & profile filter controls */}
        <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <span>Selected Date</span>
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setDateOverride(e.target.value)}
                  className="h-8 w-auto rounded-xl text-xs"
                />
              </label>

              <div className="flex gap-1">
                {(
                  [
                    { value: "7d", label: "7 Days" },
                    { value: "30d", label: "30 Days" },
                    { value: "month", label: "This Month" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRangePreset(opt.value)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      rangePreset === opt.value
                        ? "bg-[#393746] text-white dark:bg-primary dark:text-primary-foreground"
                        : "bg-muted/70 text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-1">
                {(
                  [
                    { value: "daily", label: "Daily" },
                    { value: "weekly", label: "Weekly" },
                    { value: "monthly", label: "Monthly" },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.value}
                    type="button"
                    onClick={() => setGranularity(g.value)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      granularity === g.value
                        ? "bg-pastel-mint text-[#1F4A3A] ring-1 ring-[#80C9AA]"
                        : "bg-muted/70 text-foreground",
                    )}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Users className="mr-1 size-3.5 text-muted-foreground" />
              {(
                [
                  { value: "all", label: "All Visible" },
                  { value: "female", label: femaleName },
                  { value: "male", label: maleName },
                ] as const
              ).map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setProfileFilter(p.value)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    profileFilter === p.value
                      ? "bg-pastel-pink text-[#5C2941] ring-1 ring-[#E2A5C0]"
                      : "bg-muted/70 text-foreground",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {liveState.error ? (
          <div className="rounded-3xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
            {liveState.error}
          </div>
        ) : null}

        {liveState.isLoading ? (
          <div className="space-y-4">
            <LoadingState variant="card" />
            <LoadingState variant="chart" />
          </div>
        ) : (
          <>
            <WellnessOverviewCards summary={summary} />

            <div className="grid gap-5 lg:grid-cols-2">
              <StepTrackerCard
                summary={summary}
                selectedDate={selectedDate}
                activeProfileId={settings.activeProfileId}
              />
              <WaterTrackerCard
                summary={summary}
                selectedDate={selectedDate}
                activeProfileId={settings.activeProfileId}
              />
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <SleepTrackerCard
                summary={summary}
                selectedDate={selectedDate}
                activeProfileId={settings.activeProfileId}
              />
              <WeightTrackerCard
                summary={summary}
                selectedDate={selectedDate}
                activeProfileId={settings.activeProfileId}
              />
            </div>

            <WellnessCharts summary={summary} />
          </>
        )}
      </div>
    </PlannerShell>
  );
}
