import type {
  PrayerJournalEntryRecord,
  PrayerJournalType,
  PrayerLogRecord,
  PrayerPriority,
  PrayerRequestRecord,
  PrayerStatus,
  ProfileId,
} from "../../lib/database/schema.ts";

export const PRAYER_CATEGORIES = [
  "Family",
  "Health",
  "Studies",
  "Career",
  "Relationships",
  "Financial",
  "Spiritual Growth",
  "Guidance",
  "Gratitude",
  "Other",
] as const;

export const PRAYER_PRIORITIES: Array<{
  value: PrayerPriority;
  label: string;
}> = [
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

export const PRAYER_JOURNAL_TYPES: Array<{
  value: PrayerJournalType;
  label: string;
}> = [
  { value: "prayer_reflection", label: "Daily Prayer Reflection" },
  { value: "gratitude", label: "Gratitude Entry" },
  { value: "spiritual_reflection", label: "Spiritual Reflection" },
];

export function getPrayerLocalDateIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftPrayerDateIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getPrayerLocalDateIso(dt);
}

export function resolvePrayerStatus(prayer: PrayerRequestRecord): PrayerStatus {
  if (prayer.status) return prayer.status;
  return prayer.answered ? "answered" : "active";
}

export function resolvePrayerPriority(
  prayer: PrayerRequestRecord,
): PrayerPriority {
  return prayer.priority ?? "medium";
}

export function resolvePrayerDate(prayer: PrayerRequestRecord): string {
  return prayer.createdDate ?? prayer.createdAt.slice(0, 10);
}

export function isPrayerRelevantToProfile(
  record: { assignedTo?: ProfileId | "both" },
  profileId: ProfileId,
): boolean {
  if (!record.assignedTo || record.assignedTo === "both") return true;
  return record.assignedTo === profileId;
}

export interface PrayerFilters {
  query: string;
  category: string; // "all" or category name
  status: "all" | PrayerStatus;
  priority: "all" | PrayerPriority;
  date: string; // "" or YYYY-MM-DD
  profileFilter: "all" | ProfileId | "both";
}

