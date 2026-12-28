import type {
  AchievementRecord,
  AssignmentRecord,
  BibleChapterRecord,
  BibleNoteRecord,
  BibleReadingRecord,
  BibleTranslationRecord,
  BibleVerseAnnotationRecord,
  CalendarEventRecord,
  FocusActivityType,
  FocusSessionRecord,
  GoalRecord,
  HabitLogRecord,
  HabitRecord,
  HealthLogRecord,
  JournalEntryRecord,
  MealRecord,
  MemoryRecord,
  PrayerJournalEntryRecord,
  PrayerLogRecord,
  PrayerRequestRecord,
  PrayerUpdateRecord,
  ProfileId,
  ProfileRecord,
  SavedVerseRecord,
  SleepLogRecord,
  StepLogRecord,
  TaskRecord,
  WaterLogRecord,
} from "../../lib/database/schema.ts";
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_DEFINITIONS,
} from "../achievements/logic.ts";
import {
  buildUnifiedCalendarItems,
} from "../calendar/logic.ts";
import { getAssignmentEffectiveStatus } from "../assignments/logic.ts";
import { BIBLE_BOOKS } from "../bible/bible-books.ts";
import { computeReadingStats } from "../bible/reading-logic.ts";
import {
  calculateHabitStreaks,
  isHabitRelevantToProfile,
  isHabitScheduledOnDate,
} from "../habits/logic.ts";
import { computeDailyPrayerStats, resolvePrayerStatus } from "../prayers/logic.ts";
import {
  computeFocusPeriodSummary,
  computeSessionElapsedSeconds,
  DEFAULT_DAILY_FOCUS_GOAL_MINUTES,
  resolveActivityType,
  resolveSessionStatus,
} from "../focus/logic.ts";
import { getEffectiveTaskDate, isTaskOverdue } from "../tasks/logic.ts";

export type AnalyticsDatePreset =
  | "today"
  | "last_7_days"
  | "last_30_days"
  | "this_month"
  | "previous_month"
  | "custom";

export type AnalyticsProfileScope = "all" | "female" | "male" | "shared";

export type AnalyticsReportCategory =
  | "overview"
  | "habits"
  | "bible"
  | "productivity"
  | "goals"
  | "prayers"
  | "study"
  | "wellness"
  | "meals_memories"
  | "calendar_achievements";

export type AnalyticsGranularity = "daily" | "weekly" | "monthly";

export interface AnalyticsFilters {
  preset: AnalyticsDatePreset;
  customStartDate?: string;
  customEndDate?: string;
  profileScope: AnalyticsProfileScope;
  reportCategory: AnalyticsReportCategory;
  granularity?: AnalyticsGranularity;
  activityTypeFilter?: "All" | FocusActivityType;
  dailyFocusGoalMinutes?: number;
}

export interface ResolvedDateRange {
  startDate: string;
  endDate: string;
  label: string;
  dates: string[];
  dayCount: number;
}

export function getAnalyticsLocalDateIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftAnalyticsDateIso(
  dateIso: string,
  deltaDays: number,
): string {
  const [y, m, d] = dateIso.slice(0, 10).split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getAnalyticsLocalDateIso(dt);
}

export function enumerateIsoDates(
  startIso: string,
  endIso: string,
): string[] {
  const cleanStart = startIso.slice(0, 10);
  const cleanEnd = endIso.slice(0, 10);
  if (!cleanStart || !cleanEnd || cleanStart > cleanEnd) return [];

  const result: string[] = [];
  let cursor = cleanStart;
  let guard = 0;
  while (cursor <= cleanEnd && guard < 366) {
    result.push(cursor);
    cursor = shiftAnalyticsDateIso(cursor, 1);
    guard += 1;
  }
  return result;
}

export function resolveAnalyticsDateRange(
  preset: AnalyticsDatePreset,
  todayIso: string,
  customStart?: string,
  customEnd?: string,
): ResolvedDateRange {
  const cleanToday = todayIso.slice(0, 10) || getAnalyticsLocalDateIso();
  const [y, m] = cleanToday.split("-").map(Number);

  let startDate = cleanToday;
  let endDate = cleanToday;
  let label = "Today";

  if (preset === "last_7_days") {
    startDate = shiftAnalyticsDateIso(cleanToday, -6);
    endDate = cleanToday;
    label = "Last 7 Days";
  } else if (preset === "last_30_days") {
    startDate = shiftAnalyticsDateIso(cleanToday, -29);
    endDate = cleanToday;
    label = "Last 30 Days";
  } else if (preset === "this_month") {
    startDate = `${cleanToday.slice(0, 7)}-01`;
    endDate = cleanToday;
    label = "This Month";
  } else if (preset === "previous_month") {
    const prevDt = new Date(y || 2026, (m || 1) - 2, 1);
    const prevMonthIso = `${prevDt.getFullYear()}-${String(prevDt.getMonth() + 1).padStart(2, "0")}`;
    const lastDay = new Date(
      prevDt.getFullYear(),
      prevDt.getMonth() + 1,
      0,
    ).getDate();
    startDate = `${prevMonthIso}-01`;
    endDate = `${prevMonthIso}-${String(lastDay).padStart(2, "0")}`;
    label = "Previous Month";
  } else if (preset === "custom") {
    const s = (customStart || cleanToday).slice(0, 10);
    const e = (customEnd || s).slice(0, 10);
    startDate = s <= e ? s : e;
    endDate = s <= e ? e : s;
    label = `Custom (${startDate} to ${endDate})`;
  }

  const dates = enumerateIsoDates(startDate, endDate);
  return {
    startDate,
    endDate,
    label,
    dates,
    dayCount: Math.max(1, dates.length),
  };
}

