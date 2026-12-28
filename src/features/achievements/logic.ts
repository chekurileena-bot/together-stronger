import type { TogetherStrongerDb } from "../../lib/database/db.ts";
import type {
  AchievementRecord,
  AssignmentRecord,
  BibleNoteRecord,
  BibleReadingRecord,
  CalendarEventRecord,
  FocusSessionRecord,
  GoalRecord,
  GratitudeEntryRecord,
  HabitLogRecord,
  HabitRecord,
  JournalEntryRecord,
  MealRecord,
  MemoryRecord,
  PrayerJournalEntryRecord,
  PrayerLogRecord,
  PrayerRequestRecord,
  ProfileId,
  RecordVisibility,
  SavedVerseRecord,
  SleepLogRecord,
  StepLogRecord,
  TaskRecord,
  WaterLogRecord,
} from "../../lib/database/schema.ts";
import { computeReadingStats } from "../bible/reading-logic.ts";
import {
  computeFocusPeriodSummary,
  computeSessionElapsedSeconds,
  resolveSessionStatus,
} from "../focus/logic.ts";
import { calculateHabitStreaks, isHabitRelevantToProfile } from "../habits/logic.ts";
import { computeDailyPrayerStats, resolvePrayerStatus } from "../prayers/logic.ts";

export const ACHIEVEMENT_CATEGORIES = [
  "Habits",
  "Productivity",
  "Bible Reading",
  "Prayer",
  "Goals",
  "Wellness",
  "Personal Growth",
  "Memories",
] as const;

export type AchievementCategory = (typeof ACHIEVEMENT_CATEGORIES)[number];

export interface AchievementSourceData {
  habits: HabitRecord[];
  habitLogs: HabitLogRecord[];
  tasks: TaskRecord[];
  assignments: AssignmentRecord[];
  goals: GoalRecord[];
  bibleReadings: BibleReadingRecord[];
  bibleNotes: BibleNoteRecord[];
  savedVerses: SavedVerseRecord[];
  prayerRequests: PrayerRequestRecord[];
  prayerLogs: PrayerLogRecord[];
  prayerJournalEntries: PrayerJournalEntryRecord[];
  focusSessions: FocusSessionRecord[];
  stepLogs: StepLogRecord[];
  waterLogs: WaterLogRecord[];
  sleepLogs: SleepLogRecord[];
  memories: MemoryRecord[];
  meals: MealRecord[];
  journalEntries: JournalEntryRecord[];
  gratitudeEntries: GratitudeEntryRecord[];
  calendarEvents: CalendarEventRecord[];
  achievements: AchievementRecord[];
}

export interface AchievementEvaluationMetrics {
  habitCheckins: number;
  bestHabitStreak: number;
  completedTasks: number;
  completedAssignments: number;
  completedFocusSessions: number;
  totalFocusMinutes: number;
  completedBibleReadings: number;
  bibleReadingStreak: number;
  bibleNotesCount: number;
  savedVersesCount: number;
  prayerActionsCount: number;
  answeredPrayersCount: number;
  prayerStreak: number;
  prayerJournalCount: number;
  goalsCreatedCount: number;
  goalsCompletedCount: number;
  stepGoalHits: number;
  waterGoalHits: number;
  sleepLoggedCount: number;
  journalWrittenCount: number;
  gratitudeCount: number;
  calendarEventsCount: number;
  memoriesAndMealMoments: number;
  memoriesCount: number;
  mealsCount: number;
}

export interface AchievementDefinition {
  code: string;
  category: AchievementCategory;
  title: string;
  description: string;
  icon: string;
  targetValue: number;
  unitLabel: string;
  getMetric: (metrics: AchievementEvaluationMetrics) => number;
}

