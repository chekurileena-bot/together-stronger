import type {
  BibleReadingRecord,
  FocusSessionRecord,
  HabitLogRecord,
  HabitRecord,
  ProfileId,
  ProfileRecord,
  StepLogRecord,
  TaskRecord,
  WaterLogRecord,
} from "@/lib/database/schema.ts";
import {
  isHabitRelevantToProfile,
  isHabitScheduledOnDate,
} from "../habits/logic.ts";

export function getLocalDateIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftIsoDate(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateIso(dt);
}

export function getTrailingDates(endDateIso: string, count = 7): string[] {
  const dates: string[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    dates.push(shiftIsoDate(endDateIso, -offset));
  }
  return dates;
}

export function matchesSearch(
  fields: (string | undefined | null)[],
  query: string,
): boolean {
  const clean = query.trim().toLowerCase();
  if (!clean) return true;
  return fields.some(
    (field) => typeof field === "string" && field.toLowerCase().includes(clean),
  );
}

export function calculateHabitStreak(
  logs: HabitLogRecord[],
  endDateIso: string,
  options: { profileId?: ProfileId; habitId?: string } = {},
): number {
  const completedDates = new Set(
    logs
      .filter((log) => {
        if (!log.completed) return false;
        if (options.profileId && log.createdBy !== options.profileId) {
          return false;
        }
        if (options.habitId && log.habitId !== options.habitId) return false;
        return true;
      })
      .map((log) => log.date.slice(0, 10)),
  );

  if (completedDates.size === 0) return 0;

  // Start from endDate if completed today; otherwise check yesterday so an active streak isn't zeroed before bedtime
  let cursor = completedDates.has(endDateIso)
    ? endDateIso
    : shiftIsoDate(endDateIso, -1);

  let streak = 0;
  while (completedDates.has(cursor)) {
    streak += 1;
    cursor = shiftIsoDate(cursor, -1);
  }
  return streak;
}

export interface ProfileDashboardSummary {
  profile: ProfileRecord;
  dailyCompletionPercent: number;
  habitsCompletedToday: number;
  totalActiveHabits: number;
  currentStreak: number;
  tasksCompletedToday: number;
  totalTasksToday: number;
}

export function computeProfileSummary(input: {
  profile: ProfileRecord;
  habits: HabitRecord[];
  habitLogs: HabitLogRecord[];
  tasks: TaskRecord[];
  selectedDate: string;
}): ProfileDashboardSummary {
  const { profile, habits, habitLogs, tasks, selectedDate } = input;

  const activeHabits = habits.filter(
    (h) =>
      !h.archived &&
      isHabitRelevantToProfile(h, profile.id) &&
      isHabitScheduledOnDate(h, selectedDate),
  );
  const completedHabitIdsToday = new Set(
    habitLogs
      .filter(
        (log) =>
          log.completed &&
          log.date.slice(0, 10) === selectedDate &&
          log.createdBy === profile.id,
      )
      .map((log) => log.habitId),
  );

  const habitsCompletedToday = activeHabits.filter((h) =>
    completedHabitIdsToday.has(h.id),
  ).length;

  const relevantTasksToday = tasks.filter((task) => {
    const day = (task.dueDate ?? task.date).slice(0, 10);
    if (day !== selectedDate) return false;
    return task.assignedTo === "both" || task.assignedTo === profile.id;
  });

  const tasksCompletedToday = relevantTasksToday.filter(
    (t) => t.completed,
  ).length;

  const totalUnits = activeHabits.length + relevantTasksToday.length;
  const completedUnits = habitsCompletedToday + tasksCompletedToday;
  const dailyCompletionPercent =
    totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;

  const currentStreak = calculateHabitStreak(habitLogs, selectedDate, {
    profileId: profile.id,
  });

  return {
    profile,
    dailyCompletionPercent,
    habitsCompletedToday,
    totalActiveHabits: activeHabits.length,
    currentStreak,
    tasksCompletedToday,
    totalTasksToday: relevantTasksToday.length,
  };
}

export interface DailyProgressMetrics {
  habits: { completed: number; total: number; percent: number };
  tasks: { completed: number; total: number; percent: number };
  bibleReading: { minutes: number; entries: number; percent: number };
  studyTime: { minutes: number; sessions: number; percent: number };
  steps: { steps: number; goal: number; percent: number };
  water: { milliliters: number; goal: number; percent: number };
}