function formatShortDayLabel(dateIso: string): string {
  const [y, m, d] = dateIso.slice(0, 10).split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function matchesProfileScope(
  record: {
    createdBy: ProfileId;
    visibility: "shared" | "private";
    assignedTo?: ProfileId | "both";
  },
  scope: AnalyticsProfileScope,
  viewerProfileId: ProfileId,
): boolean {
  if (record.visibility === "private" && record.createdBy !== viewerProfileId) {
    return false;
  }
  if (scope === "all") return true;
  if (scope === "shared") {
    if (record.visibility === "private") return false;
    return !record.assignedTo || record.assignedTo === "both";
  }
  // Specific partner scope ("female" or "male"): includes their private records,
  // records assigned specifically to them, or records created by them when assignedTo is absent
  if (record.assignedTo) {
    return record.assignedTo === scope || record.assignedTo === "both";
  }
  return record.createdBy === scope;
}

function matchesHabitScope(
  habit: HabitRecord,
  scope: AnalyticsProfileScope,
  viewerProfileId: ProfileId,
): boolean {
  if (habit.visibility === "private" && habit.createdBy !== viewerProfileId) {
    return false;
  }
  if (scope === "all") return true;
  if (scope === "shared") {
    return habit.visibility === "shared" && habit.assignedTo === "both";
  }
  return isHabitRelevantToProfile(habit, scope);
}

function isInRange(dateStr: string | null | undefined, start: string, end: string): boolean {
  if (!dateStr) return false;
  const day = dateStr.slice(0, 10);
  return day >= start && day <= end;
}

export interface HabitPerformanceItem {
  habitId: string;
  title: string;
  category: string;
  scheduledCount: number;
  completedCount: number;
  missedCount: number;
  completionPercent: number;
  currentStreak: number;
  longestStreak: number;
  unitLabel: "days" | "weeks";
}

export interface AnalyticsHeatmapDay {
  date: string;
  dayNumber: number;
  scheduledCount: number;
  completedCount: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  habits: number;
  tasks: number;
  bibleReadings: number;
  prayers: number;
  total: number;
}

export interface DomainComparisonPoint {
  name: string;
  completed: number;
  remaining: number;
  percent: number;
}

export interface DonutSlicePoint {
  name: string;
  value: number;
  color: string;
}

export interface ProfileAnalyticsSummary {
  key: "female" | "male" | "shared";
  label: string;
  tasksCompleted: number;
  tasksTotal: number;
  taskCompletionPercent: number;
  habitCompletions: number;
  habitScheduled: number;
  habitPercent: number;
  bibleChaptersRead: number;
  prayerCheckIns: number;
  prayerRequestsCount: number;
  goalAveragePercent: number;
}

export interface AnalyticsDatasetInput {
  profiles: ProfileRecord[];
  habits: HabitRecord[];
  habitLogs: HabitLogRecord[];
  tasks: TaskRecord[];
  assignments: AssignmentRecord[];
  goals: GoalRecord[];
  bibleReadings: BibleReadingRecord[];
  bibleTranslations: BibleTranslationRecord[];
  bibleChapters: BibleChapterRecord[];
  bibleVerseAnnotations: BibleVerseAnnotationRecord[];
  savedVerses: SavedVerseRecord[];
  bibleNotes: BibleNoteRecord[];
  prayerRequests: PrayerRequestRecord[];
  prayerUpdates: PrayerUpdateRecord[];
  prayerLogs: PrayerLogRecord[];
  prayerJournalEntries: PrayerJournalEntryRecord[];
  focusSessions: FocusSessionRecord[];
  stepLogs?: StepLogRecord[];
  waterLogs?: WaterLogRecord[];
  sleepLogs?: SleepLogRecord[];
  healthLogs?: HealthLogRecord[];
  meals?: MealRecord[];
  memories?: MemoryRecord[];
  journalEntries?: JournalEntryRecord[];
  calendarEvents?: CalendarEventRecord[];
  achievements?: AchievementRecord[];
}

export type TrendDirection = "increasing" | "decreasing" | "flat";

export interface MetricTrendComparison {
  current: number;
  previous: number;
  delta: number;
  percentChange: number;
  direction: TrendDirection;
}

export interface ActivityExtremeDay {
  date: string;
  label: string;
  total: number;
}

export interface GranularTrendPoint {
  key: string;
  label: string;
  habits: number;
  habitsMissed: number;
  tasks: number;
  tasksPending: number;
  bibleReadings: number;
  readingMinutes: number;
  prayers: number;
  prayerJournals: number;
  focusMinutes: number;
  studyHours: number;
  steps: number;
  waterMl: number;
  sleepHours: number;
  meals: number;
  memories: number;
  journals: number;
  total: number;
}

export interface PeriodComparisonPoint {
  name: string;
  current: number;
  previous: number;
  percentChange: number;
  direction: TrendDirection;
}

export interface AnalyticsReportSnapshot {
  todayIso: string;
  range: ResolvedDateRange;
  previousRange: ResolvedDateRange;
  granularity: AnalyticsGranularity;
  filters: AnalyticsFilters;
  viewerProfileId: ProfileId;
  femaleName: string;
  maleName: string;
  trends: {
    overall: MetricTrendComparison;
    habits: MetricTrendComparison;
    bible: MetricTrendComparison;
    tasks: MetricTrendComparison;
    goals: MetricTrendComparison;
    prayers: MetricTrendComparison;
    study: MetricTrendComparison;
    wellness: MetricTrendComparison;
    meals: MetricTrendComparison;
    memories: MetricTrendComparison;
    mealsMemories: MetricTrendComparison;
  };
  extremes: {
    highestDay: ActivityExtremeDay | null;
    lowestDay: ActivityExtremeDay | null;
  };
  overview: {
    todayProgressPercent: number;
    weeklyProgressPercent: number;
    monthlyProgressPercent: number;
    rangeActivityScorePercent: number;
    totalEventsLogged: number;
    completedTasks: number;
    pendingTasks: number;
    goalAveragePercent: number;
    habitCompletionPercent: number;
    bestCurrentStreak: number;
    bestLongestStreak: number;
    bibleChaptersRead: number;
    totalPrayers: number;
    answeredPrayers: number;
    focusMinutes: number;
    focusTimerAvailable: boolean;
  };
  habits: {
    totalActive: number;
    scheduledInRange: number;
    completedInRange: number;
    missedInRange: number;
    rangeCompletionPercent: number;
    todayPercent: number;
    weeklyPercent: number;
    monthlyPercent: number;
    bestCurrentStreak: number;
    bestLongestStreak: number;
    items: HabitPerformanceItem[];
    mostConsistent: HabitPerformanceItem[];
    missedHabits: HabitPerformanceItem[];
    heatmapMonth: string;
    heatmapDays: AnalyticsHeatmapDay[];
  };
  productivity: {
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
    taskCompletionPercent: number;
    totalAssignments: number;
    completedAssignments: number;
    overdueAssignments: number;
    assignmentCompletionPercent: number;
    totalGoals: number;
    completedGoals: number;
    averageGoalProgressPercent: number;
    goals: GoalRecord[];
    focusMinutesInRange: number;
    focusSessionsCount: number;
    focusTimerAvailable: boolean;
    focusNote: string;
  };
  bible: {
    totalChaptersRead: number;
    totalChaptersInRange: number;
    readingMinutesInRange: number;
    readingConsistencyPercent: number;
    booksCompleted: number;
    totalCanonBooks: number;
    canonBooksPercent: number;
    canonChaptersPercent: number;
    currentReadingStreak: number;
    savedVersesCount: number;
    favoriteVersesCount: number;
    bibleNotesCount: number;
    webCachedChapters: number;
    webAvailableOffline: boolean;
    webHighlightsCount: number;
    webBookmarksCount: number;
    heatmapMonth: string;
    heatmapDays: AnalyticsHeatmapDay[];
  };
  study: {
    focusMinutesInRange: number;
    focusHoursInRange: number;
    focusSessionsCount: number;
    averageSessionMinutes: number;
    dailyFocusMinutes: number;
    weeklyFocusMinutes: number;
    monthlyFocusMinutes: number;
    dailyFocusGoalMinutes: number;
    goalCompletionDays: number;
    readingMinutesInRange: number;
    totalStudyMinutesInRange: number;
    totalStudyHoursInRange: number;
    focusTimerAvailable: boolean;
    focusNote: string;
    activityBreakdown: Array<{
      name: FocusActivityType;
      minutes: number;
      sessions: number;
      color: string;
    }>;
    subjectBreakdown: Array<{
      subject: string;
      minutes: number;
      sessions: number;
    }>;
    profileBreakdown: Array<{
      label: string;
      focusMinutes: number;
      sessions: number;
    }>;
  };
  wellness: {
    hasAnyRecords: boolean;
    stepLogsCount: number;
    totalStepsInRange: number;
    averageStepsPerLoggedDay: number;
    waterLogsCount: number;
    totalWaterMlInRange: number;
    sleepLogsCount: number;
    averageSleepHours: number;
    healthLogsCount: number;
    weightSeries: Array<{ date: string; label: string; value: number; unit: string }>;
    note: string;
  };
  mealsMemories: {
    hasAnyRecords: boolean;
    mealsCount: number;
    mealConsistencyPercent: number;
    memoriesCount: number;
    journalEntriesCount: number;
    profileBreakdown: Array<{
      label: string;
      meals: number;
      memories: number;
    }>;
    note: string;
  };
  prayers: {
    totalRequests: number;
    activeRequests: number;
    answeredRequests: number;
    archivedRequests: number;
    dailyCheckInsInRange: number;
    weeklyCompletionPercent: number;
    monthlyCompletionPercent: number;
    currentStreak: number;
    longestStreak: number;
    journalEntriesCount: number;
    updatesCount: number;
  };
  profileSummaries: {
    female: ProfileAnalyticsSummary;
    male: ProfileAnalyticsSummary;
    shared: ProfileAnalyticsSummary;
  };
  calendarAchievements: {
    totalScheduledEvents: number;
    completedScheduledCount: number;
    pendingScheduledCount: number;
    monthlyEventDistribution: Array<{ name: string; value: number; color: string }>;
    completedVsPending: Array<{ label: string; completed: number; pending: number }>;
    unlockedAchievementsCount: number;
    totalPossibleAchievements: number;
    achievementCategoriesBreakdown: Array<{
      category: string;
      unlocked: number;
      total: number;
      color: string;
    }>;
    achievementUnlockTimeline: Array<{
      date: string;
      count: number;
      title: string;
      category: string;
    }>;
    goalMilestonesReached: number;
    goalMilestonesTotal: number;
    milestoneConsistencyPercent: number;
  };
  charts: {
    dailyTrend: DailyTrendPoint[];
    granularTrend: GranularTrendPoint[];
    completionComparison: DomainComparisonPoint[];
    periodComparison: PeriodComparisonPoint[];
    activityDistribution: DonutSlicePoint[];
  };
}

function parseReadingChapterCount(chaptersStr: string): number {
  const clean = (chaptersStr || "").trim();
  const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(clean);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (a > 0 && b >= a) return b - a + 1;
  }
  const single = Number(clean);
  if (Number.isInteger(single) && single > 0) return 1;
  return clean ? 1 : 0;
}

function expandReadingChapterNumbers(chaptersStr: string): number[] {
  const clean = (chaptersStr || "").trim();
  const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(clean);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (a > 0 && b >= a) {
      const nums: number[] = [];
      for (let c = a; c <= Math.min(b, a + 150); c += 1) nums.push(c);
      return nums;
    }
  }
  const single = Number(clean);
  if (Number.isInteger(single) && single > 0) return [single];
  return [];
}