export interface EvaluatedAchievement {
  definition: AchievementDefinition;
  profileId: ProfileId;
  recordId: string;
  unlocked: boolean;
  unlockedAt: string | null;
  currentValue: number;
  targetValue: number;
  progressPercent: number;
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  // 1. Habits
  {
    code: "habits_first_check",
    category: "Habits",
    title: "First Habit Step",
    description: "Complete your first habit check-in.",
    icon: "flame",
    targetValue: 1,
    unitLabel: "check-ins",
    getMetric: (m) => m.habitCheckins,
  },
  {
    code: "habits_streak_3",
    category: "Habits",
    title: "3-Day Habit Spark",
    description: "Reach a 3-day streak on any scheduled habit.",
    icon: "sparkles",
    targetValue: 3,
    unitLabel: "days",
    getMetric: (m) => m.bestHabitStreak,
  },
  {
    code: "habits_streak_7",
    category: "Habits",
    title: "7-Day Rhythm",
    description: "Build a 7-day consistency streak on any habit.",
    icon: "trophy",
    targetValue: 7,
    unitLabel: "days",
    getMetric: (m) => m.bestHabitStreak,
  },
  {
    code: "habits_streak_21",
    category: "Habits",
    title: "21-Day Transformation",
    description: "Sustain a 21-day habit streak together or individually.",
    icon: "crown",
    targetValue: 21,
    unitLabel: "days",
    getMetric: (m) => m.bestHabitStreak,
  },
  {
    code: "habits_consistency_25",
    category: "Habits",
    title: "25 Habit Check-Ins",
    description: "Log 25 completed habit check-ins across your routine.",
    icon: "check-circle",
    targetValue: 25,
    unitLabel: "check-ins",
    getMetric: (m) => m.habitCheckins,
  },

  // 2. Productivity
  {
    code: "prod_first_task",
    category: "Productivity",
    title: "First Task Checked",
    description: "Complete your first daily to-do item.",
    icon: "check-square",
    targetValue: 1,
    unitLabel: "tasks",
    getMetric: (m) => m.completedTasks,
  },
  {
    code: "prod_tasks_10",
    category: "Productivity",
    title: "10 Tasks Completed",
    description: "Follow through on 10 to-do tasks.",
    icon: "list-checks",
    targetValue: 10,
    unitLabel: "tasks",
    getMetric: (m) => m.completedTasks,
  },
  {
    code: "prod_assignment_1",
    category: "Productivity",
    title: "Assignment Finisher",
    description: "Complete or submit your first academic assignment.",
    icon: "graduation-cap",
    targetValue: 1,
    unitLabel: "assignments",
    getMetric: (m) => m.completedAssignments,
  },
  {
    code: "prod_focus_first",
    category: "Productivity",
    title: "First Focus Session",
    description: "Complete your first timed Study & Focus session.",
    icon: "timer",
    targetValue: 1,
    unitLabel: "sessions",
    getMetric: (m) => m.completedFocusSessions,
  },
  {
    code: "prod_focus_10h",
    category: "Productivity",
    title: "10 Hours Deep Focus",
    description: "Log 600 minutes (10 hours) of focused study time.",
    icon: "clock",
    targetValue: 600,
    unitLabel: "minutes",
    getMetric: (m) => m.totalFocusMinutes,
  },

  // 3. Bible Reading
  {
    code: "bible_first_reading",
    category: "Bible Reading",
    title: "First Word Reading",
    description: "Complete your first Bible reading entry.",
    icon: "book-open",
    targetValue: 1,
    unitLabel: "readings",
    getMetric: (m) => m.completedBibleReadings,
  },
  {
    code: "bible_streak_7",
    category: "Bible Reading",
    title: "7-Day Word Rhythm",
    description: "Maintain a 7-day Bible reading streak.",
    icon: "sun",
    targetValue: 7,
    unitLabel: "days",
    getMetric: (m) => m.bibleReadingStreak,
  },
  {
    code: "bible_notes_5",
    category: "Bible Reading",
    title: "Scripture Student",
    description: "Write 5 Bible study notes or reflections.",
    icon: "notebook-pen",
    targetValue: 5,
    unitLabel: "notes",
    getMetric: (m) => m.bibleNotesCount,
  },
  {
    code: "bible_verses_5",
    category: "Bible Reading",
    title: "Verse Collector",
    description: "Save 5 favourite verses or daily promises.",
    icon: "bookmark",
    targetValue: 5,
    unitLabel: "verses",
    getMetric: (m) => m.savedVersesCount,
  },