const PRIORITY_RANK: Record<PrayerPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function filterPrayerRequests(
  prayers: PrayerRequestRecord[],
  filters: PrayerFilters,
): PrayerRequestRecord[] {
  const cleanQuery = filters.query.trim().toLowerCase();

  return prayers
    .filter((prayer) => {
      const status = resolvePrayerStatus(prayer);
      if (filters.status !== "all" && status !== filters.status) {
        return false;
      }

      const priority = resolvePrayerPriority(prayer);
      if (filters.priority !== "all" && priority !== filters.priority) {
        return false;
      }

      if (
        filters.category !== "all" &&
        prayer.category.toLowerCase() !== filters.category.toLowerCase()
      ) {
        return false;
      }

      if (filters.date) {
        const created = resolvePrayerDate(prayer);
        const target = prayer.targetDate ?? "";
        if (created !== filters.date && target !== filters.date) {
          return false;
        }
      }

      if (filters.profileFilter !== "all") {
        const assigned = prayer.assignedTo ?? "both";
        if (assigned !== filters.profileFilter) {
          return false;
        }
      }

      if (cleanQuery) {
        const haystack = [
          prayer.title,
          prayer.details,
          prayer.category,
          prayer.testimony,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(cleanQuery)) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) => {
      const pDiff =
        PRIORITY_RANK[resolvePrayerPriority(a)] -
        PRIORITY_RANK[resolvePrayerPriority(b)];
      if (pDiff !== 0) return pDiff;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export interface PrayerJournalFilters {
  query: string;
  entryType: "all" | PrayerJournalType;
  category: string;
  date: string;
  profileFilter: "all" | ProfileId | "both";
  linkedPrayerId: string; // "all" or id
}

export function parsePrayerTags(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  );
}

export function filterPrayerJournalEntries(
  entries: PrayerJournalEntryRecord[],
  filters: PrayerJournalFilters,
): PrayerJournalEntryRecord[] {
  const cleanQuery = filters.query.trim().toLowerCase();

  return entries
    .filter((entry) => {
      if (
        filters.entryType !== "all" &&
        entry.entryType !== filters.entryType
      ) {
        return false;
      }

      if (
        filters.category !== "all" &&
        entry.category.toLowerCase() !== filters.category.toLowerCase()
      ) {
        return false;
      }

      if (filters.date && entry.date.slice(0, 10) !== filters.date) {
        return false;
      }

      if (filters.profileFilter !== "all") {
        if (entry.assignedTo !== filters.profileFilter) {
          return false;
        }
      }

      if (
        filters.linkedPrayerId !== "all" &&
        entry.linkedPrayerId !== filters.linkedPrayerId
      ) {
        return false;
      }

      if (cleanQuery) {
        const haystack = [
          entry.title,
          entry.content,
          entry.category,
          ...(entry.tags ?? []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(cleanQuery)) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) => {
      const dateDiff = b.date.localeCompare(a.date);
      return dateDiff !== 0 ? dateDiff : b.updatedAt.localeCompare(a.updatedAt);
    });
}

export interface DailyPrayerTrackerStats {
  completedOnSelectedDate: boolean;
  selectedDayLog: PrayerLogRecord | null;
  weeklyCompleted: number;
  weeklyTotal: number;
  weeklyPercent: number;
  monthlyCompleted: number;
  monthlyTotal: number;
  monthlyPercent: number;
  currentStreak: number;
  longestStreak: number;
  totalCompletedDays: number;
  totalMinutes: number;
}

export function computeDailyPrayerStats(
  logs: PrayerLogRecord[],
  selectedDate: string,
  profileId?: ProfileId,
  scopeKey = "daily",
): DailyPrayerTrackerStats {
  const scoped = logs.filter((log) => {
    if (profileId && log.createdBy !== profileId) return false;
    if (scopeKey && log.scopeKey !== scopeKey) return false;
    return true;
  });

  const selectedDayLog =
    scoped.find((l) => l.date.slice(0, 10) === selectedDate) ?? null;
  const completedOnSelectedDate = Boolean(selectedDayLog?.completed);

  const completedLogs = scoped.filter((l) => l.completed);
  const completedDates = new Set(completedLogs.map((l) => l.date.slice(0, 10)));

  // Weekly 7-day rolling window ending on selectedDate
  const weekStart = shiftPrayerDateIso(selectedDate, -6);
  let weeklyCompleted = 0;
  for (const d of completedDates) {
    if (d >= weekStart && d <= selectedDate) {
      weeklyCompleted += 1;
    }
  }
  const weeklyTotal = 7;
  const weeklyPercent = Math.min(
    100,
    Math.round((weeklyCompleted / weeklyTotal) * 100),
  );

  // Monthly completion rate based on calendar days elapsed in selectedDate's month
  const monthPrefix = selectedDate.slice(0, 7);
  const dayOfMonth = Math.max(1, Number(selectedDate.slice(8, 10)) || 1);
  let monthlyCompleted = 0;
  for (const d of completedDates) {
    if (d.startsWith(monthPrefix) && d <= selectedDate) {
      monthlyCompleted += 1;
    }
  }
  const monthlyPercent = Math.min(
    100,
    Math.round((monthlyCompleted / dayOfMonth) * 100),
  );

  // Current streak up to selectedDate (or yesterday if selectedDate isn't marked yet)
  let currentStreak = 0;
  if (completedDates.size > 0) {
    let cursor = completedDates.has(selectedDate)
      ? selectedDate
      : shiftPrayerDateIso(selectedDate, -1);
    while (completedDates.has(cursor)) {
      currentStreak += 1;
      cursor = shiftPrayerDateIso(cursor, -1);
    }
  }

  // Longest streak across all completed dates
  const sortedDates = Array.from(completedDates).sort();
  let longestStreak = 0;
  let running = 0;
  let prevDate: string | null = null;
  for (const d of sortedDates) {
    if (prevDate && shiftPrayerDateIso(prevDate, 1) === d) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevDate = d;
  }

  const totalMinutes = completedLogs.reduce(
    (sum, l) => sum + (l.durationMinutes || 0),
    0,
  );

  return {
    completedOnSelectedDate,
    selectedDayLog,
    weeklyCompleted,
    weeklyTotal,
    weeklyPercent,
    monthlyCompleted,
    monthlyTotal: dayOfMonth,
    monthlyPercent,
    currentStreak,
    longestStreak,
    totalCompletedDays: completedDates.size,
    totalMinutes,
  };
}
