"use client";

import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { getDatabase } from "@/lib/database/db";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import { goalsRepository } from "@/lib/database/repositories/goals.repository";
import { habitsRepository } from "@/lib/database/repositories/habits.repository";
import { journalRepository } from "@/lib/database/repositories/journal.repository";
import { mealsRepository } from "@/lib/database/repositories/meals.repository";
import { memoriesRepository } from "@/lib/database/repositories/memories.repository";
import { prayersRepository } from "@/lib/database/repositories/prayers.repository";
import { profilesRepository } from "@/lib/database/repositories/profiles.repository";
import { sessionsRepository } from "@/lib/database/repositories/sessions.repository";
import { tasksRepository } from "@/lib/database/repositories/tasks.repository";
import {
  computeDailyFocusGoalProgress,
  DEFAULT_DAILY_FOCUS_GOAL_MINUTES,
  filterCompletedFocusSessions,
  resolveSessionStatus,
  type DailyFocusGoalProgress,
} from "../focus/logic";
import type {
  AssignmentRecord,
  BibleChapterRecord,
  BibleNoteRecord,
  BibleReadingRecord,
  DailyQuoteRecord,
  FocusSessionRecord,
  GoalRecord,
  HabitRecord,
  MemoryPhotoRecord,
  MemoryRecord,
  PrayerJournalEntryRecord,
  PrayerRequestRecord,
  ProfileId,
  ProfileRecord,
  SavedVerseRecord,
  TaskRecord,
} from "@/lib/database/schema";
import {
  computeAnalyticsReport,
  type AnalyticsReportSnapshot,
} from "../analytics/logic";
import {
  computeWellnessSummary,
  type WellnessSummarySnapshot,
} from "../wellness/logic";
import {
  attachPhotosToMeals,
  filterMeals,
} from "../meals/logic";
import {
  attachPhotosToMemories,
  filterMemories,
} from "../memories/logic";
import {
  computeMilestonesAndStreaks,
  evaluateAchievementsForProfile,
} from "../achievements/logic";
import { getUpcomingAndOverdueItems } from "../calendar/logic";
import type { DashboardCalendarAchievementsSummary } from "./components/calendar-achievements-dashboard-card";
import type { DashboardMealsMemoriesSummary } from "./components/meals-memories-dashboard-card";
import {
  computeDailyPrayerStats,
  resolvePrayerStatus,
  type DailyPrayerTrackerStats,
} from "../prayers/logic";
import {
  computeReadingStats,
  type BibleReadingStats,
} from "../bible/reading-logic";
import { resolveEffectiveDailyPromise } from "../bible/promise-logic";
import { getRecentBibleNotes } from "../bible/notes-logic";
import {
  calculateHabitStreaks,
  computeHabitRates,
  isHabitRelevantToProfile,
  isHabitScheduledOnDate,
} from "../habits/logic";
import {
  computeDailyProgressMetrics,
  computeProfileSummary,
  computeWeeklyHabitChart,
  matchesSearch,
  type DailyProgressMetrics,
  type ProfileDashboardSummary,
  type WeeklyHabitPoint,
} from "./metrics";

export interface HabitOverviewItem {
  habit: HabitRecord;
  completedSelectedDate: boolean;
  streak: number;
  longestStreak: number;
  unitLabel: "days" | "weeks";
  weeklyCount: number;
  weeklyTarget: number;
  progressPercent: number;
}

export interface MemoryWithThumbnail {
  memory: MemoryRecord;
  photo: MemoryPhotoRecord | null;
}