  // 4. Prayer
  {
    code: "prayer_first_request",
    category: "Prayer",
    title: "Heart in Prayer",
    description: "Create a prayer request or complete a daily prayer check-in.",
    icon: "heart-handshake",
    targetValue: 1,
    unitLabel: "prayers",
    getMetric: (m) => m.prayerActionsCount,
  },
  {
    code: "prayer_answered_1",
    category: "Prayer",
    title: "Testimony Keeper",
    description: "Celebrate and mark 1 prayer request as answered.",
    icon: "sparkles",
    targetValue: 1,
    unitLabel: "answered",
    getMetric: (m) => m.answeredPrayersCount,
  },
  {
    code: "prayer_streak_7",
    category: "Prayer",
    title: "7-Day Prayer Watch",
    description: "Keep a 7-day streak in your daily prayer tracker.",
    icon: "heart",
    targetValue: 7,
    unitLabel: "days",
    getMetric: (m) => m.prayerStreak,
  },
  {
    code: "prayer_journal_5",
    category: "Prayer",
    title: "Prayer Journaler",
    description: "Record 5 entries in your Prayer Journal.",
    icon: "feather",
    targetValue: 5,
    unitLabel: "entries",
    getMetric: (m) => m.prayerJournalCount,
  },

  // 5. Goals
  {
    code: "goals_first_created",
    category: "Goals",
    title: "Vision Setter",
    description: "Set your first monthly goal.",
    icon: "target",
    targetValue: 1,
    unitLabel: "goals",
    getMetric: (m) => m.goalsCreatedCount,
  },
  {
    code: "goals_first_completed",
    category: "Goals",
    title: "Goal Achiever",
    description: "Complete your first monthly goal.",
    icon: "award",
    targetValue: 1,
    unitLabel: "goals",
    getMetric: (m) => m.goalsCompletedCount,
  },
  {
    code: "goals_three_completed",
    category: "Goals",
    title: "Triple Goal Finisher",
    description: "Complete 3 monthly goals with steady follow-through.",
    icon: "medal",
    targetValue: 3,
    unitLabel: "goals",
    getMetric: (m) => m.goalsCompletedCount,
  },

  // 6. Wellness
  {
    code: "wellness_steps_goal",
    category: "Wellness",
    title: "Daily Step Champion",
    description: "Meet or exceed your daily step goal on a logged day.",
    icon: "footprints",
    targetValue: 1,
    unitLabel: "days",
    getMetric: (m) => m.stepGoalHits,
  },
  {
    code: "wellness_water_goal",
    category: "Wellness",
    title: "Hydration Keeper",
    description: "Hit your daily water intake target on a logged day.",
    icon: "droplets",
    targetValue: 1,
    unitLabel: "days",
    getMetric: (m) => m.waterGoalHits,
  },
  {
    code: "wellness_sleep_5",
    category: "Wellness",
    title: "Rested & Renewed",
    description: "Log 5 nights of sleep tracking.",
    icon: "moon",
    targetValue: 5,
    unitLabel: "nights",
    getMetric: (m) => m.sleepLoggedCount,
  },

  // 7. Personal Growth
  {
    code: "growth_journal_1",
    category: "Personal Growth",
    title: "First Reflection",
    description: "Write your first personal or spiritual reflection entry.",
    icon: "pen-tool",
    targetValue: 1,
    unitLabel: "entries",
    getMetric: (m) => m.journalWrittenCount,
  },
  {
    code: "growth_gratitude_5",
    category: "Personal Growth",
    title: "Grateful Heart",
    description: "Log 5 gratitude entries.",
    icon: "smile",
    targetValue: 5,
    unitLabel: "entries",
    getMetric: (m) => m.gratitudeCount,
  },
  {
    code: "growth_planner_5",
    category: "Personal Growth",
    title: "Intentional Planner",
    description: "Schedule 5 personal calendar events.",
    icon: "calendar-heart",
    targetValue: 5,
    unitLabel: "events",
    getMetric: (m) => m.calendarEventsCount,
  },

