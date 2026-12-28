import type {
  HealthLogRecord,
  ProfileId,
  SleepLogRecord,
  StepLogRecord,
  WaterLogRecord,
} from "../../lib/database/schema.ts";

export const DEFAULT_DAILY_STEP_GOAL = 8000;
export const DEFAULT_DAILY_WATER_GOAL_ML = 2500;
export const WATER_QUICK_ADD_OPTIONS_ML = [150, 250, 500] as const;

export type WellnessTrendDirection = "increasing" | "decreasing" | "flat";
export type WellnessRangePreset = "7d" | "30d" | "month";
export type WellnessChartGranularity = "daily" | "weekly" | "monthly";
export type WellnessProfileFilter = "all" | ProfileId;

export function getWellnessLocalDateIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftWellnessDateIso(
  dateIso: string,
  deltaDays: number,
): string {
  const [y, m, d] = dateIso.slice(0, 10).split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getWellnessLocalDateIso(dt);
}

export function enumerateWellnessDates(
  startIso: string,
  endIso: string,
): string[] {
  const start = startIso.slice(0, 10);
  const end = endIso.slice(0, 10);
  if (!start || !end || start > end) return [];
  const dates: string[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < 366) {
    dates.push(cursor);
    cursor = shiftWellnessDateIso(cursor, 1);
    guard += 1;
  }
  return dates;
}

export function resolveWellnessDateRange(
  preset: WellnessRangePreset,
  todayIso: string,
): { startDate: string; endDate: string; dates: string[]; label: string } {
  const cleanToday = todayIso.slice(0, 10) || getWellnessLocalDateIso();
  if (preset === "30d") {
    const startDate = shiftWellnessDateIso(cleanToday, -29);
    return {
      startDate,
      endDate: cleanToday,
      dates: enumerateWellnessDates(startDate, cleanToday),
      label: "Last 30 Days",
    };
  }
  if (preset === "month") {
    const startDate = `${cleanToday.slice(0, 7)}-01`;
    return {
      startDate,
      endDate: cleanToday,
      dates: enumerateWellnessDates(startDate, cleanToday),
      label: "This Month",
    };
  }
  const startDate = shiftWellnessDateIso(cleanToday, -6);
  return {
    startDate,
    endDate: cleanToday,
    dates: enumerateWellnessDates(startDate, cleanToday),
    label: "Last 7 Days",
  };
}

/**
 * Computes sleep duration in decimal hours from HH:mm strings, handling overnight
 * sessions cleanly (e.g., 23:15 -> 06:45 = 7.5 hours).
 */
export function calculateSleepDurationHours(
  startTime: string,
  wakeTime: string,
): number {
  const startMatch = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(startTime.trim());
  const wakeMatch = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(wakeTime.trim());
  if (!startMatch || !wakeMatch) return 0;

  const startMinutes = Number(startMatch[1]) * 60 + Number(startMatch[2]);
  const wakeMinutes = Number(wakeMatch[1]) * 60 + Number(wakeMatch[2]);

  const diffMinutes =
    wakeMinutes > startMinutes
      ? wakeMinutes - startMinutes
      : 24 * 60 - startMinutes + wakeMinutes;

  return Number((diffMinutes / 60).toFixed(2));
}

export function isWellnessRecordVisible(
  record: { createdBy: ProfileId; visibility: "shared" | "private" },
  viewerProfileId: ProfileId,
  filter: WellnessProfileFilter = "all",
): boolean {
  if (record.visibility === "private" && record.createdBy !== viewerProfileId) {
    return false;
  }
  if (filter === "female" || filter === "male") {
    return record.createdBy === filter;
  }
  return true;
}

function buildTrend(
  current: number,
  previous: number,
): {
  current: number;
  previous: number;
  percentChange: number;
  direction: WellnessTrendDirection;
} {
  const percentChange =
    previous === 0
      ? current > 0
        ? 100
        : 0
      : Math.round(((current - previous) / previous) * 100);
  const direction: WellnessTrendDirection =
    current > previous
      ? "increasing"
      : current < previous
        ? "decreasing"
        : "flat";
  return {
    current: Number(current.toFixed(1)),
    previous: Number(previous.toFixed(1)),
    percentChange,
    direction,
  };
}

export interface StepDaySummary {
  date: string;
  label: string;
  steps: number;
  goalSteps: number;
}

export interface WellnessPeriodPoint {
  key: string;
  label: string;
  steps: number;
  stepGoal: number;
  waterMl: number;
  waterGoalMl: number;
  sleepHours: number;
  weight: number | null;
}

