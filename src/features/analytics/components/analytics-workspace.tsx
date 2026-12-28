"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { BarChart3 } from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { LoadingState } from "@/components/shared/loading-state";
import { SectionHeader } from "@/components/shared/section-header";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { getDatabase } from "@/lib/database/db";
import type { BibleChapterRecord } from "@/lib/database/schema";
import {
  computeAnalyticsReport,
  getAnalyticsLocalDateIso,
  type AnalyticsDatasetInput,
  type AnalyticsFilters,
} from "@/features/analytics/logic";
import { AnalyticsCharts } from "./analytics-charts";
import { AnalyticsFilterBar } from "./analytics-filter-bar";
import { AnalyticsSections } from "./analytics-sections";

function subscribeNoop() {
  return () => {};
}

function getClientTodaySnapshot(): string {
  return getAnalyticsLocalDateIso();
}

function getServerTodaySnapshot(): string {
  return "";
}

const EMPTY_DATASET: AnalyticsDatasetInput = {
  profiles: [],
  habits: [],
  habitLogs: [],
  tasks: [],
  assignments: [],
  goals: [],
  bibleReadings: [],
  bibleTranslations: [],
  bibleChapters: [],
  bibleVerseAnnotations: [],
  savedVerses: [],
  bibleNotes: [],
  prayerRequests: [],
  prayerUpdates: [],
  prayerLogs: [],
  prayerJournalEntries: [],
  focusSessions: [],
  stepLogs: [],
  waterLogs: [],
  sleepLogs: [],
  healthLogs: [],
  meals: [],
  memories: [],
  journalEntries: [],
  calendarEvents: [],
  achievements: [],
};

export function AnalyticsWorkspace() {
  const settings = useLocalSettings();
  const clientToday = useSyncExternalStore(
    subscribeNoop,
    getClientTodaySnapshot,
    getServerTodaySnapshot,
  );
  const todayIso = clientToday || "2026-12-26";

  const [filters, setFilters] = useState<AnalyticsFilters>({
    preset: "last_7_days",
    profileScope: "all",
    reportCategory: "overview",
    granularity: "daily",
  });

  const liveState = useLiveQuery<AnalyticsDatasetInput>(
    async () => {
      const db = getDatabase();
      const [
        profiles,
        habits,
        habitLogs,
        tasks,
        assignments,
        goals,
        bibleReadings,
        bibleTranslations,
        webChapterCount,
        bibleVerseAnnotations,
        savedVerses,
        bibleNotes,
        prayerRequests,
        prayerUpdates,
        prayerLogs,
        prayerJournalEntries,
        focusSessions,
        stepLogs,
        waterLogs,
        sleepLogs,
        healthLogs,
        meals,
        memories,
        journalEntries,
        calendarEvents,
        achievements,
      ] = await Promise.all([
        db.profiles.toArray(),
        db.habits.toArray(),
        db.habitLogs.toArray(),
        db.tasks.toArray(),
        db.assignments.toArray(),
        db.goals.toArray(),
        db.bibleReadings.toArray(),
        db.bibleTranslations.toArray(),
        // Count WEB chapters via indexed query so we never hydrate 1,189 large verse payloads into React state.
        db.bibleChapters.where("translationCode").equals("WEB").count(),
        db.bibleVerseAnnotations.toArray(),
        db.savedVerses.toArray(),
        db.bibleNotes.toArray(),
        db.prayerRequests.toArray(),
        db.prayerUpdates.toArray(),
        db.prayerLogs.toArray(),
        db.prayerJournalEntries.toArray(),
        db.focusSessions.toArray(),
        db.stepLogs.toArray(),
        db.waterLogs.toArray(),
        db.sleepLogs.toArray(),
        db.healthLogs.toArray(),
        db.meals.toArray(),
        db.memories.toArray(),
        db.journalEntries.toArray(),
        db.calendarEvents.toArray(),
        db.achievements.toArray(),
      ]);

      const bibleChapters = Array.from(
        { length: webChapterCount },
        (_, i) => ({ translationCode: "WEB", id: String(i) }) as BibleChapterRecord,
      );

      return {
        profiles,
        habits,
        habitLogs,
        tasks,
        assignments,
        goals,
        bibleReadings,
        bibleTranslations,
        bibleChapters,
        bibleVerseAnnotations,
        savedVerses,
        bibleNotes,
        prayerRequests,
        prayerUpdates,
        prayerLogs,
        prayerJournalEntries,
        focusSessions,
        stepLogs,
        waterLogs,
        sleepLogs,
        healthLogs,
        meals,
        memories,
        journalEntries,
        calendarEvents,
        achievements,
      };
    },
    [],
    EMPTY_DATASET,
  );

  const report = useMemo(
    () =>
      computeAnalyticsReport(
        liveState.data,
        {
          ...filters,
          dailyFocusGoalMinutes: settings.dailyFocusGoalMinutes ?? 120,
        },
        todayIso,
        settings.activeProfileId,
      ),
    [
      liveState.data,
      filters,
      todayIso,
      settings.activeProfileId,
      settings.dailyFocusGoalMinutes,
    ],
  );

  return (
    <PlannerShell selectedDate={todayIso}>
      <div className="space-y-6">
        <SectionHeader
          title="Visual Analytics"
          subtitle="Interactive daily, weekly & monthly graphs, progress trends, heatmaps & partner comparisons from IndexedDB"
          icon={<BarChart3 className="size-4" />}
          accentClassName="bg-pastel-lavender text-[#3B3054]"
        />

        <AnalyticsFilterBar
          filters={filters}
          range={report.range}
          previousRange={report.previousRange}
          femaleName={report.femaleName}
          maleName={report.maleName}
          onChange={setFilters}
        />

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
            <AnalyticsSections
              report={report}
              category={filters.reportCategory}
            />
            <AnalyticsCharts
              report={report}
              category={filters.reportCategory}
            />
          </>
        )}
      </div>
    </PlannerShell>
  );
}