  // 8. Memories
  {
    code: "memories_first",
    category: "Memories",
    title: "First Cherished Moment",
    description: "Save your first memory or meal journal entry.",
    icon: "camera",
    targetValue: 1,
    unitLabel: "moments",
    getMetric: (m) => m.memoriesAndMealMoments,
  },
  {
    code: "memories_10",
    category: "Memories",
    title: "Memory Scrapbook",
    description: "Preserve 10 special memories.",
    icon: "image",
    targetValue: 10,
    unitLabel: "memories",
    getMetric: (m) => m.memoriesCount,
  },
  {
    code: "memories_meals_10",
    category: "Memories",
    title: "Table Moments",
    description: "Log 10 meal journal moments.",
    icon: "utensils",
    targetValue: 10,
    unitLabel: "meals",
    getMetric: (m) => m.mealsCount,
  },
];

function isRecordRelevantToProfile(
  record: {
    createdBy: ProfileId;
    visibility: RecordVisibility;
    assignedTo?: ProfileId | "both";
  },
  profileId: ProfileId,
): boolean {
  // Never leak another partner's private records into this profile's progress
  if (record.visibility === "private" && record.createdBy !== profileId) {
    return false;
  }
  if (record.assignedTo !== undefined) {
    return record.assignedTo === "both" || record.assignedTo === profileId;
  }
  return record.createdBy === profileId || record.visibility === "shared";
}

function isPersonalLogOwnedByProfile(
  record: { createdBy: ProfileId; visibility: RecordVisibility },
  profileId: ProfileId,
): boolean {
  if (record.visibility === "private" && record.createdBy !== profileId) {
    return false;
  }
  return record.createdBy === profileId;
}

