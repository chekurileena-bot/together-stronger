import type {
  FocusActivityType,
  FocusSessionRecord,
  FocusSessionStatus,
  ProfileId,
} from "../../lib/database/schema.ts";

export const FOCUS_ACTIVITY_TYPES: readonly FocusActivityType[] = [
  "Study",
  "Reading",
  "Bible Study",
  "Assignment",
  "Research",
  "Other",
] as const;

export const DEFAULT_DAILY_FOCUS_GOAL_MINUTES = 120;

export function getFocusLocalDateIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftFocusDateIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.slice(0, 10).split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getFocusLocalDateIso(dt);
}

export function resolveSessionStatus(
  session: FocusSessionRecord,
): FocusSessionStatus {
  if (session.status === "running" || session.status === "paused") {
    return session.status;
  }
  return "completed";
}

export function resolveActivityType(
  session: FocusSessionRecord,
): FocusActivityType {
  if (session.activityType) return session.activityType;
  if (session.sessionType === "bible_reading") return "Bible Study";
  if (
    FOCUS_ACTIVITY_TYPES.includes(session.category as FocusActivityType)
  ) {
    return session.category as FocusActivityType;
  }
  return "Study";
}

export function activityTypeToSessionType(
  activityType: FocusActivityType,
): FocusSessionRecord["sessionType"] {
  if (activityType === "Bible Study") return "bible_reading";
  if (activityType === "Research") return "deep_work";
  return "study";
}

/**
 * Calculates elapsed seconds strictly from persisted timestamps (`startedAt`,
 * `lastResumedAt`, and `accumulatedSeconds`) so browser refreshes, reloads,
 * and tab suspension never drift or lose elapsed time.
 */
export function computeSessionElapsedSeconds(
  session: FocusSessionRecord,
  nowMs: number = Date.now(),
): number {
  const status = resolveSessionStatus(session);
  if (status === "completed") {
    if (typeof session.durationSeconds === "number") {
      return Math.max(0, Math.round(session.durationSeconds));
    }
    return Math.max(0, Math.round((session.durationMinutes || 0) * 60));
  }

  const baseSeconds = Math.max(0, Math.floor(session.accumulatedSeconds ?? 0));
  if (status === "paused") {
    return baseSeconds;
  }

  const resumeIso = session.lastResumedAt || session.startedAt;
  const resumeMs = Date.parse(resumeIso);
  if (!Number.isFinite(resumeMs)) {
    return baseSeconds;
  }
  const liveDelta = Math.max(0, Math.floor((nowMs - resumeMs) / 1000));
  return baseSeconds + liveDelta;
}

export function formatSecondsToHhMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [
    String(hrs).padStart(2, "0"),
    String(mins).padStart(2, "0"),
    String(secs).padStart(2, "0"),
  ].join(":");
}

export function formatDurationReadable(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe < 60) return `${safe}s`;
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function formatSessionClockTime(isoTimestamp?: string | null): string {
  if (!isoTimestamp) return "—";
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function parseSessionTags(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  );
}

export type FocusProfileScope = "all" | "female" | "male" | "shared";

export function isFocusSessionVisibleToScope(
  session: FocusSessionRecord,
  scope: FocusProfileScope,
  viewerProfileId: ProfileId,
): boolean {
  if (session.visibility === "private" && session.createdBy !== viewerProfileId) {
    return false;
  }
  if (scope === "all") return true;
  if (scope === "shared") {
    return (
      session.visibility === "shared" &&
      (!session.assignedTo || session.assignedTo === "both")
    );
  }
  if (session.assignedTo) {
    return session.assignedTo === scope || session.assignedTo === "both";
  }
  return session.createdBy === scope;
}

export interface FocusHistoryFilters {
  query?: string;
  date?: string; // "" or YYYY-MM-DD
  activityType?: "All" | FocusActivityType;
  profileScope?: FocusProfileScope;
}

