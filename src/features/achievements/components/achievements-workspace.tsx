"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Award,
  BookOpen,
  CalendarHeart,
  CheckCircle2,
  Clock,
  Flame,
  Heart,
  Lock,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { LoadingState } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { getDatabase } from "@/lib/database/db";
import type { ProfileId } from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import { getCalendarLocalDateIso } from "../../calendar/logic";
import {
  ACHIEVEMENT_CATEGORIES,
  computeMilestonesAndStreaks,
  evaluateAchievementsForProfile,
  syncAchievementsForProfile,
  type AchievementCategory,
  type AchievementSourceData,
} from "../logic";

const emptySubscribe = () => () => {};

const EMPTY_ACHIEVEMENT_DATA: AchievementSourceData = {
  habits: [],
  habitLogs: [],
  tasks: [],
  assignments: [],
  goals: [],
  bibleReadings: [],
  bibleNotes: [],
  savedVerses: [],
  prayerRequests: [],
  prayerLogs: [],
  prayerJournalEntries: [],
  focusSessions: [],
  stepLogs: [],
  waterLogs: [],
  sleepLogs: [],
  memories: [],
  meals: [],
  journalEntries: [],
  gratitudeEntries: [],
  calendarEvents: [],
  achievements: [],
};

function getCategoryStyle(category: AchievementCategory): {
  bg: string;
  pill: string;
} {
  switch (category) {
    case "Habits":
      return { bg: "bg-pastel-mint/70", pill: "bg-pastel-mint text-[#224737]" };
    case "Productivity":
      return { bg: "bg-pastel-blue/70", pill: "bg-pastel-blue text-[#263F59]" };
    case "Bible Reading":
      return {
        bg: "bg-pastel-lavender/75",
        pill: "bg-pastel-lavender text-[#3B3054]",
      };
    case "Prayer":
      return { bg: "bg-pastel-pink/75", pill: "bg-pastel-pink text-[#5D2940]" };
    case "Goals":
      return {
        bg: "bg-pastel-peach/75",
        pill: "bg-pastel-peach text-[#5C3A21]",
      };
    case "Wellness":
      return { bg: "bg-pastel-mint/60", pill: "bg-pastel-mint text-[#224737]" };
    case "Personal Growth":
      return {
        bg: "bg-pastel-cream/85",
        pill: "bg-pastel-cream text-[#4B3F28]",
      };
    case "Memories":
      return { bg: "bg-pastel-pink/65", pill: "bg-pastel-pink text-[#5D2940]" };
  }
}