export function buildAchievementMetricsForProfile(
  data: AchievementSourceData,
  profileId: ProfileId,
  todayIso: string,
): AchievementEvaluationMetrics {
  const cleanToday = todayIso.slice(0, 10);

  // Habits
  const visibleHabitLogs = data.habitLogs.filter(
    (log) => log.completed && isPersonalLogOwnedByProfile(log, profileId),
  );
  const relevantHabits = data.habits.filter(
    (h) =>
      !(h.visibility === "private" && h.createdBy !== profileId) &&
      isHabitRelevantToProfile(h, profileId),
  );
  let bestHabitStreak = 0;
  for (const habit of relevantHabits) {
    const summary = calculateHabitStreaks(
      habit,
      data.habitLogs.filter(
        (l) => !(l.visibility === "private" && l.createdBy !== profileId),
      ),
      cleanToday,
      profileId,
    );
    bestHabitStreak = Math.max(
      bestHabitStreak,
      summary.currentStreak,
      summary.longestStreak,
    );
  }

  // Tasks & Assignments
  const completedTasks = data.tasks.filter(
    (t) => t.completed && isRecordRelevantToProfile(t, profileId),
  ).length;
  const completedAssignments = data.assignments.filter(
    (a) =>
      (a.status === "completed" || a.status === "submitted") &&
      isRecordRelevantToProfile(a, profileId),
  ).length;

  // Focus Sessions
  const completedFocus = data.focusSessions.filter(
    (s) =>
      resolveSessionStatus(s) === "completed" &&
      isRecordRelevantToProfile(s, profileId),
  );
  const totalFocusMinutes = Math.round(
    completedFocus.reduce(
      (sum, s) => sum + computeSessionElapsedSeconds(s) / 60,
      0,
    ),
  );

  // Bible Reading
  const visibleReadings = data.bibleReadings.filter((r) =>
    isRecordRelevantToProfile(r, profileId),
  );
  const completedReadings = visibleReadings.filter(
    (r) => r.completed !== false,
  );
  const bibleStats = computeReadingStats(visibleReadings, cleanToday);
  const bibleNotesCount = data.bibleNotes.filter((n) =>
    isRecordRelevantToProfile(n, profileId),
  ).length;
  const savedVersesCount = data.savedVerses.filter((v) =>
    isRecordRelevantToProfile(v, profileId),
  ).length;

  // Prayer
  const visiblePrayers = data.prayerRequests.filter((p) =>
    isRecordRelevantToProfile(p, profileId),
  );
  const answeredPrayersCount = visiblePrayers.filter(
    (p) => resolvePrayerStatus(p) === "answered",
  ).length;
  const visiblePrayerLogs = data.prayerLogs.filter((l) =>
    isPersonalLogOwnedByProfile(l, profileId),
  );
  const prayerStats = computeDailyPrayerStats(
    visiblePrayerLogs,
    cleanToday,
    profileId,
  );
  const prayerJournalVisible = data.prayerJournalEntries.filter((e) =>
    isRecordRelevantToProfile(e, profileId),
  );
  const prayerActionsCount =
    visiblePrayers.length +
    visiblePrayerLogs.filter((l) => l.completed).length;

  // Goals
  const visibleGoals = data.goals.filter((g) =>
    isRecordRelevantToProfile(g, profileId),
  );
  const goalsCompletedCount = visibleGoals.filter((g) => g.completed).length;

  // Wellness
  const stepByDay = new Map<string, { steps: number; goal: number }>();
  for (const log of data.stepLogs) {
    if (!isPersonalLogOwnedByProfile(log, profileId)) continue;
    const d = log.date.slice(0, 10);
    const prev = stepByDay.get(d);
    stepByDay.set(d, {
      steps: Math.max(prev?.steps ?? 0, log.steps),
      goal: log.goalSteps || prev?.goal || 8000,
    });
  }
  let stepGoalHits = 0;
  for (const entry of stepByDay.values()) {
    if (entry.steps >= entry.goal && entry.goal > 0) stepGoalHits += 1;
  }

  const waterByDay = new Map<string, { ml: number; goal: number }>();
  for (const log of data.waterLogs) {
    if (!isPersonalLogOwnedByProfile(log, profileId)) continue;
    const d = log.date.slice(0, 10);
    const prev = waterByDay.get(d);
    waterByDay.set(d, {
      ml: (prev?.ml ?? 0) + log.milliliters,
      goal: log.goalMilliliters || prev?.goal || 2500,
    });
  }
  let waterGoalHits = 0;
  for (const entry of waterByDay.values()) {
    if (entry.ml >= entry.goal && entry.goal > 0) waterGoalHits += 1;
  }

  const sleepLoggedCount = new Set(
    data.sleepLogs
      .filter((s) => isPersonalLogOwnedByProfile(s, profileId))
      .map((s) => s.date.slice(0, 10)),
  ).size;

  // Personal Growth
  const journalEntriesVisible = data.journalEntries.filter((j) =>
    isPersonalLogOwnedByProfile(j, profileId),
  );
  const gratitudeEntriesVisible = data.gratitudeEntries.filter((g) =>
    isPersonalLogOwnedByProfile(g, profileId),
  );
  const prayerGratitudeCount = prayerJournalVisible.filter(
    (e) => e.entryType === "gratitude",
  ).length;
  const journalWrittenCount =
    journalEntriesVisible.length + prayerJournalVisible.length;
  const gratitudeCount = gratitudeEntriesVisible.length + prayerGratitudeCount;
  const calendarEventsCount = data.calendarEvents.filter((e) =>
    isRecordRelevantToProfile(e, profileId),
  ).length;

  // Memories & Meals
  const memoriesCount = data.memories.filter((m) =>
    isRecordRelevantToProfile(m, profileId),
  ).length;
  const mealsCount = data.meals.filter((m) =>
    isRecordRelevantToProfile(m, profileId),
  ).length;

  return {
    habitCheckins: visibleHabitLogs.length,
    bestHabitStreak,
    completedTasks,
    completedAssignments,
    completedFocusSessions: completedFocus.length,
    totalFocusMinutes,
    completedBibleReadings: completedReadings.length,
    bibleReadingStreak: bibleStats.currentStreak,
    bibleNotesCount,
    savedVersesCount,
    prayerActionsCount,
    answeredPrayersCount,
    prayerStreak: Math.max(prayerStats.currentStreak, prayerStats.longestStreak),
    prayerJournalCount: prayerJournalVisible.length,
    goalsCreatedCount: visibleGoals.length,
    goalsCompletedCount,
    stepGoalHits,
    waterGoalHits,
    sleepLoggedCount,
    journalWrittenCount,
    gratitudeCount,
    calendarEventsCount,
    memoriesAndMealMoments: memoriesCount + mealsCount,
    memoriesCount,
    mealsCount,
  };
}