export function filterCompletedFocusSessions(
  sessions: FocusSessionRecord[],
  filters: FocusHistoryFilters,
  viewerProfileId: ProfileId,
): FocusSessionRecord[] {
  const cleanQuery = (filters.query ?? "").trim().toLowerCase();
  const cleanDate = (filters.date ?? "").trim().slice(0, 10);
  const activity = filters.activityType ?? "All";
  const scope = filters.profileScope ?? "all";

  return sessions
    .filter((s) => {
      if (resolveSessionStatus(s) !== "completed") return false;
      if (!isFocusSessionVisibleToScope(s, scope, viewerProfileId)) {
        return false;
      }
      if (cleanDate && s.date.slice(0, 10) !== cleanDate) {
        return false;
      }
      if (activity !== "All" && resolveActivityType(s) !== activity) {
        return false;
      }
      if (cleanQuery) {
        const haystack = [
          s.title,
          s.subject,
          s.category,
          resolveActivityType(s),
          s.notes,
          ...(s.tags ?? []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(cleanQuery)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return b.startedAt.localeCompare(a.startedAt);
    });
}

export interface DailyFocusGoalProgress {
  goalMinutes: number;
  completedSecondsToday: number;
  completedMinutesToday: number;
  remainingMinutes: number;
  progressPercent: number;
  goalCompleted: boolean;
  sessionsCompletedToday: number;
}

export function computeDailyFocusGoalProgress(
  sessions: FocusSessionRecord[],
  todayIso: string,
  goalMinutes: number,
  viewerProfileId: ProfileId,
  scope: FocusProfileScope = "all",
): DailyFocusGoalProgress {
  const safeGoal = Math.max(10, Math.round(goalMinutes));
  const cleanToday = todayIso.slice(0, 10);
  const todayCompleted = sessions.filter(
    (s) =>
      resolveSessionStatus(s) === "completed" &&
      s.date.slice(0, 10) === cleanToday &&
      isFocusSessionVisibleToScope(s, scope, viewerProfileId),
  );

  const completedSecondsToday = todayCompleted.reduce(
    (sum, s) => sum + computeSessionElapsedSeconds(s),
    0,
  );
  const completedMinutesToday = Number((completedSecondsToday / 60).toFixed(1));
  const remainingMinutes = Math.max(
    0,
    Number((safeGoal - completedMinutesToday).toFixed(1)),
  );
  const progressPercent = Math.min(
    100,
    Math.round((completedSecondsToday / (safeGoal * 60)) * 100),
  );

  return {
    goalMinutes: safeGoal,
    completedSecondsToday,
    completedMinutesToday,
    remainingMinutes,
    progressPercent,
    goalCompleted: completedSecondsToday >= safeGoal * 60,
    sessionsCompletedToday: todayCompleted.length,
  };
}

export interface FocusPeriodSummary {
  dailySeconds: number;
  dailyMinutes: number;
  weeklySeconds: number;
  weeklyMinutes: number;
  monthlySeconds: number;
  monthlyMinutes: number;
  totalHours: number;
  completedCount: number;
  averageMinutes: number;
  activityBreakdown: Array<{
    activityType: FocusActivityType;
    seconds: number;
    minutes: number;
    sessions: number;
  }>;
  subjectBreakdown: Array<{
    subject: string;
    seconds: number;
    minutes: number;
    sessions: number;
  }>;
}

export function computeFocusPeriodSummary(
  sessions: FocusSessionRecord[],
  todayIso: string,
  viewerProfileId: ProfileId,
  scope: FocusProfileScope = "all",
): FocusPeriodSummary {
  const cleanToday = todayIso.slice(0, 10) || getFocusLocalDateIso();
  const weekStart = shiftFocusDateIso(cleanToday, -6);
  const monthPrefix = cleanToday.slice(0, 7);

  const completed = sessions.filter(
    (s) =>
      resolveSessionStatus(s) === "completed" &&
      isFocusSessionVisibleToScope(s, scope, viewerProfileId),
  );

  let dailySeconds = 0;
  let weeklySeconds = 0;
  let monthlySeconds = 0;
  let totalSecondsAll = 0;

  const byActivity = new Map<
    FocusActivityType,
    { seconds: number; sessions: number }
  >();
  const bySubject = new Map<string, { seconds: number; sessions: number }>();

  for (const s of completed) {
    const secs = computeSessionElapsedSeconds(s);
    const day = s.date.slice(0, 10);
    totalSecondsAll += secs;
    if (day === cleanToday) dailySeconds += secs;
    if (day >= weekStart && day <= cleanToday) weeklySeconds += secs;
    if (day.slice(0, 7) === monthPrefix) monthlySeconds += secs;

    const act = resolveActivityType(s);
    const curAct = byActivity.get(act) ?? { seconds: 0, sessions: 0 };
    curAct.seconds += secs;
    curAct.sessions += 1;
    byActivity.set(act, curAct);

    const subj = (s.subject || s.title || "General Study").trim();
    const curSubj = bySubject.get(subj) ?? { seconds: 0, sessions: 0 };
    curSubj.seconds += secs;
    curSubj.sessions += 1;
    bySubject.set(subj, curSubj);
  }

  const activityBreakdown = Array.from(byActivity.entries())
    .map(([activityType, v]) => ({
      activityType,
      seconds: v.seconds,
      minutes: Number((v.seconds / 60).toFixed(1)),
      sessions: v.sessions,
    }))
    .sort((a, b) => b.seconds - a.seconds);

  const subjectBreakdown = Array.from(bySubject.entries())
    .map(([subject, v]) => ({
      subject,
      seconds: v.seconds,
      minutes: Number((v.seconds / 60).toFixed(1)),
      sessions: v.sessions,
    }))
    .sort((a, b) => b.seconds - a.seconds);

  return {
    dailySeconds,
    dailyMinutes: Number((dailySeconds / 60).toFixed(1)),
    weeklySeconds,
    weeklyMinutes: Number((weeklySeconds / 60).toFixed(1)),
    monthlySeconds,
    monthlyMinutes: Number((monthlySeconds / 60).toFixed(1)),
    totalHours: Number((totalSecondsAll / 3600).toFixed(2)),
    completedCount: completed.length,
    averageMinutes:
      completed.length > 0
        ? Number((totalSecondsAll / 60 / completed.length).toFixed(1))
        : 0,
    activityBreakdown,
    subjectBreakdown,
  };
}