function computeSnapshotPercentForDates(
  dates: string[],
  habits: HabitRecord[],
  habitLogs: HabitLogRecord[],
  tasks: TaskRecord[],
  bibleReadings: BibleReadingRecord[],
  prayerLogs: PrayerLogRecord[],
  profileScope: AnalyticsProfileScope,
): number {
  if (dates.length === 0) return 0;
  const start = dates[0];
  const end = dates[dates.length - 1];

  let habitScheduled = 0;
  let habitDone = 0;
  for (const h of habits) {
    if (h.archived) continue;
    for (const d of dates) {
      if (isHabitScheduledOnDate(h, d)) {
        habitScheduled += 1;
        const done = habitLogs.some((l) => {
          if (!l.completed || l.habitId !== h.id || l.date.slice(0, 10) !== d) {
            return false;
          }
          if (profileScope === "female" || profileScope === "male") {
            return l.createdBy === profileScope;
          }
          return true;
        });
        if (done) habitDone += 1;
      }
    }
  }

  const scopedTasks = tasks.filter((t) =>
    isInRange(getEffectiveTaskDate(t), start, end),
  );
  const tasksDone = scopedTasks.filter((t) => t.completed).length;

  const totalUnits = habitScheduled + scopedTasks.length;
  const completedUnits = habitDone + tasksDone;
  if (totalUnits > 0) {
    return Math.min(100, Math.round((completedUnits / totalUnits) * 100));
  }

  // Fallback to Bible / Prayer activity if no habits or tasks were scheduled in window
  const readingsDone = bibleReadings.filter(
    (r) => r.completed !== false && isInRange(r.date, start, end),
  ).length;
  const prayerDone = prayerLogs.filter(
    (l) => l.completed && isInRange(l.date, start, end),
  ).length;
  if (readingsDone + prayerDone > 0) {
    return Math.min(
      100,
      Math.round(((readingsDone + prayerDone) / (dates.length * 2)) * 100),
    );
  }
  return 0;
}

function buildProfileSummary(
  key: "female" | "male" | "shared",
  label: string,
  dataset: AnalyticsDatasetInput,
  range: ResolvedDateRange,
  viewerProfileId: ProfileId,
): ProfileAnalyticsSummary {
  const scope: AnalyticsProfileScope = key;
  const tasks = dataset.tasks.filter(
    (t) =>
      matchesProfileScope(t, scope, viewerProfileId) &&
      isInRange(getEffectiveTaskDate(t), range.startDate, range.endDate),
  );
  const tasksCompleted = tasks.filter((t) => t.completed).length;

  const habits = dataset.habits.filter(
    (h) => !h.archived && matchesHabitScope(h, scope, viewerProfileId),
  );
  let habitScheduled = 0;
  let habitCompletions = 0;
  for (const h of habits) {
    for (const d of range.dates) {
      if (isHabitScheduledOnDate(h, d)) {
        habitScheduled += 1;
        const done = dataset.habitLogs.some((l) => {
          if (!l.completed || l.habitId !== h.id || l.date.slice(0, 10) !== d) {
            return false;
          }
          if (key === "female" || key === "male") return l.createdBy === key;
          return l.visibility === "shared";
        });
        if (done) habitCompletions += 1;
      }
    }
  }

  const bibleChaptersRead = dataset.bibleReadings
    .filter(
      (r) =>
        r.completed !== false &&
        matchesProfileScope(r, scope, viewerProfileId) &&
        isInRange(r.date, range.startDate, range.endDate),
    )
    .reduce((sum, r) => sum + parseReadingChapterCount(r.chapters), 0);

  const prayerCheckIns = dataset.prayerLogs.filter((l) => {
    if (!l.completed || !isInRange(l.date, range.startDate, range.endDate)) {
      return false;
    }
    if (key === "female" || key === "male") return l.createdBy === key;
    return l.visibility === "shared";
  }).length;

  const prayerRequestsCount = dataset.prayerRequests.filter((p) =>
    matchesProfileScope(p, scope, viewerProfileId),
  ).length;

  const goals = dataset.goals.filter((g) =>
    matchesProfileScope(g, scope, viewerProfileId),
  );
  const goalAveragePercent =
    goals.length > 0
      ? Math.round(
          goals.reduce((sum, g) => sum + (g.progressPercent || 0), 0) /
            goals.length,
        )
      : 0;

  return {
    key,
    label,
    tasksCompleted,
    tasksTotal: tasks.length,
    taskCompletionPercent:
      tasks.length > 0 ? Math.round((tasksCompleted / tasks.length) * 100) : 0,
    habitCompletions,
    habitScheduled,
    habitPercent:
      habitScheduled > 0
        ? Math.min(100, Math.round((habitCompletions / habitScheduled) * 100))
        : 0,
    bibleChaptersRead,
    prayerCheckIns,
    prayerRequestsCount,
    goalAveragePercent,
  };
}

function resolvePreviousRange(range: ResolvedDateRange): ResolvedDateRange {
  const prevEnd = shiftAnalyticsDateIso(range.startDate, -1);
  const prevStart = shiftAnalyticsDateIso(prevEnd, -(range.dayCount - 1));
  const dates = enumerateIsoDates(prevStart, prevEnd);
  return {
    startDate: prevStart,
    endDate: prevEnd,
    label: `Previous ${range.dayCount} ${range.dayCount === 1 ? "day" : "days"}`,
    dates,
    dayCount: Math.max(1, dates.length),
  };
}

function buildTrendComparison(
  current: number,
  previous: number,
): MetricTrendComparison {
  const delta = Number((current - previous).toFixed(1));
  let percentChange = 0;
  if (previous === 0) {
    percentChange = current > 0 ? 100 : 0;
  } else {
    percentChange = Math.round(((current - previous) / previous) * 100);
  }
  const direction: TrendDirection =
    delta > 0 ? "increasing" : delta < 0 ? "decreasing" : "flat";
  return {
    current: Number(current.toFixed(1)),
    previous: Number(previous.toFixed(1)),
    delta,
    percentChange,
    direction,
  };
}

function getWeekStartIso(dateIso: string): string {
  const [y, m, d] = dateIso.slice(0, 10).split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMonday);
  return getAnalyticsLocalDateIso(dt);
}

function aggregateGranularTrend(
  dailyRows: GranularTrendPoint[],
  granularity: AnalyticsGranularity,
): GranularTrendPoint[] {
  if (granularity === "daily") return dailyRows;

  const grouped = new Map<string, GranularTrendPoint>();
  for (const row of dailyRows) {
    const key =
      granularity === "weekly" ? getWeekStartIso(row.key) : row.key.slice(0, 7);
    const label =
      granularity === "weekly"
        ? `Wk ${formatShortDayLabel(key)}`
        : new Date(
            Number(key.slice(0, 4)),
            Number(key.slice(5, 7)) - 1,
            1,
          ).toLocaleDateString("en-US", { month: "short", year: "2-digit" });

    const existing = grouped.get(key) ?? {
      key,
      label,
      habits: 0,
      habitsMissed: 0,
      tasks: 0,
      tasksPending: 0,
      bibleReadings: 0,
      readingMinutes: 0,
      prayers: 0,
      prayerJournals: 0,
      focusMinutes: 0,
      studyHours: 0,
      steps: 0,
      waterMl: 0,
      sleepHours: 0,
      meals: 0,
      memories: 0,
      journals: 0,
      total: 0,
    };

    existing.habits += row.habits;
    existing.habitsMissed += row.habitsMissed;
    existing.tasks += row.tasks;
    existing.tasksPending += row.tasksPending;
    existing.bibleReadings += row.bibleReadings;
    existing.readingMinutes += row.readingMinutes;
    existing.prayers += row.prayers;
    existing.prayerJournals += row.prayerJournals;
    existing.focusMinutes += row.focusMinutes;
    existing.studyHours = Number(
      ((existing.focusMinutes + existing.readingMinutes) / 60).toFixed(2),
    );
    existing.steps += row.steps;
    existing.waterMl += row.waterMl;
    existing.sleepHours = Number((existing.sleepHours + row.sleepHours).toFixed(1));
    existing.meals += row.meals;
    existing.memories += row.memories;
    existing.journals += row.journals;
    existing.total += row.total;

    grouped.set(key, existing);
  }

  return Array.from(grouped.values());
}

/**
 * Pure analytics aggregation across all Stage 1-6 IndexedDB stores.
 */