export function AchievementsWorkspace() {
  const settings = useLocalSettings();
  const todayIso = useSyncExternalStore(
    emptySubscribe,
    () => getCalendarLocalDateIso(),
    () => "2026-01-01",
  );

  const [selectedProfile, setSelectedProfile] = useState<ProfileId | null>(
    null,
  );
  const viewingProfileId = selectedProfile ?? settings.activeProfileId;

  const [categoryFilter, setCategoryFilter] = useState<
    "all" | AchievementCategory
  >("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "unlocked" | "locked"
  >("all");
  const [syncing, setSyncing] = useState(false);

  const { data: sourceData, isLoading } = useLiveQuery(
    async () => {
      const db = getDatabase();
      const [
        habits,
        habitLogs,
        tasks,
        assignments,
        goals,
        bibleReadings,
        bibleNotes,
        savedVerses,
        prayerRequests,
        prayerLogs,
        prayerJournalEntries,
        focusSessions,
        stepLogs,
        waterLogs,
        sleepLogs,
        memories,
        meals,
        journalEntries,
        gratitudeEntries,
        calendarEvents,
        achievements,
      ] = await Promise.all([
        db.habits.toArray(),
        db.habitLogs.toArray(),
        db.tasks.toArray(),
        db.assignments.toArray(),
        db.goals.toArray(),
        db.bibleReadings.toArray(),
        db.bibleNotes.toArray(),
        db.savedVerses.toArray(),
        db.prayerRequests.toArray(),
        db.prayerLogs.toArray(),
        db.prayerJournalEntries.toArray(),
        db.focusSessions.toArray(),
        db.stepLogs.toArray(),
        db.waterLogs.toArray(),
        db.sleepLogs.toArray(),
        db.memories.toArray(),
        db.meals.toArray(),
        db.journalEntries.toArray(),
        db.gratitudeEntries.toArray(),
        db.calendarEvents.toArray(),
        db.achievements.toArray(),
      ]);

      return {
        habits,
        habitLogs,
        tasks,
        assignments,
        goals,
        bibleReadings,
        bibleNotes,
        savedVerses,
        prayerRequests,
        prayerLogs,
        prayerJournalEntries,
        focusSessions,
        stepLogs,
        waterLogs,
        sleepLogs,
        memories,
        meals,
        journalEntries,
        gratitudeEntries,
        calendarEvents,
        achievements,
      };
    },
    [],
    EMPTY_ACHIEVEMENT_DATA,
  );

  // Sync earned achievements automatically into IndexedDB when source counts change
  useEffect(() => {
    if (isLoading) return;
    let active = true;
    const db = getDatabase();
    void syncAchievementsForProfile(db, viewingProfileId, todayIso).catch(
      () => {
        // Ignore transient cleanup issues during unmount
      },
    );
    return () => {
      active = false;
      void active;
    };
  }, [
    isLoading,
    viewingProfileId,
    todayIso,
    sourceData.habitLogs.length,
    sourceData.tasks.length,
    sourceData.assignments.length,
    sourceData.goals.length,
    sourceData.bibleReadings.length,
    sourceData.bibleNotes.length,
    sourceData.savedVerses.length,
    sourceData.prayerRequests.length,
    sourceData.prayerLogs.length,
    sourceData.prayerJournalEntries.length,
    sourceData.focusSessions.length,
    sourceData.stepLogs.length,
    sourceData.waterLogs.length,
    sourceData.sleepLogs.length,
    sourceData.memories.length,
    sourceData.meals.length,
    sourceData.journalEntries.length,
    sourceData.gratitudeEntries.length,
    sourceData.calendarEvents.length,
  ]);

  const evaluated = useMemo(
    () =>
      evaluateAchievementsForProfile(sourceData, viewingProfileId, todayIso),
    [sourceData, viewingProfileId, todayIso],
  );

  const milestonesAndStreaks = useMemo(
    () => computeMilestonesAndStreaks(sourceData, viewingProfileId, todayIso),
    [sourceData, viewingProfileId, todayIso],
  );

  const unlockedList = useMemo(
    () =>
      evaluated
        .filter((e) => e.unlocked)
        .sort((a, b) =>
          (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? ""),
        ),
    [evaluated],
  );

  const filteredAchievements = useMemo(
    () =>
      evaluated.filter((item) => {
        if (
          categoryFilter !== "all" &&
          item.definition.category !== categoryFilter
        ) {
          return false;
        }
        if (statusFilter === "unlocked" && !item.unlocked) return false;
        if (statusFilter === "locked" && item.unlocked) return false;
        return true;
      }),
    [evaluated, categoryFilter, statusFilter],
  );

  const completionPercent =
    evaluated.length > 0
      ? Math.round((unlockedList.length / evaluated.length) * 100)
      : 0;

  async function handleRefreshBadges() {
    setSyncing(true);
    try {
      const db = getDatabase();
      await syncAchievementsForProfile(db, viewingProfileId, todayIso);
    } finally {
      setSyncing(false);
    }
  }

  return (
    <PlannerShell className="gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-pastel-peach text-[#5C3A21] shadow-[var(--shadow-soft)]">
            <Trophy className="size-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
                Achievements &amp; Milestones
              </h1>
              <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
                {unlockedList.length} / {evaluated.length} Unlocked
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Automatic badges, progress toward upcoming milestones, and live
              consistency streaks from your IndexedDB records.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-2xl border border-border bg-white/85 p-1 dark:bg-card">
            {(["female", "male"] as const).map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={() => setSelectedProfile(pid)}
                className={cn(
                  "rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
                  viewingProfileId === pid
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {settings.profiles[pid].displayName}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleRefreshBadges()}
            disabled={syncing}
          >
            <Sparkles className="mr-1.5 size-4" />
            {syncing ? "Checking..." : "Check Progress"}
          </Button>
        </div>
      </header>

      {isLoading ? (
        <LoadingState variant="card" />
      ) : (
        <>
          {/* Summary Stats & Streaks */}
          <section
            aria-label="Achievement and streak overview"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div className="rounded-3xl border border-border/80 bg-pastel-peach/65 p-4 shadow-[var(--shadow-soft)] dark:bg-card/85">
              <div className="flex items-center justify-between text-xs font-medium text-[#5C3A21] dark:text-muted-foreground">
                <span>Unlocked Badges</span>
                <Award className="size-4" />
              </div>
              <p className="mt-2 font-heading text-2xl font-bold text-foreground">
                {unlockedList.length}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  / {evaluated.length}
                </span>
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/75 dark:bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${completionPercent}%` }}
                />
              </div>
            </div>

            <div className="rounded-3xl border border-border/80 bg-pastel-mint/65 p-4 shadow-[var(--shadow-soft)] dark:bg-card/85">
              <div className="flex items-center justify-between text-xs font-medium text-[#224737] dark:text-muted-foreground">
                <span>Best Habit Streak</span>
                <Flame className="size-4" />
              </div>
              <p className="mt-2 font-heading text-2xl font-bold text-foreground">
                {milestonesAndStreaks.bestHabitCurrentStreak}d
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Longest: {milestonesAndStreaks.bestHabitLongestStreak}d
              </p>
            </div>

            <div className="rounded-3xl border border-border/80 bg-pastel-lavender/65 p-4 shadow-[var(--shadow-soft)] dark:bg-card/85">
              <div className="flex items-center justify-between text-xs font-medium text-[#3B3054] dark:text-muted-foreground">
                <span>Bible Streak</span>
                <BookOpen className="size-4" />
              </div>
              <p className="mt-2 font-heading text-2xl font-bold text-foreground">
                {milestonesAndStreaks.bibleReadingStreak}d
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Consecutive reading days
              </p>
            </div>

            <div className="rounded-3xl border border-border/80 bg-pastel-pink/65 p-4 shadow-[var(--shadow-soft)] dark:bg-card/85">
              <div className="flex items-center justify-between text-xs font-medium text-[#5D2940] dark:text-muted-foreground">
                <span>Prayer Streak</span>
                <Heart className="size-4" />
              </div>
              <p className="mt-2 font-heading text-2xl font-bold text-foreground">
                {milestonesAndStreaks.prayerCurrentStreak}d
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Longest: {milestonesAndStreaks.prayerLongestStreak}d
              </p>
            </div>

            <div className="rounded-3xl border border-border/80 bg-pastel-blue/65 p-4 shadow-[var(--shadow-soft)] dark:bg-card/85">
              <div className="flex items-center justify-between text-xs font-medium text-[#263F59] dark:text-muted-foreground">
                <span>Milestones &amp; Focus</span>
                <Target className="size-4" />
              </div>
              <p className="mt-2 font-heading text-2xl font-bold text-foreground">
                {milestonesAndStreaks.goalMilestonesReached} /{" "}
                {milestonesAndStreaks.goalMilestonesTotal}
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="size-3" />
                {milestonesAndStreaks.totalFocusHours}h focused
              </p>
            </div>
          </section>

          {/* Recently Unlocked Strip */}
          {unlockedList.length > 0 ? (
            <section
              aria-label="Recently unlocked achievements"
              className="rounded-3xl border border-border/80 bg-white/85 p-4 shadow-[var(--shadow-soft)] dark:bg-card/85"
            >
              <div className="mb-3 flex items-center gap-2">
                <Sparkles className="size-4 text-primary" />
                <h2 className="font-heading text-base font-semibold text-foreground">
                  Recently Unlocked
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {unlockedList.slice(0, 4).map((item) => {
                  const style = getCategoryStyle(item.definition.category);
                  return (
                    <div
                      key={item.recordId}
                      className={cn(
                        "rounded-2xl border border-border/60 p-3",
                        style.bg,
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge className={cn("rounded-full text-[10px]", style.pill)}>
                          {item.definition.category}
                        </Badge>
                        <CheckCircle2 className="size-4 text-[#224737]" />
                      </div>
                      <p className="mt-2 font-heading text-sm font-semibold text-foreground">
                        {item.definition.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {item.unlockedAt
                          ? `Unlocked ${item.unlockedAt.slice(0, 10)}`
                          : "Ready & earned"}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Filters */}
          <section
            aria-label="Filter achievements"
            className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border/80 bg-white/85 p-4 shadow-[var(--shadow-soft)] dark:bg-card/85"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter("all")}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold transition-all",
                  categoryFilter === "all"
                    ? "bg-primary text-primary-foreground"
                    : "bg-pastel-cream text-foreground hover:bg-pastel-lavender/60 dark:bg-muted",
                )}
              >
                All Categories
              </button>
              {ACHIEVEMENT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold transition-all",
                    categoryFilter === cat
                      ? "bg-primary text-primary-foreground"
                      : "bg-pastel-cream text-foreground hover:bg-pastel-lavender/60 dark:bg-muted",
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-2xl border border-border bg-pastel-cream/70 p-1 dark:bg-muted/40">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "unlocked", label: "Unlocked" },
                  { id: "locked", label: "In Progress" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={cn(
                    "rounded-xl px-3 py-1 text-xs font-semibold transition-all",
                    statusFilter === opt.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Achievement Grid */}
          <section
            aria-label="Achievement badges"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {filteredAchievements.map((item) => {
              const style = getCategoryStyle(item.definition.category);
              return (
                <article
                  key={item.recordId}
                  className={cn(
                    "flex flex-col justify-between rounded-3xl border p-4 shadow-[var(--shadow-soft)] transition-all",
                    item.unlocked
                      ? cn("border-border/80", style.bg)
                      : "border-border/70 bg-white/85 opacity-95 dark:bg-card/85",
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Badge
                        className={cn("rounded-full text-[11px]", style.pill)}
                      >
                        {item.definition.category}
                      </Badge>
                      {item.unlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#224737]">
                          <CheckCircle2 className="size-3.5" />
                          Unlocked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                          <Lock className="size-3" />
                          {item.progressPercent}%
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 font-heading text-base font-semibold text-foreground">
                      {item.definition.title}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.definition.description}
                    </p>
                  </div>

                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium text-foreground">
                      <span>
                        {Math.min(item.currentValue, item.targetValue)} /{" "}
                        {item.targetValue} {item.definition.unitLabel}
                      </span>
                      {item.unlocked && item.unlockedAt ? (
                        <span className="text-[11px] text-muted-foreground">
                          {item.unlockedAt.slice(0, 10)}
                        </span>
                      ) : null}
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/75 dark:bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          item.unlocked ? "bg-[#2F6E56]" : "bg-primary/80",
                        )}
                        style={{ width: `${item.progressPercent}%` }}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Module 3: Milestones & Streaks Timeline */}
          <section
            aria-label="Milestones and streaks timeline"
            className="rounded-3xl border border-border/80 bg-white/85 p-5 shadow-[var(--shadow-soft)] dark:bg-card/85"
          >
            <div className="mb-4 flex items-center gap-2.5">
              <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054]">
                <CalendarHeart className="size-4" />
              </span>
              <div>
                <h2 className="font-heading text-lg font-semibold text-foreground">
                  Milestones &amp; Streaks Timeline
                </h2>
                <p className="text-xs text-muted-foreground">
                  Goal milestones reached, active streaks, and achievement dates.
                </p>
              </div>
            </div>

            {milestonesAndStreaks.timeline.length === 0 ? (
              <p className="rounded-2xl bg-pastel-cream/70 p-4 text-xs text-muted-foreground dark:bg-muted/40">
                Complete habits, tasks, Bible readings, prayers, or goal
                milestones to build your timeline here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {milestonesAndStreaks.timeline.slice(0, 12).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/60 bg-pastel-cream/55 px-4 py-2.5 dark:bg-muted/35"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className="rounded-full text-[10px]"
                        >
                          {entry.category}
                        </Badge>
                        <p className="font-heading text-sm font-semibold text-foreground">
                          {entry.title}
                        </p>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {entry.description}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-muted-foreground">
                      {entry.date}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </PlannerShell>
  );
}