export function getAchievementRecordId(code: string, profileId: ProfileId): string {
  return `${code}:${profileId}`;
}

export function evaluateAchievementsForProfile(
  data: AchievementSourceData,
  profileId: ProfileId,
  todayIso: string,
): EvaluatedAchievement[] {
  const metrics = buildAchievementMetricsForProfile(data, profileId, todayIso);
  const existingMap = new Map<string, AchievementRecord>();

  for (const row of data.achievements) {
    const ownerProfile = row.profileId ?? row.createdBy;
    if (ownerProfile === profileId) {
      existingMap.set(row.code, row);
    }
  }

  return ACHIEVEMENT_DEFINITIONS.map((definition) => {
    const currentValue = Math.max(0, definition.getMetric(metrics));
    const existing = existingMap.get(definition.code);
    const unlocked = Boolean(existing) || currentValue >= definition.targetValue;
    const progressPercent = unlocked
      ? 100
      : Math.min(
          99,
          Math.round((currentValue / Math.max(1, definition.targetValue)) * 100),
        );

    return {
      definition,
      profileId,
      recordId: getAchievementRecordId(definition.code, profileId),
      unlocked,
      unlockedAt: existing?.unlockedAt ?? null,
      currentValue: unlocked
        ? Math.max(currentValue, definition.targetValue)
        : currentValue,
      targetValue: definition.targetValue,
      progressPercent,
    };
  });
}

/**
 * Evaluates real IndexedDB records and persists newly unlocked achievements
 * inside an atomic transaction without duplicating existing unlocks or deleting
 * previously unlocked badges.
 */
export async function syncAchievementsForProfile(
  db: TogetherStrongerDb,
  profileId: ProfileId,
  todayIso: string,
): Promise<AchievementRecord[]> {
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
    existingAchievements,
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

  const evaluated = evaluateAchievementsForProfile(
    {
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
      achievements: existingAchievements,
    },
    profileId,
    todayIso,
  );

  const newlyUnlockedRows: AchievementRecord[] = [];
  const nowIso = new Date().toISOString();

  await db.transaction("rw", db.achievements, async () => {
    for (const item of evaluated) {
      if (!item.unlocked) continue;
      const existingById = await db.achievements.get(item.recordId);
      if (existingById) continue;

      const row: AchievementRecord = {
        id: item.recordId,
        code: item.definition.code,
        category: item.definition.category,
        title: item.definition.title,
        description: item.definition.description,
        unlockedAt: nowIso,
        profileId,
        icon: item.definition.icon,
        sourceMetric: item.currentValue,
        createdBy: profileId,
        updatedBy: profileId,
        createdAt: nowIso,
        updatedAt: nowIso,
        visibility: "shared",
        syncStatus: "local",
      };
      await db.achievements.put(row);
      newlyUnlockedRows.push(row);
    }
  });

  return newlyUnlockedRows;
}

export interface MilestoneTimelineEntry {
  id: string;
  date: string;
  kind: "achievement" | "goal_milestone" | "streak";
  category: string;
  title: string;
  description: string;
}

export interface MilestonesAndStreaksSummary {
  bestHabitCurrentStreak: number;
  bestHabitLongestStreak: number;
  bibleReadingStreak: number;
  prayerCurrentStreak: number;
  prayerLongestStreak: number;
  totalFocusHours: number;
  goalMilestonesReached: number;
  goalMilestonesTotal: number;
  timeline: MilestoneTimelineEntry[];
}

