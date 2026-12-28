import { getLocalDateIso, shiftIsoDate } from "../dashboard/metrics.ts";
import type {
  HabitLogRecord,
  HabitRecord,
  ProfileId,
} from "../../lib/database/schema.ts";

export const HABIT_CATEGORIES = [
  "Spiritual",
  "Health",
  "Academic",
  "Productivity",
  "Relationship",
  "Financial",
  "Personal",
] as const;

export const WEEKDAY_OPTIONS = [
  { value: 0, short: "Sun", label: "Sunday" },
  { value: 1, short: "Mon", label: "Monday" },
  { value: 2, short: "Tue", label: "Tuesday" },
  { value: 3, short: "Wed", label: "Wednesday" },
  { value: 4, short: "Thu", label: "Thursday" },
  { value: 5, short: "Fri", label: "Friday" },
  { value: 6, short: "Sat", label: "Saturday" },
] as const;

function parseIsoDate(dateIso: string): Date {
  const [y, m, d] = dateIso.slice(0, 10).split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function diffDays(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.slice(0, 10).split("-").map(Number);
  const [ty, tm, td] = toIso.slice(0, 10).split("-").map(Number);
  const fromUtc = Date.UTC(fy || 2026, (fm || 1) - 1, fd || 1);
  const toUtc = Date.UTC(ty || 2026, (tm || 1) - 1, td || 1);
  return Math.round((toUtc - fromUtc) / (1000 * 60 * 60 * 24));
}

export function getWeekStartIso(dateIso: string): string {
  const dt = parseIsoDate(dateIso);
  const day = dt.getDay(); // Sunday = 0
  return shiftIsoDate(dateIso, -day);
}

export function isHabitRelevantToProfile(
  habit: Pick<HabitRecord, "assignedTo">,
  profileId: ProfileId,
): boolean {
  return habit.assignedTo === "both" || habit.assignedTo === profileId;
}

/**
 * Determines whether a habit is scheduled on a given YYYY-MM-DD date.
 */
export function isHabitScheduledOnDate(
  habit: Pick<
    HabitRecord,
    "archived" | "startDate" | "targetDate" | "frequency" | "weekdays" | "customIntervalDays"
  >,
  dateIso: string,
): boolean {
  if (habit.archived) return false;
  const day = dateIso.slice(0, 10);
  const start = (habit.startDate || day).slice(0, 10);

  if (day < start) return false;
  if (habit.targetDate && day > habit.targetDate.slice(0, 10)) return false;

  if (habit.frequency === "daily") return true;
  if (habit.frequency === "weekly") return true;

  if (habit.frequency === "weekdays") {
    const dow = parseIsoDate(day).getDay();
    return (habit.weekdays ?? []).includes(dow);
  }

  if (habit.frequency === "custom") {
    const interval = Math.max(1, habit.customIntervalDays ?? 2);
    return diffDays(start, day) % interval === 0;
  }

  return true;
}

export function formatHabitFrequencyLabel(habit: HabitRecord): string {
  if (habit.frequency === "daily") return "Daily";
  if (habit.frequency === "weekly") {
    return `${habit.targetPerWeek}x / week`;
  }
  if (habit.frequency === "custom") {
    const interval = Math.max(1, habit.customIntervalDays ?? 2);
    return interval === 1 ? "Daily" : `Every ${interval} days`;
  }
  const names = (habit.weekdays ?? [])
    .slice()
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_OPTIONS.find((opt) => opt.value === d)?.short ?? "")
    .filter(Boolean);
  return names.length > 0 ? names.join(", ") : "Selected days";
}

export interface HabitStreakSummary {
  currentStreak: number;
  longestStreak: number;
  totalCompletedDays: number;
  unitLabel: "days" | "weeks";
}

function getCompletedDateSetForHabit(
  habitId: string,
  logs: HabitLogRecord[],
  profileId?: ProfileId,
): Set<string> {
  return new Set(
    logs
      .filter((log) => {
        if (log.habitId !== habitId || !log.completed) return false;
        if (profileId && log.createdBy !== profileId) return false;
        return true;
      })
      .map((log) => log.date.slice(0, 10)),
  );
}