export function computeAnalyticsReport(
  dataset: AnalyticsDatasetInput,
  filters: AnalyticsFilters,
  todayIso: string,
  viewerProfileId: ProfileId = "female",
): AnalyticsReportSnapshot {
  const cleanToday = todayIso.slice(0, 10) || getAnalyticsLocalDateIso();
  const granularity: AnalyticsGranularity = filters.granularity ?? "daily";
  const range = resolveAnalyticsDateRange(
    filters.preset,
    cleanToday,
    filters.customStartDate,
    filters.customEndDate,
  );
  const previousRange = resolvePreviousRange(range);
  const scope = filters.profileScope;

  const femaleProfile = dataset.profiles.find((p) => p.id === "female");
  const maleProfile = dataset.profiles.find((p) => p.id === "male");
  const femaleName = femaleProfile?.displayName ?? "Female Partner";
  const maleName = maleProfile?.displayName ?? "Male Partner";

  // 1. Habits
  const scopedHabits = dataset.habits.filter(
    (h) => !h.archived && matchesHabitScope(h, scope, viewerProfileId),
  );
  const scopedHabitLogs = dataset.habitLogs.filter((l) => {
    if (l.visibility === "private" && l.createdBy !== viewerProfileId) {
      return false;
    }
    if (scope === "female" || scope === "male") return l.createdBy === scope;
    if (scope === "shared") return l.visibility === "shared";
    return true;
  });

  const streakProfileFilter =
    scope === "female" || scope === "male" ? scope : undefined;

  let habitScheduledInRange = 0;
  let habitCompletedInRange = 0;
  let bestCurrentStreak = 0;
  let bestLongestStreak = 0;

  const habitItems: HabitPerformanceItem[] = scopedHabits.map((habit) => {
    let scheduledCount = 0;
    let completedCount = 0;
    for (const day of range.dates) {
      if (isHabitScheduledOnDate(habit, day)) {
        scheduledCount += 1;
        const done = scopedHabitLogs.some(
          (l) =>
            l.habitId === habit.id &&
            l.completed &&
            l.date.slice(0, 10) === day,
        );
        if (done) completedCount += 1;
      }
    }
    const missedCount = Math.max(0, scheduledCount - completedCount);
    const completionPercent =
      scheduledCount > 0
        ? Math.min(100, Math.round((completedCount / scheduledCount) * 100))
        : 0;

    const streaks = calculateHabitStreaks(
      habit,
      scopedHabitLogs,
      cleanToday,
      streakProfileFilter,
    );
    bestCurrentStreak = Math.max(bestCurrentStreak, streaks.currentStreak);
    bestLongestStreak = Math.max(bestLongestStreak, streaks.longestStreak);

    habitScheduledInRange += scheduledCount;
    habitCompletedInRange += completedCount;

    return {
      habitId: habit.id,
      title: habit.title,
      category: habit.category,
      scheduledCount,
      completedCount,
      missedCount,
      completionPercent,
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      unitLabel: streaks.unitLabel,
    };
  });

  const habitRangePercent =
    habitScheduledInRange > 0
      ? Math.min(
          100,
          Math.round((habitCompletedInRange / habitScheduledInRange) * 100),
        )
      : 0;

  const mostConsistent = [...habitItems]
    .filter((h) => h.scheduledCount > 0)
    .sort(
      (a, b) =>
        b.completionPercent - a.completionPercent ||
        b.currentStreak - a.currentStreak,
    )
    .slice(0, 5);

  const missedHabits = [...habitItems]
    .filter((h) => h.missedCount > 0)
    .sort((a, b) => b.missedCount - a.missedCount)
    .slice(0, 5);

  // Aggregate Calendar Heatmap for endDate's calendar month
  const heatmapMonth = range.endDate.slice(0, 7);
  const [hy, hm] = heatmapMonth.split("-").map(Number);
  const daysInHeatmapMonth = new Date(hy || 2026, hm || 1, 0).getDate();
  const heatmapDays: AnalyticsHeatmapDay[] = [];
  for (let d = 1; d <= daysInHeatmapMonth; d += 1) {
    const dateIso = `${heatmapMonth}-${String(d).padStart(2, "0")}`;
    let dayScheduled = 0;
    let dayCompleted = 0;
    for (const habit of scopedHabits) {
      if (isHabitScheduledOnDate(habit, dateIso)) {
        dayScheduled += 1;
        const done = scopedHabitLogs.some(
          (l) =>
            l.habitId === habit.id &&
            l.completed &&
            l.date.slice(0, 10) === dateIso,
        );
        if (done) dayCompleted += 1;
      }
    }
    const ratio = dayScheduled > 0 ? dayCompleted / dayScheduled : 0;
    const intensity: 0 | 1 | 2 | 3 | 4 =
      dayCompleted === 0
        ? 0
        : ratio >= 1
          ? 4
          : ratio >= 0.66
            ? 3
            : ratio >= 0.33
              ? 2
              : 1;
    heatmapDays.push({
      date: dateIso,
      dayNumber: d,
      scheduledCount: dayScheduled,
      completedCount: dayCompleted,
      intensity,
    });
  }

  // 2. Tasks, Assignments, Goals & Focus Time
  const scopedAllTasks = dataset.tasks.filter((t) =>
    matchesProfileScope(t, scope, viewerProfileId),
  );
  const tasksInRange = scopedAllTasks.filter((t) =>
    isInRange(getEffectiveTaskDate(t), range.startDate, range.endDate),
  );
  const completedTasks = tasksInRange.filter((t) => t.completed).length;
  const pendingTasks = tasksInRange.filter((t) => !t.completed).length;
  const overdueTasks = tasksInRange.filter((t) =>
    isTaskOverdue(t, cleanToday),
  ).length;
  const taskCompletionPercent =
    tasksInRange.length > 0
      ? Math.round((completedTasks / tasksInRange.length) * 100)
      : 0;

  const scopedAssignments = dataset.assignments.filter(
    (a) =>
      matchesProfileScope(a, scope, viewerProfileId) &&
      isInRange(a.dueDate, range.startDate, range.endDate),
  );
  const completedAssignments = scopedAssignments.filter((a) => {
    const eff = getAssignmentEffectiveStatus(a, cleanToday);
    return eff === "completed" || eff === "submitted";
  }).length;
  const overdueAssignments = scopedAssignments.filter(
    (a) => getAssignmentEffectiveStatus(a, cleanToday) === "overdue",
  ).length;
  const assignmentCompletionPercent =
    scopedAssignments.length > 0
      ? Math.round((completedAssignments / scopedAssignments.length) * 100)
      : 0;

  const scopedGoals = dataset.goals.filter((g) => {
    if (!matchesProfileScope(g, scope, viewerProfileId)) return false;
    const goalStart = (g.startDate ?? `${g.month}-01`).slice(0, 10);
    const goalEnd = (g.targetDate ?? `${g.month}-28`).slice(0, 10);
    return goalEnd >= range.startDate && goalStart <= range.endDate;
  });
  const completedGoals = scopedGoals.filter((g) => g.completed).length;
  const averageGoalProgressPercent =
    scopedGoals.length > 0
      ? Math.round(
          scopedGoals.reduce((sum, g) => sum + (g.progressPercent || 0), 0) /
            scopedGoals.length,
        )
      : 0;

  const activityFilter = filters.activityTypeFilter ?? "All";
  const dailyGoalMinutes =
    filters.dailyFocusGoalMinutes ?? DEFAULT_DAILY_FOCUS_GOAL_MINUTES;

  const allCompletedFocusSessions = dataset.focusSessions.filter((s) => {
    if (resolveSessionStatus(s) !== "completed") return false;
    if (!matchesProfileScope(s, scope, viewerProfileId)) return false;
    if (activityFilter !== "All" && resolveActivityType(s) !== activityFilter) {
      return false;
    }
    return true;
  });

  const scopedFocusSessions = allCompletedFocusSessions.filter((s) =>
    isInRange(s.date, range.startDate, range.endDate),
  );
  const focusSecondsInRange = scopedFocusSessions.reduce(
    (sum, s) => sum + computeSessionElapsedSeconds(s),
    0,
  );
  const focusMinutesInRange = Number((focusSecondsInRange / 60).toFixed(1));
  const focusTimerAvailable = scopedFocusSessions.length > 0;
  const focusPeriodSummary = computeFocusPeriodSummary(
    allCompletedFocusSessions,
    cleanToday,
    viewerProfileId,
    scope,
  );
  const focusRangePeriod = computeFocusPeriodSummary(
    scopedFocusSessions,
    cleanToday,
    viewerProfileId,
    scope,
  );
  const activityColors: Record<FocusActivityType, string> = {
    Study: "#6CA6DF",
    Reading: "#9B7EDE",
    "Bible Study": "#65B891",
    Assignment: "#E88DAE",
    Research: "#F3B89A",
    Other: "#B5B2C2",
  };

  // 3. Bible & Faith Analytics
  const allCompletedReadings = dataset.bibleReadings.filter(
    (r) =>
      r.completed !== false && matchesProfileScope(r, scope, viewerProfileId),
  );
  const rangeReadings = allCompletedReadings.filter((r) =>
    isInRange(r.date, range.startDate, range.endDate),
  );
  const totalChaptersRead = allCompletedReadings.reduce(
    (sum, r) => sum + parseReadingChapterCount(r.chapters),
    0,
  );
  const totalChaptersInRange = rangeReadings.reduce(
    (sum, r) => sum + parseReadingChapterCount(r.chapters),
    0,
  );
  const readingMinutesInRange = rangeReadings.reduce(
    (sum, r) => sum + (r.durationMinutes || 0),
    0,
  );

  const completedChaptersByBook = new Map<string, Set<number>>();
  const uniqueChapterKeys = new Set<string>();
  for (const r of allCompletedReadings) {
    const chNums = expandReadingChapterNumbers(r.chapters);
    const set = completedChaptersByBook.get(r.book) ?? new Set<number>();
    for (const ch of chNums) {
      set.add(ch);
      uniqueChapterKeys.add(`${r.book}:${ch}`);
    }
    completedChaptersByBook.set(r.book, set);
  }

  let booksCompleted = 0;
  for (const bookMeta of BIBLE_BOOKS) {
    const seen = completedChaptersByBook.get(bookMeta.name);
    if (seen && seen.size >= bookMeta.chapters) {
      booksCompleted += 1;
    }
  }

  const readingStats = computeReadingStats(allCompletedReadings, cleanToday);
  const scopedVerses = dataset.savedVerses.filter((v) =>
    matchesProfileScope(v, scope, viewerProfileId),
  );
  const scopedBibleNotes = dataset.bibleNotes.filter(
    (n) =>
      matchesProfileScope(n, scope, viewerProfileId) &&
      isInRange(n.date, range.startDate, range.endDate),
  );

  const webMeta = dataset.bibleTranslations.find((t) => t.code === "WEB");
  const webCachedChapters = dataset.bibleChapters.filter(
    (c) => c.translationCode === "WEB",
  ).length;
  const webAnnotations = dataset.bibleVerseAnnotations.filter(
    (a) =>
      a.translationCode === "WEB" &&
      matchesProfileScope(a, scope, viewerProfileId),
  );

  // 4. Prayer Analytics
  const scopedPrayers = dataset.prayerRequests.filter((p) =>
    matchesProfileScope(p, scope, viewerProfileId),
  );
  const activeRequests = scopedPrayers.filter(
    (p) => resolvePrayerStatus(p) === "active",
  ).length;
  const answeredRequests = scopedPrayers.filter(
    (p) => resolvePrayerStatus(p) === "answered",
  ).length;
  const archivedRequests = scopedPrayers.filter(
    (p) => resolvePrayerStatus(p) === "archived",
  ).length;

  const scopedPrayerLogs = dataset.prayerLogs.filter((l) => {
    if (l.visibility === "private" && l.createdBy !== viewerProfileId) {
      return false;
    }
    if (scope === "female" || scope === "male") return l.createdBy === scope;
    if (scope === "shared") return l.visibility === "shared";
    return true;
  });
  const prayerTracker = computeDailyPrayerStats(
    scopedPrayerLogs,
    cleanToday,
    streakProfileFilter,
    "daily",
  );
  const dailyCheckInsInRange = scopedPrayerLogs.filter(
    (l) => l.completed && isInRange(l.date, range.startDate, range.endDate),
  ).length;

  const scopedPrayerJournals = dataset.prayerJournalEntries.filter(
    (j) =>
      matchesProfileScope(j, scope, viewerProfileId) &&
      isInRange(j.date, range.startDate, range.endDate),
  );
  const scopedPrayerUpdates = dataset.prayerUpdates.filter(
    (u) =>
      (u.visibility === "shared" || u.createdBy === viewerProfileId) &&
      isInRange(u.date, range.startDate, range.endDate),
  );

  // Bible heatmap & consistency
  const readingDatesSet = new Set(
    rangeReadings.map((r) => r.date.slice(0, 10)),
  );
  const readingConsistencyPercent = Math.min(
    100,
    Math.round((readingDatesSet.size / range.dayCount) * 100),
  );
  const bibleHeatmapDays: AnalyticsHeatmapDay[] = [];
  for (let d = 1; d <= daysInHeatmapMonth; d += 1) {
    const dateIso = `${heatmapMonth}-${String(d).padStart(2, "0")}`;
    const chaptersOnDay = allCompletedReadings
      .filter((r) => r.date.slice(0, 10) === dateIso)
      .reduce((sum, r) => sum + parseReadingChapterCount(r.chapters), 0);
    const intensity: 0 | 1 | 2 | 3 | 4 =
      chaptersOnDay === 0
        ? 0
        : chaptersOnDay >= 4
          ? 4
          : chaptersOnDay >= 3
            ? 3
            : chaptersOnDay >= 2
              ? 2
              : 1;
    bibleHeatmapDays.push({
      date: dateIso,
      dayNumber: d,
      scheduledCount: 1,
      completedCount: chaptersOnDay,
      intensity,
    });
  }

  // 4b. Read-only Stage 8 & 9 Store Integrations (only actual existing records)
  const scopedSteps = (dataset.stepLogs ?? []).filter(
    (s) =>
      matchesProfileScope(s, scope, viewerProfileId) &&
      isInRange(s.date, range.startDate, range.endDate),
  );
  const scopedWater = (dataset.waterLogs ?? []).filter(
    (w) =>
      matchesProfileScope(w, scope, viewerProfileId) &&
      isInRange(w.date, range.startDate, range.endDate),
  );
  const scopedSleep = (dataset.sleepLogs ?? []).filter(
    (s) =>
      matchesProfileScope(s, scope, viewerProfileId) &&
      isInRange(s.date, range.startDate, range.endDate),
  );
  const scopedHealth = (dataset.healthLogs ?? []).filter(
    (h) =>
      matchesProfileScope(h, scope, viewerProfileId) &&
      isInRange(h.date, range.startDate, range.endDate),
  );

  const totalStepsInRange = scopedSteps.reduce((sum, s) => sum + (s.steps || 0), 0);
  const averageStepsPerLoggedDay =
    scopedSteps.length > 0 ? Math.round(totalStepsInRange / scopedSteps.length) : 0;
  const totalWaterMlInRange = scopedWater.reduce(
    (sum, w) => sum + (w.milliliters || 0),
    0,
  );
  const averageSleepHours =
    scopedSleep.length > 0
      ? Number(
          (
            scopedSleep.reduce((sum, s) => sum + (s.hours || 0), 0) /
            scopedSleep.length
          ).toFixed(1),
        )
      : 0;
  const wellnessHasRecords =
    scopedSteps.length +
      scopedWater.length +
      scopedSleep.length +
      scopedHealth.length >
    0;

  const weightSeries = scopedHealth
    .filter((h) => h.category === "weight")
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.updatedAt.localeCompare(b.updatedAt))
    .map((h) => ({
      date: h.date.slice(0, 10),
      label: formatShortDayLabel(h.date),
      value: h.value,
      unit: h.unit,
    }));

  const scopedMeals = (dataset.meals ?? []).filter(
    (m) =>
      matchesProfileScope(m, scope, viewerProfileId) &&
      isInRange(m.date, range.startDate, range.endDate),
  );
  const scopedMemories = (dataset.memories ?? []).filter(
    (m) =>
      matchesProfileScope(m, scope, viewerProfileId) &&
      isInRange(m.date, range.startDate, range.endDate),
  );
  const scopedJournals = (dataset.journalEntries ?? []).filter(
    (j) =>
      matchesProfileScope(j, scope, viewerProfileId) &&
      isInRange(j.date, range.startDate, range.endDate),
  );
  const mealDaysCount = new Set(scopedMeals.map((m) => m.date.slice(0, 10))).size;
  const mealConsistencyPercent = Math.min(
    100,
    Math.round((mealDaysCount / range.dayCount) * 100),
  );
  const mealsMemoriesHasRecords =
    scopedMeals.length + scopedMemories.length + scopedJournals.length > 0;

  // 4c. Previous-period comparison metrics & trends
  const prevHabitPercent = computeSnapshotPercentForDates(
    previousRange.dates,
    scopedHabits,
    scopedHabitLogs,
    [],
    [],
    [],
    scope,
  );
  const prevHabitsCompleted = scopedHabitLogs.filter(
    (l) =>
      l.completed &&
      isInRange(l.date, previousRange.startDate, previousRange.endDate),
  ).length;
  const prevTasksCompleted = scopedAllTasks.filter(
    (t) =>
      t.completed &&
      isInRange(
        getEffectiveTaskDate(t),
        previousRange.startDate,
        previousRange.endDate,
      ),
  ).length;
  const prevReadings = allCompletedReadings.filter((r) =>
    isInRange(r.date, previousRange.startDate, previousRange.endDate),
  );
  const prevBibleChapters = prevReadings.reduce(
    (sum, r) => sum + parseReadingChapterCount(r.chapters),
    0,
  );
  const prevReadingMinutes = prevReadings.reduce(
    (sum, r) => sum + (r.durationMinutes || 0),
    0,
  );
  const prevPrayers = scopedPrayerLogs.filter(
    (l) =>
      l.completed &&
      isInRange(l.date, previousRange.startDate, previousRange.endDate),
  ).length;
  const prevPrayerJournals = dataset.prayerJournalEntries.filter(
    (j) =>
      matchesProfileScope(j, scope, viewerProfileId) &&
      isInRange(j.date, previousRange.startDate, previousRange.endDate),
  ).length;
  const prevFocusMinutes = dataset.focusSessions
    .filter((s) => {
      if (resolveSessionStatus(s) !== "completed") return false;
      if (!matchesProfileScope(s, scope, viewerProfileId)) return false;
      if (activityFilter !== "All" && resolveActivityType(s) !== activityFilter) {
        return false;
      }
      return isInRange(s.date, previousRange.startDate, previousRange.endDate);
    })
    .reduce(
      (sum, s) => sum + computeSessionElapsedSeconds(s) / 60,
      0,
    );
  const prevGoals = dataset.goals.filter((g) => {
    if (!matchesProfileScope(g, scope, viewerProfileId)) return false;
    const goalStart = (g.startDate ?? `${g.month}-01`).slice(0, 10);
    const goalEnd = (g.targetDate ?? `${g.month}-28`).slice(0, 10);
    return goalEnd >= previousRange.startDate && goalStart <= previousRange.endDate;
  });
  const prevGoalsAvg =
    prevGoals.length > 0
      ? Math.round(
          prevGoals.reduce((sum, g) => sum + (g.progressPercent || 0), 0) /
            prevGoals.length,
        )
      : 0;
  const prevWellnessCount =
    (dataset.stepLogs ?? []).filter(
      (s) =>
        matchesProfileScope(s, scope, viewerProfileId) &&
        isInRange(s.date, previousRange.startDate, previousRange.endDate),
    ).length +
    (dataset.waterLogs ?? []).filter(
      (w) =>
        matchesProfileScope(w, scope, viewerProfileId) &&
        isInRange(w.date, previousRange.startDate, previousRange.endDate),
    ).length +
    (dataset.sleepLogs ?? []).filter(
      (s) =>
        matchesProfileScope(s, scope, viewerProfileId) &&
        isInRange(s.date, previousRange.startDate, previousRange.endDate),
    ).length +
    (dataset.healthLogs ?? []).filter(
      (h) =>
        matchesProfileScope(h, scope, viewerProfileId) &&
        isInRange(h.date, previousRange.startDate, previousRange.endDate),
    ).length;
  const prevMealsCount = (dataset.meals ?? []).filter(
    (m) =>
      matchesProfileScope(m, scope, viewerProfileId) &&
      isInRange(m.date, previousRange.startDate, previousRange.endDate),
  ).length;
  const prevMemoriesCount = (dataset.memories ?? []).filter(
    (m) =>
      matchesProfileScope(m, scope, viewerProfileId) &&
      isInRange(m.date, previousRange.startDate, previousRange.endDate),
  ).length;
  const prevJournalsCount = (dataset.journalEntries ?? []).filter(
    (j) =>
      matchesProfileScope(j, scope, viewerProfileId) &&
      isInRange(j.date, previousRange.startDate, previousRange.endDate),
  ).length;
  const prevMealsMemoriesCount =
    prevMealsCount + prevMemoriesCount + prevJournalsCount;

  // 5. Today / Weekly / Monthly Snapshots
  const todayProgressPercent = computeSnapshotPercentForDates(
    [cleanToday],
    scopedHabits,
    scopedHabitLogs,
    scopedAllTasks,
    allCompletedReadings,
    scopedPrayerLogs,
    scope,
  );
  const weeklyDates = enumerateIsoDates(
    shiftAnalyticsDateIso(cleanToday, -6),
    cleanToday,
  );
  const weeklyProgressPercent = computeSnapshotPercentForDates(
    weeklyDates,
    scopedHabits,
    scopedHabitLogs,
    scopedAllTasks,
    allCompletedReadings,
    scopedPrayerLogs,
    scope,
  );
  const monthlyDates = enumerateIsoDates(
    `${cleanToday.slice(0, 7)}-01`,
    cleanToday,
  );
  const monthlyProgressPercent = computeSnapshotPercentForDates(
    monthlyDates,
    scopedHabits,
    scopedHabitLogs,
    scopedAllTasks,
    allCompletedReadings,
    scopedPrayerLogs,
    scope,
  );
  const rangeActivityScorePercent = computeSnapshotPercentForDates(
    range.dates,
    scopedHabits,
    scopedHabitLogs,
    scopedAllTasks,
    allCompletedReadings,
    scopedPrayerLogs,
    scope,
  );

  // 6. Chart Series (daily + weekly/monthly granular + extremes + period comparison)
  const granularDailyRows: GranularTrendPoint[] = range.dates.map((dateIso) => {
    let dayHabitDone = 0;
    let dayHabitScheduled = 0;
    for (const h of scopedHabits) {
      if (isHabitScheduledOnDate(h, dateIso)) {
        dayHabitScheduled += 1;
        if (
          scopedHabitLogs.some(
            (l) =>
              l.completed &&
              l.habitId === h.id &&
              l.date.slice(0, 10) === dateIso,
          )
        ) {
          dayHabitDone += 1;
        }
      }
    }
    const dayTasksDone = scopedAllTasks.filter(
      (t) => t.completed && getEffectiveTaskDate(t) === dateIso,
    ).length;
    const dayTasksPending = scopedAllTasks.filter(
      (t) => !t.completed && getEffectiveTaskDate(t) === dateIso,
    ).length;
    const dayReadings = rangeReadings.filter(
      (r) => r.date.slice(0, 10) === dateIso,
    );
    const dayBibleCount = dayReadings.reduce(
      (sum, r) => sum + parseReadingChapterCount(r.chapters),
      0,
    );
    const dayReadingMinutes = dayReadings.reduce(
      (sum, r) => sum + (r.durationMinutes || 0),
      0,
    );
    const dayPrayers = scopedPrayerLogs.filter(
      (l) => l.completed && l.date.slice(0, 10) === dateIso,
    ).length;
    const dayPrayerJournals = scopedPrayerJournals.filter(
      (j) => j.date.slice(0, 10) === dateIso,
    ).length;
    const dayFocusSeconds = scopedFocusSessions
      .filter((s) => s.date.slice(0, 10) === dateIso)
      .reduce((sum, s) => sum + computeSessionElapsedSeconds(s), 0);
    const dayFocusMinutes = Number((dayFocusSeconds / 60).toFixed(1));
    const daySteps = scopedSteps
      .filter((s) => s.date.slice(0, 10) === dateIso)
      .reduce((sum, s) => sum + (s.steps || 0), 0);
    const dayWater = scopedWater
      .filter((w) => w.date.slice(0, 10) === dateIso)
      .reduce((sum, w) => sum + (w.milliliters || 0), 0);
    const daySleepEntries = scopedSleep.filter(
      (s) => s.date.slice(0, 10) === dateIso,
    );
    const daySleepHours =
      daySleepEntries.length > 0
        ? Number(
            (
              daySleepEntries.reduce((sum, s) => sum + (s.hours || 0), 0) /
              daySleepEntries.length
            ).toFixed(1),
          )
        : 0;
    const dayMeals = scopedMeals.filter(
      (m) => m.date.slice(0, 10) === dateIso,
    ).length;
    const dayMemories = scopedMemories.filter(
      (m) => m.date.slice(0, 10) === dateIso,
    ).length;
    const dayJournals = scopedJournals.filter(
      (j) => j.date.slice(0, 10) === dateIso,
    ).length;

    const total =
      dayHabitDone +
      dayTasksDone +
      dayBibleCount +
      dayPrayers +
      dayPrayerJournals;

    return {
      key: dateIso,
      label: formatShortDayLabel(dateIso),
      habits: dayHabitDone,
      habitsMissed: Math.max(0, dayHabitScheduled - dayHabitDone),
      tasks: dayTasksDone,
      tasksPending: dayTasksPending,
      bibleReadings: dayBibleCount,
      readingMinutes: dayReadingMinutes,
      prayers: dayPrayers + dayPrayerJournals,
      prayerJournals: dayPrayerJournals,
      focusMinutes: dayFocusMinutes,
      studyHours: Number(
        ((dayFocusMinutes + dayReadingMinutes) / 60).toFixed(2),
      ),
      steps: daySteps,
      waterMl: dayWater,
      sleepHours: daySleepHours,
      meals: dayMeals,
      memories: dayMemories,
      journals: dayJournals,
      total,
    };
  });

  const dailyTrend: DailyTrendPoint[] = granularDailyRows.map((row) => ({
    date: row.key,
    label: row.label,
    habits: row.habits,
    tasks: row.tasks,
    bibleReadings: row.bibleReadings,
    prayers: row.prayers,
    total: row.total,
  }));

  const granularTrend = aggregateGranularTrend(granularDailyRows, granularity);

  const totalEventsLogged =
    habitCompletedInRange +
    completedTasks +
    totalChaptersInRange +
    dailyCheckInsInRange +
    scopedPrayerJournals.length;
  const prevTotalEvents =
    prevHabitsCompleted +
    prevTasksCompleted +
    prevBibleChapters +
    prevPrayers +
    prevPrayerJournals;

  let highestDay: ActivityExtremeDay | null = null;
  let lowestDay: ActivityExtremeDay | null = null;
  if (totalEventsLogged > 0 && dailyTrend.length > 0) {
    highestDay = dailyTrend.reduce<ActivityExtremeDay>(
      (best, cur) =>
        cur.total > best.total
          ? { date: cur.date, label: cur.label, total: cur.total }
          : best,
      {
        date: dailyTrend[0].date,
        label: dailyTrend[0].label,
        total: dailyTrend[0].total,
      },
    );
    lowestDay = dailyTrend.reduce<ActivityExtremeDay>(
      (worst, cur) =>
        cur.total < worst.total
          ? { date: cur.date, label: cur.label, total: cur.total }
          : worst,
      {
        date: dailyTrend[0].date,
        label: dailyTrend[0].label,
        total: dailyTrend[0].total,
      },
    );
  }

  const totalStudyMinutesInRange = focusMinutesInRange + readingMinutesInRange;
  const prevTotalStudyMinutes = prevFocusMinutes + prevReadingMinutes;
  const currentWellnessCount =
    scopedSteps.length +
    scopedWater.length +
    scopedSleep.length +
    scopedHealth.length;
  const currentMealsMemoriesCount =
    scopedMeals.length + scopedMemories.length + scopedJournals.length;

  const trends = {
    overall: buildTrendComparison(totalEventsLogged, prevTotalEvents),
    habits: buildTrendComparison(habitRangePercent, prevHabitPercent),
    bible: buildTrendComparison(totalChaptersInRange, prevBibleChapters),
    tasks: buildTrendComparison(completedTasks, prevTasksCompleted),
    goals: buildTrendComparison(averageGoalProgressPercent, prevGoalsAvg),
    prayers: buildTrendComparison(
      dailyCheckInsInRange + scopedPrayerJournals.length,
      prevPrayers + prevPrayerJournals,
    ),
    study: buildTrendComparison(totalStudyMinutesInRange, prevTotalStudyMinutes),
    wellness: buildTrendComparison(currentWellnessCount, prevWellnessCount),
    meals: buildTrendComparison(scopedMeals.length, prevMealsCount),
    memories: buildTrendComparison(scopedMemories.length, prevMemoriesCount),
    mealsMemories: buildTrendComparison(
      currentMealsMemoriesCount,
      prevMealsMemoriesCount,
    ),
  };

  const countMealsForScope = (s: AnalyticsProfileScope) =>
    (dataset.meals ?? []).filter(
      (m) =>
        matchesProfileScope(m, s, viewerProfileId) &&
        isInRange(m.date, range.startDate, range.endDate),
    ).length;
  const countMemoriesForScope = (s: AnalyticsProfileScope) =>
    (dataset.memories ?? []).filter(
      (m) =>
        matchesProfileScope(m, s, viewerProfileId) &&
        isInRange(m.date, range.startDate, range.endDate),
    ).length;

  const mealsMemoriesProfileBreakdown = [
    {
      label: femaleName,
      meals: countMealsForScope("female"),
      memories: countMemoriesForScope("female"),
    },
    {
      label: maleName,
      meals: countMealsForScope("male"),
      memories: countMemoriesForScope("male"),
    },
    {
      label: "Shared / Both",
      meals: countMealsForScope("shared"),
      memories: countMemoriesForScope("shared"),
    },
  ];

  const habitCountTrend = buildTrendComparison(
    habitCompletedInRange,
    prevHabitsCompleted,
  );
  const periodComparison: PeriodComparisonPoint[] = [
    {
      name: "Habits",
      current: habitCompletedInRange,
      previous: prevHabitsCompleted,
      percentChange: habitCountTrend.percentChange,
      direction: habitCountTrend.direction,
    },
    {
      name: "Tasks",
      current: completedTasks,
      previous: prevTasksCompleted,
      percentChange: trends.tasks.percentChange,
      direction: trends.tasks.direction,
    },
    {
      name: "Bible",
      current: totalChaptersInRange,
      previous: prevBibleChapters,
      percentChange: trends.bible.percentChange,
      direction: trends.bible.direction,
    },
    {
      name: "Prayers",
      current: dailyCheckInsInRange + scopedPrayerJournals.length,
      previous: prevPrayers + prevPrayerJournals,
      percentChange: trends.prayers.percentChange,
      direction: trends.prayers.direction,
    },
    {
      name: "Study (min)",
      current: totalStudyMinutesInRange,
      previous: prevTotalStudyMinutes,
      percentChange: trends.study.percentChange,
      direction: trends.study.direction,
    },
  ];

  const completionComparison: DomainComparisonPoint[] = [
    {
      name: "Habits",
      completed: habitCompletedInRange,
      remaining: Math.max(0, habitScheduledInRange - habitCompletedInRange),
      percent: habitRangePercent,
    },
    {
      name: "Tasks",
      completed: completedTasks,
      remaining: pendingTasks,
      percent: taskCompletionPercent,
    },
    {
      name: "Assignments",
      completed: completedAssignments,
      remaining: Math.max(0, scopedAssignments.length - completedAssignments),
      percent: assignmentCompletionPercent,
    },
    {
      name: "Goals",
      completed: completedGoals,
      remaining: Math.max(0, scopedGoals.length - completedGoals),
      percent: averageGoalProgressPercent,
    },
    {
      name: "Prayers",
      completed: answeredRequests,
      remaining: activeRequests,
      percent:
        activeRequests + answeredRequests > 0
          ? Math.round((answeredRequests / (activeRequests + answeredRequests)) * 100)
          : 0,
    },
  ];

  const activityDistribution: DonutSlicePoint[] = [
    { name: "Habits", value: habitCompletedInRange, color: "#E88DAE" },
    { name: "Tasks", value: completedTasks, color: "#9CC2EC" },
    { name: "Bible Chapters", value: totalChaptersInRange, color: "#B8A6EA" },
    {
      name: "Prayers & Journal",
      value: dailyCheckInsInRange + scopedPrayerJournals.length,
      color: "#98D5B9",
    },
  ].filter((slice) => slice.value > 0);

  const calendarItemsInRange = buildUnifiedCalendarItems(
    {
      calendarEvents: dataset.calendarEvents ?? [],
      tasks: dataset.tasks,
      assignments: dataset.assignments,
      goals: dataset.goals,
      habits: dataset.habits,
      habitLogs: dataset.habitLogs,
      bibleReadings: dataset.bibleReadings,
      biblePlans: [],
      prayerRequests: dataset.prayerRequests,
      focusSessions: dataset.focusSessions,
    },
    {
      viewerProfileId,
      visibleDates: range.dates,
      todayIso: cleanToday,
    },
  ).filter((item) => {
    if (filters.profileScope === "all") return true;
    if (filters.profileScope === "shared") return item.assignedTo === "both";
    return (
      item.assignedTo === "both" ||
      item.assignedTo === filters.profileScope
    );
  });

  const calendarCategoryColors: Record<string, string> = {
    Personal: "#F8DFE9",
    Study: "#DFECFA",
    Work: "#FFF8EC",
    Bible: "#E8E1FA",
    Prayer: "#F5C6D8",
    Health: "#DDF1E8",
    Important: "#FCE8D8",
    Other: "#E5E7EB",
  };

  const categoryCountMap = new Map<string, number>();
  for (const item of calendarItemsInRange) {
    categoryCountMap.set(
      item.category,
      (categoryCountMap.get(item.category) ?? 0) + 1,
    );
  }
  const monthlyEventDistribution = Array.from(categoryCountMap.entries()).map(
    ([name, value]) => ({
      name,
      value,
      color: calendarCategoryColors[name] ?? "#DFECFA",
    }),
  );

  const countModuleStatus = (source: string, label: string) => {
    const subset = calendarItemsInRange.filter((i) => i.source === source);
    const completed = subset.filter((i) => i.completed).length;
    const pending = subset.length - completed;
    return { label, completed, pending };
  };
  const completedVsPending = [
    countModuleStatus("task", "Tasks"),
    countModuleStatus("assignment", "Assignments"),
    countModuleStatus("habit", "Habits"),
    countModuleStatus("bible_reading", "Bible"),
    countModuleStatus("personal_event", "Events"),
  ].filter((row) => row.completed + row.pending > 0);

  const completedScheduledCount = calendarItemsInRange.filter(
    (i) => i.completed,
  ).length;
  const pendingScheduledCount =
    calendarItemsInRange.length - completedScheduledCount;

  const scopedAchievementRows = (dataset.achievements ?? []).filter((a) => {
    const owner = a.profileId ?? a.createdBy;
    if (filters.profileScope === "female") return owner === "female";
    if (filters.profileScope === "male") return owner === "male";
    return true;
  });
  const uniqueUnlockedCodes = new Set(
    scopedAchievementRows.map((a) => a.code),
  );
  const achievementCategoryColors = [
    "#65B891",
    "#6CA6DF",
    "#B8A6EA",
    "#E285A8",
    "#F3B89A",
    "#7CC8A2",
    "#E9C87B",
    "#ECA8B8",
  ];
  const achievementCategoriesBreakdown = ACHIEVEMENT_CATEGORIES.map(
    (cat, idx) => {
      const total = ACHIEVEMENT_DEFINITIONS.filter(
        (d) => d.category === cat,
      ).length;
      const unlocked = ACHIEVEMENT_DEFINITIONS.filter(
        (d) => d.category === cat && uniqueUnlockedCodes.has(d.code),
      ).length;
      return {
        category: cat,
        unlocked,
        total,
        color: achievementCategoryColors[idx % achievementCategoryColors.length],
      };
    },
  );

  const unlockTimelineMap = new Map<
    string,
    { date: string; count: number; title: string; category: string }
  >();
  for (const row of scopedAchievementRows) {
    const day = row.unlockedAt.slice(0, 10);
    const prev = unlockTimelineMap.get(day);
    if (prev) {
      prev.count += 1;
    } else {
      unlockTimelineMap.set(day, {
        date: day,
        count: 1,
        title: row.title,
        category: row.category,
      });
    }
  }
  const achievementUnlockTimeline = Array.from(unlockTimelineMap.values()).sort(
    (a, b) => a.date.localeCompare(b.date),
  );

  let goalMilestonesReached = 0;
  let goalMilestonesTotal = 0;
  for (const g of dataset.goals) {
    if (!matchesProfileScope(g, filters.profileScope, viewerProfileId)) {
      continue;
    }
    for (const ms of g.milestones ?? []) {
      goalMilestonesTotal += 1;
      if (ms.reached) goalMilestonesReached += 1;
    }
  }
  const milestoneConsistencyPercent =
    goalMilestonesTotal > 0
      ? Math.round((goalMilestonesReached / goalMilestonesTotal) * 100)
      : 0;

  return {
    todayIso: cleanToday,
    range,
    previousRange,
    granularity,
    filters: { ...filters, granularity },
    viewerProfileId,
    femaleName,
    maleName,
    trends,
    extremes: {
      highestDay,
      lowestDay,
    },
    overview: {
      todayProgressPercent,
      weeklyProgressPercent,
      monthlyProgressPercent,
      rangeActivityScorePercent,
      totalEventsLogged,
      completedTasks,
      pendingTasks,
      goalAveragePercent: averageGoalProgressPercent,
      habitCompletionPercent: habitRangePercent,
      bestCurrentStreak,
      bestLongestStreak,
      bibleChaptersRead: totalChaptersRead,
      totalPrayers: scopedPrayers.length,
      answeredPrayers: answeredRequests,
      focusMinutes: focusMinutesInRange,
      focusTimerAvailable,
    },
    habits: {
      totalActive: scopedHabits.length,
      scheduledInRange: habitScheduledInRange,
      completedInRange: habitCompletedInRange,
      missedInRange: Math.max(0, habitScheduledInRange - habitCompletedInRange),
      rangeCompletionPercent: habitRangePercent,
      todayPercent: computeSnapshotPercentForDates(
        [cleanToday],
        scopedHabits,
        scopedHabitLogs,
        [],
        [],
        [],
        scope,
      ),
      weeklyPercent: computeSnapshotPercentForDates(
        weeklyDates,
        scopedHabits,
        scopedHabitLogs,
        [],
        [],
        [],
        scope,
      ),
      monthlyPercent: computeSnapshotPercentForDates(
        monthlyDates,
        scopedHabits,
        scopedHabitLogs,
        [],
        [],
        [],
        scope,
      ),
      bestCurrentStreak,
      bestLongestStreak,
      items: habitItems,
      mostConsistent,
      missedHabits,
      heatmapMonth,
      heatmapDays,
    },
    productivity: {
      totalTasks: tasksInRange.length,
      completedTasks,
      pendingTasks,
      overdueTasks,
      taskCompletionPercent,
      totalAssignments: scopedAssignments.length,
      completedAssignments,
      overdueAssignments,
      assignmentCompletionPercent,
      totalGoals: scopedGoals.length,
      completedGoals,
      averageGoalProgressPercent,
      goals: scopedGoals,
      focusMinutesInRange,
      focusSessionsCount: scopedFocusSessions.length,
      focusTimerAvailable,
      focusNote: focusTimerAvailable
        ? `${focusMinutesInRange} min logged across ${scopedFocusSessions.length} session(s).`
        : "Focus timer UI is not yet active; 0 sessions logged in IndexedDB.",
    },
    bible: {
      totalChaptersRead,
      totalChaptersInRange,
      readingMinutesInRange,
      readingConsistencyPercent,
      booksCompleted,
      totalCanonBooks: BIBLE_BOOKS.length,
      canonBooksPercent: Math.round((booksCompleted / BIBLE_BOOKS.length) * 100),
      canonChaptersPercent: Math.min(
        100,
        Math.round((uniqueChapterKeys.size / 1189) * 100),
      ),
      currentReadingStreak: readingStats.currentStreak,
      savedVersesCount: scopedVerses.length,
      favoriteVersesCount: scopedVerses.filter((v) => v.isFavorite !== false)
        .length,
      bibleNotesCount: scopedBibleNotes.length,
      webCachedChapters,
      webAvailableOffline: Boolean(webMeta?.isAvailable && webCachedChapters === 1189),
      webHighlightsCount: webAnnotations.filter(
        (a) => a.highlightColor !== "none",
      ).length,
      webBookmarksCount: webAnnotations.filter((a) => a.bookmarked).length,
      heatmapMonth,
      heatmapDays: bibleHeatmapDays,
    },
    study: {
      focusMinutesInRange: Math.round(focusMinutesInRange),
      focusHoursInRange: Number((focusMinutesInRange / 60).toFixed(2)),
      focusSessionsCount: scopedFocusSessions.length,
      averageSessionMinutes: focusRangePeriod.averageMinutes,
      dailyFocusMinutes: focusPeriodSummary.dailyMinutes,
      weeklyFocusMinutes: focusPeriodSummary.weeklyMinutes,
      monthlyFocusMinutes: focusPeriodSummary.monthlyMinutes,
      dailyFocusGoalMinutes: dailyGoalMinutes,
      goalCompletionDays: granularDailyRows.filter(
        (d) => d.focusMinutes >= dailyGoalMinutes,
      ).length,
      readingMinutesInRange,
      totalStudyMinutesInRange: Math.round(totalStudyMinutesInRange),
      totalStudyHoursInRange: Number((totalStudyMinutesInRange / 60).toFixed(2)),
      focusTimerAvailable,
      focusNote: focusTimerAvailable
        ? `${Math.round(focusMinutesInRange)} min focus (${scopedFocusSessions.length} completed) + ${readingMinutesInRange} min Bible reading logs.`
        : `0 focus sessions completed in range; ${readingMinutesInRange} min Bible reading logged.`,
      activityBreakdown: focusRangePeriod.activityBreakdown.map((item) => ({
        name: item.activityType,
        minutes: item.minutes,
        sessions: item.sessions,
        color: activityColors[item.activityType],
      })),
      subjectBreakdown: focusRangePeriod.subjectBreakdown.slice(0, 8).map((s) => ({
        subject: s.subject,
        minutes: s.minutes,
        sessions: s.sessions,
      })),
      profileBreakdown: (
        [
          { key: "female" as const, label: femaleName },
          { key: "male" as const, label: maleName },
          { key: "shared" as const, label: "Shared / Both" },
        ] as const
      ).map(({ key, label }) => {
        const rows = dataset.focusSessions.filter(
          (s) =>
            resolveSessionStatus(s) === "completed" &&
            matchesProfileScope(s, key, viewerProfileId) &&
            isInRange(s.date, range.startDate, range.endDate) &&
            (activityFilter === "All" ||
              resolveActivityType(s) === activityFilter),
        );
        const secs = rows.reduce(
          (sum, s) => sum + computeSessionElapsedSeconds(s),
          0,
        );
        return {
          label,
          focusMinutes: Number((secs / 60).toFixed(1)),
          sessions: rows.length,
        };
      }),
    },
    wellness: {
      hasAnyRecords: wellnessHasRecords,
      stepLogsCount: scopedSteps.length,
      totalStepsInRange,
      averageStepsPerLoggedDay,
      waterLogsCount: scopedWater.length,
      totalWaterMlInRange,
      sleepLogsCount: scopedSleep.length,
      averageSleepHours,
      healthLogsCount: scopedHealth.length,
      weightSeries,
      note: wellnessHasRecords
        ? "Aggregated from actual Wellness & Health IndexedDB records."
        : "No Wellness & Health records logged in this date window.",
    },
    mealsMemories: {
      hasAnyRecords: mealsMemoriesHasRecords,
      mealsCount: scopedMeals.length,
      mealConsistencyPercent,
      memoriesCount: scopedMemories.length,
      journalEntriesCount: scopedJournals.length,
      profileBreakdown: mealsMemoriesProfileBreakdown,
      note: mealsMemoriesHasRecords
        ? "Aggregated from actual existing Meals, Memories & Journal records."
        : "No Meals, Memories, or Personal Journal records in this date window.",
    },
    prayers: {
      totalRequests: scopedPrayers.length,
      activeRequests,
      answeredRequests,
      archivedRequests,
      dailyCheckInsInRange,
      weeklyCompletionPercent: prayerTracker.weeklyPercent,
      monthlyCompletionPercent: prayerTracker.monthlyPercent,
      currentStreak: prayerTracker.currentStreak,
      longestStreak: prayerTracker.longestStreak,
      journalEntriesCount: scopedPrayerJournals.length,
      updatesCount: scopedPrayerUpdates.length,
    },
    profileSummaries: {
      female: buildProfileSummary(
        "female",
        femaleName,
        dataset,
        range,
        viewerProfileId,
      ),
      male: buildProfileSummary(
        "male",
        maleName,
        dataset,
        range,
        viewerProfileId,
      ),
      shared: buildProfileSummary(
        "shared",
        "Shared / Both",
        dataset,
        range,
        viewerProfileId,
      ),
    },
    calendarAchievements: {
      totalScheduledEvents: calendarItemsInRange.length,
      completedScheduledCount,
      pendingScheduledCount,
      monthlyEventDistribution,
      completedVsPending,
      unlockedAchievementsCount: uniqueUnlockedCodes.size,
      totalPossibleAchievements: ACHIEVEMENT_DEFINITIONS.length,
      achievementCategoriesBreakdown,
      achievementUnlockTimeline,
      goalMilestonesReached,
      goalMilestonesTotal,
      milestoneConsistencyPercent,
    },
    charts: {
      dailyTrend,
      granularTrend,
      completionComparison,
      periodComparison,
      activityDistribution,
    },
  };
}