export interface DashboardSnapshot {
  activeProfileId: ProfileId;
  activeProfileName: string;
  profiles: {
    female: ProfileDashboardSummary;
    male: ProfileDashboardSummary;
  };
  dailyProgress: DailyProgressMetrics;
  todayTasks: TaskRecord[];
  upcomingAssignments: AssignmentRecord[];
  habitOverviews: HabitOverviewItem[];
  monthlyGoals: GoalRecord[];
  biblePromise: {
    latestVerse: SavedVerseRecord | null;
    isAutomaticPromise?: boolean;
    latestNote: BibleNoteRecord | null;
    readingsCount: number;
    readingMinutesSelectedDate: number;
    todayReadings: BibleReadingRecord[];
    readingStats: BibleReadingStats;
    recentVerses: SavedVerseRecord[];
    recentNotes: BibleNoteRecord[];
  };
  dailyQuote: DailyQuoteRecord | null;
  weeklyChart: WeeklyHabitPoint[];
  analyticsOverview: AnalyticsReportSnapshot;
  wellness: WellnessSummarySnapshot;
  mealsMemories: DashboardMealsMemoriesSummary;
  productivityFocus: {
    activeSession: FocusSessionRecord | null;
    recentSessions: FocusSessionRecord[];
    goalProgress: DailyFocusGoalProgress;
  };
  recentMemories: MemoryWithThumbnail[];
  prayers: {
    recent: PrayerRequestRecord[];
    recentlyAnswered: PrayerRequestRecord[];
    recentJournal: PrayerJournalEntryRecord[];
    pendingCount: number;
    answeredCount: number;
    trackerStats: DailyPrayerTrackerStats;
  };
  calendarAchievements: DashboardCalendarAchievementsSummary;
}

const EMPTY_PROFILE_BASE = (id: ProfileId, name: string): ProfileRecord => ({
  id,
  displayName: name,
  gender: id,
  accentColor: id === "female" ? "pink" : "blue",
  createdAt: "",
  updatedAt: "",
});

const INITIAL_SNAPSHOT: DashboardSnapshot = {
  activeProfileId: "female",
  activeProfileName: "Female Partner",
  profiles: {
    female: {
      profile: EMPTY_PROFILE_BASE("female", "Female Partner"),
      dailyCompletionPercent: 0,
      habitsCompletedToday: 0,
      totalActiveHabits: 0,
      currentStreak: 0,
      tasksCompletedToday: 0,
      totalTasksToday: 0,
    },
    male: {
      profile: EMPTY_PROFILE_BASE("male", "Male Partner"),
      dailyCompletionPercent: 0,
      habitsCompletedToday: 0,
      totalActiveHabits: 0,
      currentStreak: 0,
      tasksCompletedToday: 0,
      totalTasksToday: 0,
    },
  },
  dailyProgress: {
    habits: { completed: 0, total: 0, percent: 0 },
    tasks: { completed: 0, total: 0, percent: 0 },
    bibleReading: { minutes: 0, entries: 0, percent: 0 },
    studyTime: { minutes: 0, sessions: 0, percent: 0 },
    steps: { steps: 0, goal: 0, percent: 0 },
    water: { milliliters: 0, goal: 0, percent: 0 },
  },
  todayTasks: [],
  upcomingAssignments: [],
  habitOverviews: [],
  monthlyGoals: [],
  biblePromise: {
    latestVerse: null,
    isAutomaticPromise: false,
    latestNote: null,
    readingsCount: 0,
    readingMinutesSelectedDate: 0,
    todayReadings: [],
    readingStats: {
      totalReadings: 0,
      totalCompleted: 0,
      totalRemaining: 0,
      dailyCompleted: 0,
      dailyTotal: 0,
      dailyPercent: 0,
      weeklyCompleted: 0,
      weeklyTotal: 0,
      weeklyPercent: 0,
      overallPercent: 0,
      currentStreak: 0,
      totalMinutes: 0,
    },
    recentVerses: [],
    recentNotes: [],
  },
  dailyQuote: null,
  weeklyChart: [],
  analyticsOverview: computeAnalyticsReport(
    {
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
    },
    {
      preset: "last_7_days",
      profileScope: "all",
      reportCategory: "overview",
      granularity: "daily",
    },
    "2026-12-26",
    "female",
  ),
  wellness: computeWellnessSummary({
    stepLogs: [],
    waterLogs: [],
    sleepLogs: [],
    healthLogs: [],
    selectedDate: "2026-12-26",
    todayIso: "2026-12-26",
    viewerProfileId: "female",
  }),
  mealsMemories: {
    todayMeals: [],
    recentMealPhotos: [],
    recentMemories: [],
    latestHighlight: null,
  },
  productivityFocus: {
    activeSession: null,
    recentSessions: [],
    goalProgress: {
      goalMinutes: DEFAULT_DAILY_FOCUS_GOAL_MINUTES,
      completedSecondsToday: 0,
      completedMinutesToday: 0,
      remainingMinutes: DEFAULT_DAILY_FOCUS_GOAL_MINUTES,
      progressPercent: 0,
      goalCompleted: false,
      sessionsCompletedToday: 0,
    },
  },
  recentMemories: [],
  prayers: {
    recent: [],
    recentlyAnswered: [],
    recentJournal: [],
    pendingCount: 0,
    answeredCount: 0,
    trackerStats: {
      completedOnSelectedDate: false,
      selectedDayLog: null,
      weeklyCompleted: 0,
      weeklyTotal: 7,
      weeklyPercent: 0,
      monthlyCompleted: 0,
      monthlyTotal: 1,
      monthlyPercent: 0,
      currentStreak: 0,
      longestStreak: 0,
      totalCompletedDays: 0,
      totalMinutes: 0,
    },
  },
  calendarAchievements: {
    todaySchedule: [],
    upcomingEvents: [],
    overdueCount: 0,
    unlockedAchievements: [],
    totalAchievementsCount: 30,
    monthlyProgressPercent: 0,
    milestonesAndStreaks: {
      bestHabitCurrentStreak: 0,
      bestHabitLongestStreak: 0,
      bibleReadingStreak: 0,
      prayerCurrentStreak: 0,
      prayerLongestStreak: 0,
      totalFocusHours: 0,
      goalMilestonesReached: 0,
      goalMilestonesTotal: 0,
      timeline: [],
    },
  },
};