export function computeMilestonesAndStreaks(
  data: AchievementSourceData,
  profileId: ProfileId,
  todayIso: string,
): MilestonesAndStreaksSummary {
  const cleanToday = todayIso.slice(0, 10);

  let bestHabitCurrentStreak = 0;
  let bestHabitLongestStreak = 0;
  const visibleLogs = data.habitLogs.filter(
    (l) => !(l.visibility === "private" && l.createdBy !== profileId),
  );
  for (const habit of data.habits) {
    if (habit.visibility === "private" && habit.createdBy !== profileId) continue;
    if (!isHabitRelevantToProfile(habit, profileId)) continue;
    const streaks = calculateHabitStreaks(habit, visibleLogs, cleanToday, profileId);
    bestHabitCurrentStreak = Math.max(bestHabitCurrentStreak, streaks.currentStreak);
    bestHabitLongestStreak = Math.max(bestHabitLongestStreak, streaks.longestStreak);
  }

  const visibleReadings = data.bibleReadings.filter((r) =>
    isRecordRelevantToProfile(r, profileId),
  );
  const bibleStats = computeReadingStats(visibleReadings, cleanToday);

  const visiblePrayerLogs = data.prayerLogs.filter((l) =>
    isPersonalLogOwnedByProfile(l, profileId),
  );
  const prayerStats = computeDailyPrayerStats(visiblePrayerLogs, cleanToday, profileId);

  const focusSummary = computeFocusPeriodSummary(
    data.focusSessions,
    cleanToday,
    profileId,
    profileId,
  );

  let goalMilestonesReached = 0;
  let goalMilestonesTotal = 0;
  const timeline: MilestoneTimelineEntry[] = [];

  for (const goal of data.goals) {
    if (!isRecordRelevantToProfile(goal, profileId)) continue;
    for (const ms of goal.milestones ?? []) {
      goalMilestonesTotal += 1;
      if (ms.reached) {
        goalMilestonesReached += 1;
        timeline.push({
          id: `ms:${goal.id}:${ms.id}`,
          date: (ms.reachedAt ?? goal.updatedAt).slice(0, 10),
          kind: "goal_milestone",
          category: String(goal.category),
          title: `Milestone: ${ms.title}`,
          description: `${goal.title} (${ms.targetValue} ${goal.unit})`,
        });
      }
    }
  }

  for (const ach of data.achievements) {
    const ownerProfile = ach.profileId ?? ach.createdBy;
    if (ownerProfile !== profileId) continue;
    timeline.push({
      id: `ach:${ach.id}`,
      date: ach.unlockedAt.slice(0, 10),
      kind: "achievement",
      category: ach.category,
      title: ach.title,
      description: ach.description,
    });
  }

  if (bestHabitCurrentStreak >= 3) {
    timeline.push({
      id: `streak:habit:${profileId}`,
      date: cleanToday,
      kind: "streak",
      category: "Habits",
      title: `${bestHabitCurrentStreak}-Day Habit Streak Active`,
      description: "Current longest active habit rhythm.",
    });
  }
  if (bibleStats.currentStreak >= 2) {
    timeline.push({
      id: `streak:bible:${profileId}`,
      date: cleanToday,
      kind: "streak",
      category: "Bible Reading",
      title: `${bibleStats.currentStreak}-Day Bible Reading Streak`,
      description: "Daily scripture consistency.",
    });
  }
  if (prayerStats.currentStreak >= 2) {
    timeline.push({
      id: `streak:prayer:${profileId}`,
      date: cleanToday,
      kind: "streak",
      category: "Prayer",
      title: `${prayerStats.currentStreak}-Day Prayer Streak`,
      description: "Daily prayer check-in streak.",
    });
  }

  timeline.sort((a, b) => b.date.localeCompare(a.date));

  return {
    bestHabitCurrentStreak,
    bestHabitLongestStreak,
    bibleReadingStreak: bibleStats.currentStreak,
    prayerCurrentStreak: prayerStats.currentStreak,
    prayerLongestStreak: prayerStats.longestStreak,
    totalFocusHours: focusSummary.totalHours,
    goalMilestonesReached,
    goalMilestonesTotal,
    timeline,
  };
}