/**
 * Computes current streak, longest streak, and total completed days respecting
 * each habit's configured frequency, startDate, and targetDate.
 */
export function calculateHabitStreaks(
  habit: HabitRecord,
  logs: HabitLogRecord[],
  referenceDateIso = getLocalDateIso(),
  profileId?: ProfileId,
): HabitStreakSummary {
  const completedDates = getCompletedDateSetForHabit(habit.id, logs, profileId);
  const totalCompletedDays = completedDates.size;

  if (totalCompletedDays === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      totalCompletedDays: 0,
      unitLabel: habit.frequency === "weekly" ? "weeks" : "days",
    };
  }

  const refDay = referenceDateIso.slice(0, 10);
  const startDay = (habit.startDate || refDay).slice(0, 10);
  const effectiveEnd =
    habit.targetDate && habit.targetDate.slice(0, 10) < refDay
      ? habit.targetDate.slice(0, 10)
      : refDay;

  if (habit.frequency === "weekly") {
    const countsByWeek = new Map<string, number>();
    for (const date of completedDates) {
      if (date > effectiveEnd) continue;
      const weekKey = getWeekStartIso(date);
      countsByWeek.set(weekKey, (countsByWeek.get(weekKey) ?? 0) + 1);
    }

    const firstWeek = getWeekStartIso(startDay);
    const lastWeek = getWeekStartIso(effectiveEnd);
    const target = Math.max(1, habit.targetPerWeek || 1);

    const weeks: string[] = [];
    let cursor = firstWeek;
    let guard = 0;
    while (cursor <= lastWeek && guard < 260) {
      weeks.push(cursor);
      cursor = shiftIsoDate(cursor, 7);
      guard += 1;
    }

    let longest = 0;
    let running = 0;
    for (const wk of weeks) {
      if ((countsByWeek.get(wk) ?? 0) >= target) {
        running += 1;
        longest = Math.max(longest, running);
      } else {
        running = 0;
      }
    }

    let current = 0;
    let idx = weeks.length - 1;
    // Allow current in-progress week to still show previous consecutive streak if target not yet hit
    if (idx >= 0 && (countsByWeek.get(weeks[idx]) ?? 0) < target) {
      idx -= 1;
    }
    while (idx >= 0 && (countsByWeek.get(weeks[idx]) ?? 0) >= target) {
      current += 1;
      idx -= 1;
    }

    return {
      currentStreak: current,
      longestStreak: longest,
      totalCompletedDays,
      unitLabel: "weeks",
    };
  }

  // Daily, weekdays, and custom interval schedules
  const earliestCompleted = Array.from(completedDates).sort()[0];
  const scanStart =
    earliestCompleted && earliestCompleted < startDay
      ? earliestCompleted
      : startDay;

  const totalDays = Math.min(730, Math.max(0, diffDays(scanStart, effectiveEnd)));
  const scheduledDates: string[] = [];
  for (let offset = 0; offset <= totalDays; offset += 1) {
    const candidate = shiftIsoDate(scanStart, offset);
    const checkHabit = { ...habit, archived: false, startDate: scanStart };
    if (isHabitScheduledOnDate(checkHabit, candidate)) {
      scheduledDates.push(candidate);
    }
  }

  let longest = 0;
  let running = 0;
  for (const day of scheduledDates) {
    if (completedDates.has(day)) {
      running += 1;
      longest = Math.max(longest, running);
    } else {
      running = 0;
    }
  }

  let current = 0;
  let idx = scheduledDates.length - 1;
  // If today is scheduled and not yet completed, check consecutive streak ending on the prior scheduled day
  if (
    idx >= 0 &&
    scheduledDates[idx] === effectiveEnd &&
    !completedDates.has(effectiveEnd)
  ) {
    idx -= 1;
  }
  while (idx >= 0 && completedDates.has(scheduledDates[idx])) {
    current += 1;
    idx -= 1;
  }

  return {
    currentStreak: current,
    longestStreak: longest,
    totalCompletedDays,
    unitLabel: "days",
  };
}