export interface WeightHistoryItem {
  record: HealthLogRecord;
  deltaFromPrevious: number | null;
  direction: WellnessTrendDirection;
}

export interface WellnessSummarySnapshot {
  selectedDate: string;
  range: { startDate: string; endDate: string; label: string; dates: string[] };
  granularity: WellnessChartGranularity;
  steps: {
    todaySteps: number;
    todayGoal: number;
    todayPercent: number;
    averageDailySteps: number;
    weeklyAverageSteps: number;
    monthlyAverageSteps: number;
    highestDay: StepDaySummary | null;
    lowestDay: StepDaySummary | null;
    trend: ReturnType<typeof buildTrend>;
    entriesForSelectedDate: StepLogRecord[];
    allEntries: StepLogRecord[];
  };
  water: {
    todayMl: number;
    todayGoalMl: number;
    remainingMl: number;
    todayPercent: number;
    weeklyTotalMl: number;
    weeklyAverageMl: number;
    monthlyTotalMl: number;
    monthlyAverageMl: number;
    trend: ReturnType<typeof buildTrend>;
    entriesForSelectedDate: WaterLogRecord[];
    allEntries: WaterLogRecord[];
  };
  sleep: {
    todayHours: number;
    latestRecord: SleepLogRecord | null;
    weeklyAverageHours: number;
    monthlyAverageHours: number;
    consistencyPercent: number;
    trend: ReturnType<typeof buildTrend>;
    entriesForSelectedDate: SleepLogRecord[];
    allEntries: SleepLogRecord[];
  };
  weight: {
    latestRecord: HealthLogRecord | null;
    previousRecord: HealthLogRecord | null;
    delta: number | null;
    percentChange: number;
    direction: WellnessTrendDirection;
    history: WeightHistoryItem[];
    trendPoints: Array<{ date: string; label: string; weight: number; unit: string }>;
  };
  overall: {
    dailyWellnessPercent: number;
    completedDomainsToday: number;
    trackedDomainsToday: number;
  };
  charts: {
    series: WellnessPeriodPoint[];
    completionDonuts: Array<{
      label: string;
      percent: number;
      color: string;
      track: string;
    }>;
  };
}