export function useDashboardData(selectedDate: string, searchQuery: string) {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;

  return useLiveQuery<DashboardSnapshot>(
    async () => {
      const [
        profileRows,
        habits,
        habitLogs,
        tasks,
        assignments,
        goals,
        bibleReadings,
        bibleNotes,
        savedVerses,
        dailyQuotes,
        prayerRequests,
        prayerLogs,
        prayerJournalEntries,
        focusSessions,
        stepLogs,
        waterLogs,
        sleepLogs,
        healthLogs,
        meals,
        mealPhotos,
        memories,
        memoryPhotos,
        journalEntries,
        prayerUpdates,
        bibleTranslations,
        bibleVerseAnnotations,
        webChapterCount,
        calendarEvents,
        achievements,
        gratitudeEntries,
        bibleReadingPlans,
      ] = await Promise.all([
        profilesRepository.listProfiles(),
        habitsRepository.habits.list(activeProfileId),
        habitsRepository.habitLogs.list(activeProfileId),
        tasksRepository.tasks.list(activeProfileId),
        tasksRepository.assignments.list(activeProfileId),
        goalsRepository.goals.list(activeProfileId),
        bibleRepository.bibleReadings.list(activeProfileId),
        bibleRepository.bibleNotes.list(activeProfileId),
        bibleRepository.savedVerses.list(activeProfileId),
        bibleRepository.dailyQuotes.list(activeProfileId),
        prayersRepository.prayerRequests.list(activeProfileId),
        prayersRepository.prayerLogs.list(activeProfileId),
        prayersRepository.prayerJournalEntries.list(activeProfileId),
        sessionsRepository.focusSessions.list(activeProfileId),
        sessionsRepository.stepLogs.list(activeProfileId),
        sessionsRepository.waterLogs.list(activeProfileId),
        sessionsRepository.sleepLogs.list(activeProfileId),
        sessionsRepository.healthLogs.list(activeProfileId),
        mealsRepository.meals.list(activeProfileId),
        mealsRepository.mealPhotos.list(activeProfileId),
        memoriesRepository.memories.list(activeProfileId),
        memoriesRepository.memoryPhotos.list(activeProfileId),
        journalRepository.journalEntries.list(activeProfileId),
        prayersRepository.prayerUpdates.list(activeProfileId),
        bibleRepository.bibleTranslations.list(activeProfileId),
        bibleRepository.bibleVerseAnnotations.list(activeProfileId),
        getDatabase().bibleChapters.where("translationCode").equals("WEB").count(),
        tasksRepository.calendarEvents.list(activeProfileId),
        tasksRepository.achievements.list(activeProfileId),
        journalRepository.gratitudeEntries.list(activeProfileId),
        bibleRepository.bibleReadingPlans.list(activeProfileId),
      ]);

      const femaleRecord =
        profileRows.find((p) => p.id === "female") ??
        EMPTY_PROFILE_BASE("female", settings.profiles.female.displayName);
      const maleRecord =
        profileRows.find((p) => p.id === "male") ??
        EMPTY_PROFILE_BASE("male", settings.profiles.male.displayName);

      const femaleSummary = computeProfileSummary({
        profile: femaleRecord,
        habits,
        habitLogs,
        tasks,
        selectedDate,
      });

      const maleSummary = computeProfileSummary({
        profile: maleRecord,
        habits,
        habitLogs,
        tasks,
        selectedDate,
      });

      const dailyProgress = computeDailyProgressMetrics({
        habits,
        habitLogs,
        tasks,
        bibleReadings,
        focusSessions,
        stepLogs,
        waterLogs,
        selectedDate,
        activeProfileId,
      });

      const todayTasks = tasks
        .filter((task) => {
          const day = (task.dueDate ?? task.date).slice(0, 10);
          const matchesDay = day === selectedDate || !task.completed;
          return (
            matchesDay &&
            matchesSearch([task.title, task.category, task.priority], searchQuery)
          );
        })
        .sort((a, b) => Number(a.completed) - Number(b.completed));

      const upcomingAssignments = assignments
        .filter(
          (a) =>
            a.status !== "completed" &&
            a.status !== "submitted" &&
            matchesSearch([a.title, a.course, a.notes], searchQuery),
        )
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

      const habitOverviews: HabitOverviewItem[] = habits
        .filter(
          (h) =>
            !h.archived &&
            isHabitRelevantToProfile(h, activeProfileId) &&
            isHabitScheduledOnDate(h, selectedDate) &&
            matchesSearch([h.title, h.description, h.category], searchQuery),
        )
        .map((habit) => {
          const completedSelectedDate = habitLogs.some(
            (log) =>
              log.habitId === habit.id &&
              log.completed &&
              log.date.slice(0, 10) === selectedDate &&
              log.createdBy === activeProfileId,
          );
          const streakInfo = calculateHabitStreaks(
            habit,
            habitLogs,
            selectedDate,
            activeProfileId,
          );
          const rates = computeHabitRates(
            habit,
            habitLogs,
            selectedDate,
            activeProfileId,
          );

          return {
            habit,
            completedSelectedDate,
            streak: streakInfo.currentStreak,
            longestStreak: streakInfo.longestStreak,
            unitLabel: streakInfo.unitLabel,
            weeklyCount: rates.weeklyCompleted,
            weeklyTarget: rates.weeklyTarget,
            progressPercent: rates.weeklyPercent,
          };
        });

      const currentMonth = selectedDate.slice(0, 7);
      const monthlyGoals = goals.filter(
        (g) =>
          (g.month === currentMonth || !g.completed) &&
          matchesSearch([g.title, g.category], searchQuery),
      );

      const selectedDayReadings = bibleReadings.filter(
        (r: BibleReadingRecord) => r.date.slice(0, 10) === selectedDate,
      );
      const readingStats = computeReadingStats(bibleReadings, selectedDate);
      const { verse: dailyPromiseVerse, isAutomatic: isAutomaticPromise } =
        resolveEffectiveDailyPromise(
          savedVerses,
          selectedDate || "2026-12-28",
        );
      const recentVerses = savedVerses
        .filter((v) =>
          matchesSearch([v.reference, v.text, v.category, v.notes], searchQuery),
        )
        .slice(0, 4);
      const recentBibleNotes = getRecentBibleNotes(
        bibleNotes.filter((n) =>
          matchesSearch(
            [n.title, n.passage, n.content, n.category],
            searchQuery,
          ),
        ),
        4,
      );

      const photoByMemoryId = new Map<string, MemoryPhotoRecord>();
      for (const photo of memoryPhotos) {
        if (!photoByMemoryId.has(photo.memoryId)) {
          photoByMemoryId.set(photo.memoryId, photo);
        }
      }

      const recentMemories: MemoryWithThumbnail[] = memories
        .filter((m) => matchesSearch([m.title, m.story, m.category], searchQuery))
        .slice(0, 4)
        .map((memory) => ({
          memory,
          photo: photoByMemoryId.get(memory.id) ?? null,
        }));

      const todayFilteredMeals = filterMeals(
        meals,
        { date: selectedDate, query: searchQuery },
        activeProfileId,
      );
      const todayMealsWithPhotos = attachPhotosToMeals(
        todayFilteredMeals,
        mealPhotos,
        activeProfileId,
      );
      const mealById = new Map(meals.map((m) => [m.id, m]));
      const recentMealPhotos = mealPhotos
        .filter((p) => mealById.has(p.mealId))
        .slice(0, 6)
        .map((photo) => ({
          meal: mealById.get(photo.mealId)!,
          photo,
        }));
      const filteredFullMemories = filterMemories(
        memories,
        memoryPhotos,
        { query: searchQuery },
        activeProfileId,
      );
      const recentFullMemories = attachPhotosToMemories(
        filteredFullMemories.slice(0, 4),
        memoryPhotos,
        activeProfileId,
      );
      const latestHighlight =
        recentFullMemories.find((m) => m.memory.isSpecialMoment) ??
        recentFullMemories[0] ??
        null;

      const filteredPrayers = prayerRequests.filter((p) =>
        matchesSearch([p.title, p.details, p.category, p.testimony], searchQuery),
      );
      const activePrayers = filteredPrayers.filter(
        (p) => resolvePrayerStatus(p) === "active",
      );
      const answeredPrayersList = filteredPrayers
        .filter((p) => resolvePrayerStatus(p) === "answered")
        .sort((a, b) => (b.answeredAt ?? "").localeCompare(a.answeredAt ?? ""));
      const filteredPrayerJournal = prayerJournalEntries
        .filter((j) =>
          matchesSearch([j.title, j.content, j.category], searchQuery),
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      const prayerTrackerStats = computeDailyPrayerStats(
        prayerLogs,
        selectedDate,
        activeProfileId,
        "daily",
      );

      const dayQuote =
        dailyQuotes.find((q) => q.date.slice(0, 10) === selectedDate) ??
        dailyQuotes[0] ??
        null;

      const analyticsOverview = computeAnalyticsReport(
        {
          profiles: profileRows,
          habits,
          habitLogs,
          tasks,
          assignments,
          goals,
          bibleReadings,
          bibleTranslations,
          bibleChapters: Array.from(
            { length: webChapterCount },
            (_, i) =>
              ({ translationCode: "WEB", id: String(i) }) as BibleChapterRecord,
          ),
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
        },
        {
          preset: "last_7_days",
          profileScope: "all",
          reportCategory: "overview",
          granularity: "daily",
        },
        selectedDate || "2026-12-26",
        activeProfileId,
      );

      const { overdue, today: todaySchedule, upcoming: upcomingEvents } =
        getUpcomingAndOverdueItems(
          {
            calendarEvents,
            tasks,
            assignments,
            goals,
            habits,
            habitLogs,
            bibleReadings,
            biblePlans: bibleReadingPlans,
            prayerRequests,
            focusSessions,
          },
          activeProfileId,
          selectedDate || "2026-12-26",
        );

      const achievementSourceData = {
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
      const evaluatedAchievements = evaluateAchievementsForProfile(
        achievementSourceData,
        activeProfileId,
        selectedDate || "2026-12-26",
      );
      const unlockedAchievements = evaluatedAchievements
        .filter((e) => e.unlocked)
        .sort((a, b) =>
          (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? ""),
        );
      const milestonesAndStreaks = computeMilestonesAndStreaks(
        achievementSourceData,
        activeProfileId,
        selectedDate || "2026-12-26",
      );

      return {
        activeProfileId,
        activeProfileName:
          activeProfileId === "female"
            ? femaleRecord.displayName
            : maleRecord.displayName,
        profiles: {
          female: femaleSummary,
          male: maleSummary,
        },
        dailyProgress,
        todayTasks,
        upcomingAssignments,
        habitOverviews,
        monthlyGoals,
        biblePromise: {
          latestVerse: dailyPromiseVerse,
          isAutomaticPromise,
          latestNote: recentBibleNotes[0] ?? bibleNotes[0] ?? null,
          readingsCount: bibleReadings.filter((r) => r.completed !== false)
            .length,
          readingMinutesSelectedDate: selectedDayReadings
            .filter((r) => r.completed !== false)
            .reduce((sum, r) => sum + (r.durationMinutes || 0), 0),
          todayReadings: selectedDayReadings,
          readingStats,
          recentVerses,
          recentNotes: recentBibleNotes,
        },
        dailyQuote: dayQuote,
        weeklyChart: computeWeeklyHabitChart(habitLogs, selectedDate),
        analyticsOverview,
        wellness: computeWellnessSummary({
          stepLogs,
          waterLogs,
          sleepLogs,
          healthLogs,
          selectedDate: selectedDate || "2026-12-26",
          todayIso: selectedDate || "2026-12-26",
          viewerProfileId: activeProfileId,
          rangePreset: "7d",
          granularity: "daily",
        }),
        mealsMemories: {
          todayMeals: todayMealsWithPhotos,
          recentMealPhotos,
          recentMemories: recentFullMemories,
          latestHighlight,
        },
        productivityFocus: {
          activeSession:
            focusSessions.find((s) => {
              const st = resolveSessionStatus(s);
              return st === "running" || st === "paused";
            }) ?? null,
          recentSessions: filterCompletedFocusSessions(
            focusSessions,
            { query: searchQuery },
            activeProfileId,
          ).slice(0, 4),
          goalProgress: computeDailyFocusGoalProgress(
            focusSessions,
            selectedDate || "2026-12-26",
            settings.dailyFocusGoalMinutes ?? DEFAULT_DAILY_FOCUS_GOAL_MINUTES,
            activeProfileId,
          ),
        },
        recentMemories,
        prayers: {
          recent: activePrayers.slice(0, 4),
          recentlyAnswered: answeredPrayersList.slice(0, 3),
          recentJournal: filteredPrayerJournal.slice(0, 3),
          pendingCount: activePrayers.length,
          answeredCount: answeredPrayersList.length,
          trackerStats: prayerTrackerStats,
        },
        calendarAchievements: {
          todaySchedule,
          upcomingEvents,
          overdueCount: overdue.length,
          unlockedAchievements,
          totalAchievementsCount: evaluatedAchievements.length,
          monthlyProgressPercent: analyticsOverview.overview.monthlyProgressPercent,
          milestonesAndStreaks,
        },
      };
    },
    [
      activeProfileId,
      selectedDate,
      searchQuery,
      settings.profiles.female.displayName,
      settings.profiles.male.displayName,
      settings.dailyFocusGoalMinutes,
    ],
    INITIAL_SNAPSHOT,
  );
}