export interface HabitCompletionRates {
  weeklyCompleted: number;
  weeklyTarget: number;
  weeklyPercent: number;
  monthlyCompleted: number;
  monthlyTarget: number;
  monthlyPercent: number;
}

export function computeHabitRates(
  habit: HabitRecord,
  logs: HabitLogRecord[],
  referenceDateIso = getLocalDateIso(),
  profileId?: ProfileId,
): HabitCompletionRates {
  const completedDates = getCompletedDateSetForHabit(habit.id, logs, profileId);
  const weekStart = getWeekStartIso(referenceDateIso);
  const checkHabit = { ...habit, archived: false };

  let weeklyCompleted = 0;
  let weeklyScheduled = 0;
  for (let i = 0; i < 7; i += 1) {
    const day = shiftIsoDate(weekStart, i);
    if (completedDates.has(day)) weeklyCompleted += 1;
    if (isHabitScheduledOnDate(checkHabit, day)) weeklyScheduled += 1;
  }

  const weeklyTarget =
    habit.frequency === "weekly"
      ? Math.max(1, habit.targetPerWeek || 1)
      : Math.max(1, weeklyScheduled);
  const weeklyPercent = Math.min(
    100,
    Math.round((weeklyCompleted / weeklyTarget) * 100),
  );

  const monthIso = referenceDateIso.slice(0, 7);
  const [y, m] = monthIso.split("-").map(Number);
  const daysInMonth = new Date(y || 2026, m || 1, 0).getDate();

  let monthlyCompleted = 0;
  let monthlyScheduled = 0;
  for (let d = 1; d <= daysInMonth; d += 1) {
    const day = `${monthIso}-${String(d).padStart(2, "0")}`;
    if (completedDates.has(day)) monthlyCompleted += 1;
    if (isHabitScheduledOnDate(checkHabit, day)) monthlyScheduled += 1;
  }

  const monthlyTarget =
    habit.frequency === "weekly"
      ? Math.max(1, Math.round((daysInMonth / 7) * (habit.targetPerWeek || 1)))
      : Math.max(1, monthlyScheduled);
  const monthlyPercent = Math.min(
    100,
    Math.round((monthlyCompleted / monthlyTarget) * 100),
  );

  return {
    weeklyCompleted,
    weeklyTarget,
    weeklyPercent,
    monthlyCompleted,
    monthlyTarget,
    monthlyPercent,
  };
}

export type HeatmapDayStatus =
  | "completed"
  | "missed"
  | "upcoming"
  | "unscheduled";

export interface HabitHeatmapDay {
  date: string;
  dayNumber: number;
  status: HeatmapDayStatus;
  note?: string;
}

export function buildHabitHeatmapDays(
  habit: HabitRecord,
  logs: HabitLogRecord[],
  monthIso: string,
  todayIso = getLocalDateIso(),
  profileId?: ProfileId,
): HabitHeatmapDay[] {
  const [y, m] = monthIso.split("-").map(Number);
  const daysInMonth = new Date(y || 2026, m || 1, 0).getDate();

  const logByDate = new Map<string, HabitLogRecord>();
  for (const log of logs) {
    if (log.habitId !== habit.id || !log.completed) continue;
    if (profileId && log.createdBy !== profileId) continue;
    logByDate.set(log.date.slice(0, 10), log);
  }

  const checkHabit = { ...habit, archived: false };
  const result: HabitHeatmapDay[] = [];

  for (let d = 1; d <= daysInMonth; d += 1) {
    const date = `${monthIso}-${String(d).padStart(2, "0")}`;
    const log = logByDate.get(date);
    const scheduled = isHabitScheduledOnDate(checkHabit, date);

    let status: HeatmapDayStatus;
    if (log) {
      status = "completed";
    } else if (!scheduled) {
      status = "unscheduled";
    } else if (date <= todayIso) {
      status = "missed";
    } else {
      status = "upcoming";
    }

    result.push({
      date,
      dayNumber: d,
      status,
      note: log?.notes,
    });
  }

  return result;
}