function formatDayShort(dateIso: string): string {
  const [y, m, d] = dateIso.slice(0, 10).split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function getMondayWeekStart(dateIso: string): string {
  const [y, m, d] = dateIso.slice(0, 10).split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  const diff = dt.getDay() === 0 ? -6 : 1 - dt.getDay();
  dt.setDate(dt.getDate() + diff);
  return getWellnessLocalDateIso(dt);
}

/**
 * Computes complete local Wellness & Health analytics from actual IndexedDB logs.
 */
export function computeWellnessSummary(input: {
  stepLogs: StepLogRecord[];
  waterLogs: WaterLogRecord[];
  sleepLogs: SleepLogRecord[];
  healthLogs: HealthLogRecord[];
  selectedDate: string;
  todayIso?: string;
  viewerProfileId: ProfileId;
  profileFilter?: WellnessProfileFilter;
  rangePreset?: WellnessRangePreset;
  granularity?: WellnessChartGranularity;
  preferredStepGoal?: number;
  preferredWaterGoalMl?: number;
}): WellnessSummarySnapshot {
  const cleanSelected =
    input.selectedDate.slice(0, 10) || getWellnessLocalDateIso();
  const cleanToday =
    (input.todayIso || cleanSelected).slice(0, 10) || getWellnessLocalDateIso();
  const profileFilter = input.profileFilter ?? "all";
  const rangePreset = input.rangePreset ?? "7d";
  const granularity = input.granularity ?? "daily";
  const range = resolveWellnessDateRange(rangePreset, cleanToday);

  const visibleSteps = input.stepLogs
    .filter((s) =>
      isWellnessRecordVisible(s, input.viewerProfileId, profileFilter),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

  const visibleWater = input.waterLogs
    .filter((w) =>
      isWellnessRecordVisible(w, input.viewerProfileId, profileFilter),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

  const visibleSleep = input.sleepLogs
    .filter((s) =>
      isWellnessRecordVisible(s, input.viewerProfileId, profileFilter),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

  const visibleWeight = input.healthLogs
    .filter(
      (h) =>
        h.category === "weight" &&
        isWellnessRecordVisible(h, input.viewerProfileId, profileFilter),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));

  // Steps
  const stepsTodayRows = visibleSteps.filter(
    (s) => s.date.slice(0, 10) === cleanSelected,
  );
  const todaySteps = stepsTodayRows.reduce((sum, r) => sum + (r.steps || 0), 0);
  const todayStepGoal =
    stepsTodayRows[0]?.goalSteps ||
    visibleSteps[0]?.goalSteps ||
    input.preferredStepGoal ||
    DEFAULT_DAILY_STEP_GOAL;
  const todayStepPercent =
    todayStepGoal > 0
      ? Math.min(100, Math.round((todaySteps / todayStepGoal) * 100))
      : 0;

  const weekDates = enumerateWellnessDates(
    shiftWellnessDateIso(cleanToday, -6),
    cleanToday,
  );
  const prevWeekDates = enumerateWellnessDates(
    shiftWellnessDateIso(cleanToday, -13),
    shiftWellnessDateIso(cleanToday, -7),
  );
  const monthDates = enumerateWellnessDates(
    `${cleanToday.slice(0, 7)}-01`,
    cleanToday,
  );

  const avgStepsInDates = (dates: string[]): number => {
    const start = dates[0];
    const end = dates[dates.length - 1];
    const inRange = visibleSteps.filter(
      (s) => s.date.slice(0, 10) >= start && s.date.slice(0, 10) <= end,
    );
    if (inRange.length === 0) return 0;
    const total = inRange.reduce((sum, r) => sum + (r.steps || 0), 0);
    const activeDays = new Set(inRange.map((r) => r.date.slice(0, 10))).size;
    return activeDays > 0 ? Math.round(total / activeDays) : 0;
  };

  const rangeStepDays: StepDaySummary[] = range.dates.map((date) => {
    const rows = visibleSteps.filter((s) => s.date.slice(0, 10) === date);
    return {
      date,
      label: formatDayShort(date),
      steps: rows.reduce((sum, r) => sum + (r.steps || 0), 0),
      goalSteps: rows[0]?.goalSteps ?? todayStepGoal,
    };
  });
  const activeStepDays = rangeStepDays.filter((d) => d.steps > 0);
  const averageDailySteps =
    activeStepDays.length > 0
      ? Math.round(
          activeStepDays.reduce((s, d) => s + d.steps, 0) / activeStepDays.length,
        )
      : 0;

  let highestStepDay: StepDaySummary | null = null;
  let lowestStepDay: StepDaySummary | null = null;
  if (activeStepDays.length > 0) {
    highestStepDay = activeStepDays.reduce((best, cur) =>
      cur.steps > best.steps ? cur : best,
    );
    lowestStepDay = activeStepDays.reduce((worst, cur) =>
      cur.steps < worst.steps ? cur : worst,
    );
  }

  const weeklyAvgSteps = avgStepsInDates(weekDates);
  const prevWeeklyAvgSteps = avgStepsInDates(prevWeekDates);

  // Water
  const waterTodayRows = visibleWater.filter(
    (w) => w.date.slice(0, 10) === cleanSelected,
  );
  const todayWaterMl = waterTodayRows.reduce(
    (sum, r) => sum + (r.milliliters || 0),
    0,
  );
  const todayWaterGoalMl =
    waterTodayRows[0]?.goalMilliliters ||
    visibleWater[0]?.goalMilliliters ||
    input.preferredWaterGoalMl ||
    DEFAULT_DAILY_WATER_GOAL_ML;
  const remainingWaterMl = Math.max(0, todayWaterGoalMl - todayWaterMl);
  const todayWaterPercent =
    todayWaterGoalMl > 0
      ? Math.min(100, Math.round((todayWaterMl / todayWaterGoalMl) * 100))
      : 0;

  const waterStatsForDates = (dates: string[]) => {
    const start = dates[0];
    const end = dates[dates.length - 1];
    const rows = visibleWater.filter(
      (w) => w.date.slice(0, 10) >= start && w.date.slice(0, 10) <= end,
    );
    const total = rows.reduce((sum, r) => sum + (r.milliliters || 0), 0);
    const activeDays = new Set(rows.map((r) => r.date.slice(0, 10))).size;
    return {
      total,
      average: activeDays > 0 ? Math.round(total / activeDays) : 0,
    };
  };
  const weeklyWater = waterStatsForDates(weekDates);
  const prevWeeklyWater = waterStatsForDates(prevWeekDates);
  const monthlyWater = waterStatsForDates(monthDates);

  // Sleep
  const sleepTodayRows = visibleSleep.filter(
    (s) => s.date.slice(0, 10) === cleanSelected,
  );
  const todaySleepHours = Number(
    sleepTodayRows.reduce((sum, r) => sum + (r.hours || 0), 0).toFixed(2),
  );
  const avgSleepForDates = (dates: string[]): number => {
    const start = dates[0];
    const end = dates[dates.length - 1];
    const rows = visibleSleep.filter(
      (s) => s.date.slice(0, 10) >= start && s.date.slice(0, 10) <= end,
    );
    if (rows.length === 0) return 0;
    const total = rows.reduce((sum, r) => sum + (r.hours || 0), 0);
    return Number((total / rows.length).toFixed(1));
  };
  const weeklyAvgSleep = avgSleepForDates(weekDates);
  const prevWeeklyAvgSleep = avgSleepForDates(prevWeekDates);
  const monthlyAvgSleep = avgSleepForDates(monthDates);

  const sleepDaysInRange = new Set(
    visibleSleep
      .filter(
        (s) =>
          s.date.slice(0, 10) >= range.startDate &&
          s.date.slice(0, 10) <= range.endDate &&
          s.hours > 0,
      )
      .map((s) => s.date.slice(0, 10)),
  ).size;
  const sleepConsistencyPercent = Math.min(
    100,
    Math.round((sleepDaysInRange / Math.max(1, range.dates.length)) * 100),
  );

  // Weight (optional)
  const latestWeight = visibleWeight[0] ?? null;
  const previousWeight = visibleWeight[1] ?? null;
  const weightDelta =
    latestWeight && previousWeight
      ? Number((latestWeight.value - previousWeight.value).toFixed(1))
      : null;
  const weightTrendStats =
    latestWeight && previousWeight
      ? buildTrend(latestWeight.value, previousWeight.value)
      : buildTrend(0, 0);

  const weightHistory: WeightHistoryItem[] = visibleWeight.map((rec, idx) => {
    const prev = visibleWeight[idx + 1];
    const delta = prev ? Number((rec.value - prev.value).toFixed(1)) : null;
    const dir: WellnessTrendDirection =
      delta === null || delta === 0
        ? "flat"
        : delta > 0
          ? "increasing"
          : "decreasing";
    return {
      record: rec,
      deltaFromPrevious: delta,
      direction: dir,
    };
  });

  const weightTrendPoints = visibleWeight
    .filter(
      (w) =>
        w.date.slice(0, 10) >= range.startDate &&
        w.date.slice(0, 10) <= range.endDate,
    )
    .slice()
    .reverse()
    .map((w) => ({
      date: w.date.slice(0, 10),
      label: formatDayShort(w.date),
      weight: w.value,
      unit: w.unit,
    }));

  // Daily / Weekly / Monthly chart series
  const dailyPoints: WellnessPeriodPoint[] = range.dates.map((dateIso) => {
    const daySteps = visibleSteps.filter((s) => s.date.slice(0, 10) === dateIso);
    const dayWater = visibleWater.filter((w) => w.date.slice(0, 10) === dateIso);
    const daySleep = visibleSleep.filter((s) => s.date.slice(0, 10) === dateIso);
    const dayWeight = visibleWeight.find((w) => w.date.slice(0, 10) === dateIso);

    return {
      key: dateIso,
      label: formatDayShort(dateIso),
      steps: daySteps.reduce((sum, r) => sum + (r.steps || 0), 0),
      stepGoal: daySteps[0]?.goalSteps ?? todayStepGoal,
      waterMl: dayWater.reduce((sum, r) => sum + (r.milliliters || 0), 0),
      waterGoalMl: dayWater[0]?.goalMilliliters ?? todayWaterGoalMl,
      sleepHours: Number(
        daySleep.reduce((sum, r) => sum + (r.hours || 0), 0).toFixed(1),
      ),
      weight: dayWeight ? dayWeight.value : null,
    };
  });

  let series: WellnessPeriodPoint[] = dailyPoints;
  if (granularity !== "daily") {
    const buckets = new Map<
      string,
      WellnessPeriodPoint & { sleepEntries: number; weights: number[] }
    >();
    for (const row of dailyPoints) {
      const key =
        granularity === "weekly"
          ? getMondayWeekStart(row.key)
          : row.key.slice(0, 7);
      const label =
        granularity === "weekly"
          ? `Wk ${formatDayShort(key)}`
          : new Date(
              Number(key.slice(0, 4)),
              Number(key.slice(5, 7)) - 1,
              1,
            ).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      const cur = buckets.get(key) ?? {
        key,
        label,
        steps: 0,
        stepGoal: row.stepGoal,
        waterMl: 0,
        waterGoalMl: row.waterGoalMl,
        sleepHours: 0,
        weight: null,
        sleepEntries: 0,
        weights: [],
      };
      cur.steps += row.steps;
      cur.waterMl += row.waterMl;
      if (row.sleepHours > 0) {
        cur.sleepHours = Number((cur.sleepHours + row.sleepHours).toFixed(1));
        cur.sleepEntries += 1;
      }
      if (row.weight !== null) {
        cur.weights.push(row.weight);
        cur.weight = row.weight;
      }
      buckets.set(key, cur);
    }
    series = Array.from(buckets.values()).map((b) => ({
      key: b.key,
      label: b.label,
      steps: b.steps,
      stepGoal: b.stepGoal,
      waterMl: b.waterMl,
      waterGoalMl: b.waterGoalMl,
      sleepHours:
        b.sleepEntries > 0
          ? Number((b.sleepHours / b.sleepEntries).toFixed(1))
          : 0,
      weight:
        b.weights.length > 0
          ? Number(
              (
                b.weights.reduce((s, v) => s + v, 0) / b.weights.length
              ).toFixed(1),
            )
          : null,
    }));
  }

  // Overall daily wellness score from active tracked pillars today
  const sleepTodayPercent =
    todaySleepHours > 0
      ? Math.min(100, Math.round((todaySleepHours / 8) * 100))
      : 0;
  const activePercentages: number[] = [];
  if (todaySteps > 0) activePercentages.push(todayStepPercent);
  if (todayWaterMl > 0) activePercentages.push(todayWaterPercent);
  if (todaySleepHours > 0) activePercentages.push(sleepTodayPercent);

  const dailyWellnessPercent =
    activePercentages.length > 0
      ? Math.round(
          (todayStepPercent + todayWaterPercent + sleepTodayPercent) / 3,
        )
      : 0;

  return {
    selectedDate: cleanSelected,
    range,
    granularity,
    steps: {
      todaySteps,
      todayGoal: todayStepGoal,
      todayPercent: todayStepPercent,
      averageDailySteps,
      weeklyAverageSteps: weeklyAvgSteps,
      monthlyAverageSteps: avgStepsInDates(monthDates),
      highestDay: highestStepDay,
      lowestDay: lowestStepDay,
      trend: buildTrend(weeklyAvgSteps, prevWeeklyAvgSteps),
      entriesForSelectedDate: stepsTodayRows,
      allEntries: visibleSteps,
    },
    water: {
      todayMl: todayWaterMl,
      todayGoalMl: todayWaterGoalMl,
      remainingMl: remainingWaterMl,
      todayPercent: todayWaterPercent,
      weeklyTotalMl: weeklyWater.total,
      weeklyAverageMl: weeklyWater.average,
      monthlyTotalMl: monthlyWater.total,
      monthlyAverageMl: monthlyWater.average,
      trend: buildTrend(weeklyWater.average, prevWeeklyWater.average),
      entriesForSelectedDate: waterTodayRows,
      allEntries: visibleWater,
    },
    sleep: {
      todayHours: todaySleepHours,
      latestRecord: visibleSleep[0] ?? null,
      weeklyAverageHours: weeklyAvgSleep,
      monthlyAverageHours: monthlyAvgSleep,
      consistencyPercent: sleepConsistencyPercent,
      trend: buildTrend(weeklyAvgSleep, prevWeeklyAvgSleep),
      entriesForSelectedDate: sleepTodayRows,
      allEntries: visibleSleep,
    },
    weight: {
      latestRecord: latestWeight,
      previousRecord: previousWeight,
      delta: weightDelta,
      percentChange: weightTrendStats.percentChange,
      direction: weightTrendStats.direction,
      history: weightHistory,
      trendPoints: weightTrendPoints,
    },
    overall: {
      dailyWellnessPercent,
      completedDomainsToday: [
        todayStepPercent >= 100,
        todayWaterPercent >= 100,
        todaySleepHours >= 7,
      ].filter(Boolean).length,
      trackedDomainsToday: activePercentages.length,
    },
    charts: {
      series,
      completionDonuts: [
        {
          label: "Steps",
          percent: todayStepPercent,
          color: "#65B891",
          track: "#DDF1E8",
        },
        {
          label: "Water",
          percent: todayWaterPercent,
          color: "#6CA6DF",
          track: "#DFECFA",
        },
        {
          label: "Sleep (8h)",
          percent: sleepTodayPercent,
          color: "#9B7EDE",
          track: "#E8E1FA",
        },
      ],
    },
  };
}