export function computeDailyProgressMetrics(input: {
  habits: HabitRecord[];
  habitLogs: HabitLogRecord[];
  tasks: TaskRecord[];
  bibleReadings: BibleReadingRecord[];
  focusSessions: FocusSessionRecord[];
  stepLogs: StepLogRecord[];
  waterLogs: WaterLogRecord[];
  selectedDate: string;
  activeProfileId: ProfileId;
}): DailyProgressMetrics {
  const {
    habits,
    habitLogs,
    tasks,
    bibleReadings,
    focusSessions,
    stepLogs,
    waterLogs,
    selectedDate,
    activeProfileId,
  } = input;

  const activeHabits = habits.filter(
    (h) =>
      !h.archived &&
      isHabitRelevantToProfile(h, activeProfileId) &&
      isHabitScheduledOnDate(h, selectedDate),
  );
  const completedHabitIds = new Set(
    habitLogs
      .filter(
        (l) =>
          l.completed &&
          l.date.slice(0, 10) === selectedDate &&
          l.createdBy === activeProfileId,
      )
      .map((l) => l.habitId),
  );
  const habitsDone = activeHabits.filter((h) =>
    completedHabitIds.has(h.id),
  ).length;

  const dayTasks = tasks.filter(
    (t) => (t.dueDate ?? t.date).slice(0, 10) === selectedDate,
  );
  const tasksDone = dayTasks.filter((t) => t.completed).length;

  const dayReadings = bibleReadings.filter(
    (r) => r.date.slice(0, 10) === selectedDate && r.completed !== false,
  );
  const readingMinutes = dayReadings.reduce(
    (sum, r) => sum + (r.durationMinutes || 0),
    0,
  );

  const daySessions = focusSessions.filter(
    (s) =>
      s.date.slice(0, 10) === selectedDate &&
      (s.status ?? "completed") === "completed",
  );
  const studyMinutes = daySessions.reduce(
    (sum, s) => sum + (s.durationMinutes || 0),
    0,
  );

  const daySteps = stepLogs.filter(
    (s) =>
      s.date.slice(0, 10) === selectedDate && s.createdBy === activeProfileId,
  );
  const totalSteps = daySteps.reduce((sum, s) => sum + (s.steps || 0), 0);
  const stepGoal = daySteps[0]?.goalSteps ?? 0;

  const dayWater = waterLogs.filter(
    (w) =>
      w.date.slice(0, 10) === selectedDate && w.createdBy === activeProfileId,
  );
  const totalWaterMl = dayWater.reduce(
    (sum, w) => sum + (w.milliliters || 0),
    0,
  );
  const waterGoal = dayWater[0]?.goalMilliliters ?? 0;

  const pct = (val: number, max: number) =>
    max > 0 ? Math.min(100, Math.round((val / max) * 100)) : 0;

  return {
    habits: {
      completed: habitsDone,
      total: activeHabits.length,
      percent: pct(habitsDone, activeHabits.length),
    },
    tasks: {
      completed: tasksDone,
      total: dayTasks.length,
      percent: pct(tasksDone, dayTasks.length),
    },
    bibleReading: {
      minutes: readingMinutes,
      entries: dayReadings.length,
      percent: readingMinutes > 0 ? pct(readingMinutes, 20) : dayReadings.length > 0 ? 100 : 0,
    },
    studyTime: {
      minutes: studyMinutes,
      sessions: daySessions.length,
      percent: pct(studyMinutes, 60),
    },
    steps: {
      steps: totalSteps,
      goal: stepGoal,
      percent: stepGoal > 0 ? pct(totalSteps, stepGoal) : totalSteps > 0 ? 100 : 0,
    },
    water: {
      milliliters: totalWaterMl,
      goal: waterGoal,
      percent: waterGoal > 0 ? pct(totalWaterMl, waterGoal) : totalWaterMl > 0 ? 100 : 0,
    },
  };
}

export interface WeeklyHabitPoint {
  date: string;
  label: string;
  female: number;
  male: number;
  total: number;
}

export function computeWeeklyHabitChart(
  logs: HabitLogRecord[],
  endDateIso: string,
): WeeklyHabitPoint[] {
  const days = getTrailingDates(endDateIso, 7);

  return days.map((day) => {
    const dayLogs = logs.filter(
      (log) => log.completed && log.date.slice(0, 10) === day,
    );
    const female = dayLogs.filter((l) => l.createdBy === "female").length;
    const male = dayLogs.filter((l) => l.createdBy === "male").length;
    const [y, m, d] = day.split("-").map(Number);
    const label = new Date(y, (m || 1) - 1, d || 1).toLocaleDateString(
      undefined,
      { weekday: "short" },
    );

    return {
      date: day,
      label,
      female,
      male,
      total: female + male,
    };
  });
}
