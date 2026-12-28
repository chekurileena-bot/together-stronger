import type { TogetherStrongerDb } from "../../lib/database/db.ts";
import type {
  AssignmentRecord,
  BibleReadingRecord,
  CalendarEventRecord,
  FocusSessionRecord,
  HabitLogRecord,
  HabitRecord,
  NotificationRecord,
  PrayerLogRecord,
  PrayerRequestRecord,
  ProfileId,
  RecordVisibility,
  TaskRecord,
} from "../../lib/database/schema.ts";
import {
  DEFAULT_DAILY_FOCUS_GOAL_MINUTES,
  computeDailyFocusGoalProgress,
} from "../focus/logic.ts";
import { isHabitRelevantToProfile, isHabitScheduledOnDate } from "../habits/logic.ts";
import { resolvePrayerStatus } from "../prayers/logic.ts";
import { getEffectiveTaskDate, isTaskOverdue } from "../tasks/logic.ts";
import type { NotificationPreferences } from "../../lib/storage/storage-types.ts";

export interface NotificationEvaluationInput {
  todayIso: string;
  currentTimeHHmm?: string;
  viewerProfileId: ProfileId;
  preferences: NotificationPreferences;
  dailyFocusGoalMinutes?: number;
  ignoreTimeGate?: boolean;
  tasks: TaskRecord[];
  assignments: AssignmentRecord[];
  habits: HabitRecord[];
  habitLogs: HabitLogRecord[];
  bibleReadings: BibleReadingRecord[];
  prayerRequests: PrayerRequestRecord[];
  prayerLogs: PrayerLogRecord[];
  focusSessions: FocusSessionRecord[];
  calendarEvents: CalendarEventRecord[];
}

export interface GeneratedNotificationCandidate {
  dedupeKey: string;
  date: string;
  category: string;
  title: string;
  message: string;
  targetProfileId: ProfileId | "both";
  sourceId: string;
  sourceHref: string;
  visibility: RecordVisibility;
  createdBy: ProfileId;
}

export function getLocalTimeHHmm(date = new Date()): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function isTimeAtOrAfter(
  currentTimeHHmm: string,
  targetTimeHHmm: string | null | undefined,
  ignoreTimeGate = false,
): boolean {
  if (ignoreTimeGate) return true;
  if (!targetTimeHHmm || !/^\d{2}:\d{2}$/.test(targetTimeHHmm)) return true;
  return currentTimeHHmm >= targetTimeHHmm;
}

function isVisibleToViewer(
  record: { visibility: RecordVisibility; createdBy: ProfileId },
  viewerProfileId: ProfileId,
): boolean {
  return !(
    record.visibility === "private" && record.createdBy !== viewerProfileId
  );
}

/**
 * Pure reminder generator across all modules. Uses deterministic `dedupeKey` values
 * and suppresses reminders for completed tasks, completed/submitted assignments, and
 * already-completed daily routines.
 */
export function evaluateLocalReminders(
  input: NotificationEvaluationInput,
): GeneratedNotificationCandidate[] {
  const { preferences, viewerProfileId } = input;
  if (!preferences.enabled) return [];

  const todayIso = input.todayIso.slice(0, 10);
  const currentHHmm = input.currentTimeHHmm ?? getLocalTimeHHmm();
  const candidates: GeneratedNotificationCandidate[] = [];

  // 1. Tasks (due today or overdue; NEVER completed tasks)
  if (preferences.tasks) {
    for (const task of input.tasks) {
      if (task.completed) continue;
      if (!isVisibleToViewer(task, viewerProfileId)) continue;
      if (task.assignedTo !== "both" && task.assignedTo !== viewerProfileId) {
        continue;
      }

      const effectiveDate = getEffectiveTaskDate(task);
      const overdue = isTaskOverdue(task, todayIso);
      const isDueToday = effectiveDate === todayIso;
      if (!overdue && !isDueToday) continue;

      if (
        isDueToday &&
        !overdue &&
        task.dueTime &&
        !isTimeAtOrAfter(currentHHmm, task.dueTime, input.ignoreTimeGate)
      ) {
        continue;
      }

      candidates.push({
        dedupeKey: `task:${task.id}:${todayIso}:${overdue ? "overdue" : "due"}`,
        date: todayIso,
        category: "Task",
        title: overdue ? `Overdue task: ${task.title}` : `Task due today: ${task.title}`,
        message: overdue
          ? `Originally scheduled for ${effectiveDate}. Open To-do List to catch up.`
          : task.dueTime
            ? `Due today at ${task.dueTime}.`
            : "Scheduled for completion today.",
        targetProfileId: task.assignedTo,
        sourceId: task.id,
        sourceHref: "/tasks",
        visibility: task.visibility,
        createdBy: task.createdBy,
      });
    }
  }

  // 2. Assignments (due today, due tomorrow, or overdue; NEVER completed/submitted)
  if (preferences.assignments) {
    for (const assignment of input.assignments) {
      if (
        assignment.status === "completed" ||
        assignment.status === "submitted"
      ) {
        continue;
      }
      if (!isVisibleToViewer(assignment, viewerProfileId)) continue;
      if (
        assignment.assignedTo !== "both" &&
        assignment.assignedTo !== viewerProfileId
      ) {
        continue;
      }

      const due = assignment.dueDate.slice(0, 10);
      if (due > todayIso) {
        // Check if within 1 day (tomorrow)
        const [ty, tm, td] = todayIso.split("-").map(Number);
        const tomorrow = new Date(ty || 2026, (tm || 1) - 1, (td || 1) + 1);
        const tomorrowIso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
        if (due !== tomorrowIso) continue;

        candidates.push({
          dedupeKey: `assignment:${assignment.id}:${todayIso}:tomorrow`,
          date: todayIso,
          category: "Assignment",
          title: `Assignment due tomorrow: ${assignment.title}`,
          message: `${assignment.course} submission deadline is ${due}.`,
          targetProfileId: assignment.assignedTo,
          sourceId: assignment.id,
          sourceHref: "/assignments",
          visibility: assignment.visibility,
          createdBy: assignment.createdBy,
        });
        continue;
      }

      const overdue = due < todayIso;
      candidates.push({
        dedupeKey: `assignment:${assignment.id}:${todayIso}:${overdue ? "overdue" : "today"}`,
        date: todayIso,
        category: "Assignment",
        title: overdue
          ? `Overdue assignment: ${assignment.title}`
          : `Assignment due today: ${assignment.title}`,
        message: `${assignment.course} (${overdue ? `was due ${due}` : "due today"}).`,
        targetProfileId: assignment.assignedTo,
        sourceId: assignment.id,
        sourceHref: "/assignments",
        visibility: assignment.visibility,
        createdBy: assignment.createdBy,
      });
    }
  }

  // 3. Habit reminders (scheduled today and not yet logged completed)
  if (preferences.habits) {
    const completedTodayHabitIds = new Set(
      input.habitLogs
        .filter(
          (l) =>
            l.completed &&
            l.date.slice(0, 10) === todayIso &&
            l.createdBy === viewerProfileId,
        )
        .map((l) => l.habitId),
    );

    const pendingHabits = input.habits.filter((habit) => {
      if (!isVisibleToViewer(habit, viewerProfileId)) return false;
      if (!isHabitRelevantToProfile(habit, viewerProfileId)) return false;
      if (!isHabitScheduledOnDate(habit, todayIso)) return false;
      if (completedTodayHabitIds.has(habit.id)) return false;
      const triggerTime = habit.reminderTime ?? preferences.habitReminderTime;
      return isTimeAtOrAfter(currentHHmm, triggerTime, input.ignoreTimeGate);
    });

    if (pendingHabits.length > 0) {
      for (const habit of pendingHabits.slice(0, 3)) {
        candidates.push({
          dedupeKey: `habit:${habit.id}:${todayIso}:${viewerProfileId}`,
          date: todayIso,
          category: "Habit",
          title: `Habit reminder: ${habit.title}`,
          message:
            habit.reminderTime
              ? `Scheduled for ${habit.reminderTime} today.`
              : "Scheduled on your habit tracker today.",
          targetProfileId: viewerProfileId,
          sourceId: habit.id,
          sourceHref: "/habits",
          visibility: habit.visibility,
          createdBy: habit.createdBy,
        });
      }
    }
  }

  // 4. Bible Reading reminders
  if (
    preferences.bibleReading &&
    isTimeAtOrAfter(
      currentHHmm,
      preferences.bibleReminderTime,
      input.ignoreTimeGate,
    )
  ) {
    const todayIncompleteReadings = input.bibleReadings.filter(
      (r) =>
        isVisibleToViewer(r, viewerProfileId) &&
        r.date.slice(0, 10) === todayIso &&
        r.completed === false &&
        (!r.assignedTo ||
          r.assignedTo === "both" ||
          r.assignedTo === viewerProfileId),
    );

    if (todayIncompleteReadings.length > 0) {
      const first = todayIncompleteReadings[0];
      candidates.push({
        dedupeKey: `bible:${todayIso}:${viewerProfileId}`,
        date: todayIso,
        category: "Bible Reading",
        title: `Today's Bible Reading: ${first.book} ${first.chapters}`,
        message:
          todayIncompleteReadings.length > 1
            ? `${todayIncompleteReadings.length} readings scheduled today in your reading plan.`
            : "Open Bible Reading to continue your plan.",
        targetProfileId: viewerProfileId,
        sourceId: first.id,
        sourceHref: "/bible",
        visibility: "shared",
        createdBy: viewerProfileId,
      });
    }
  }

  // 5. Prayer reminders
  if (
    preferences.prayers &&
    isTimeAtOrAfter(
      currentHHmm,
      preferences.prayerReminderTime,
      input.ignoreTimeGate,
    )
  ) {
    const dailyPrayerDone = input.prayerLogs.some(
      (l) =>
        l.completed &&
        l.scopeKey === "daily" &&
        l.date.slice(0, 10) === todayIso &&
        l.createdBy === viewerProfileId,
    );

    if (!dailyPrayerDone) {
      const activePrayerCount = input.prayerRequests.filter(
        (p) =>
          isVisibleToViewer(p, viewerProfileId) &&
          resolvePrayerStatus(p) === "active" &&
          (!p.assignedTo ||
            p.assignedTo === "both" ||
            p.assignedTo === viewerProfileId),
      ).length;

      if (activePrayerCount > 0) {
        candidates.push({
          dedupeKey: `prayer:daily:${todayIso}:${viewerProfileId}`,
          date: todayIso,
          category: "Prayer",
          title: "Daily Prayer Reminder",
          message: `Take a quiet moment for your ${activePrayerCount} active prayer ${activePrayerCount === 1 ? "request" : "requests"}.`,
          targetProfileId: viewerProfileId,
          sourceId: "daily-prayer",
          sourceHref: "/prayers",
          visibility: "shared",
          createdBy: viewerProfileId,
        });
      }
    }
  }

  // 6. Daily Study / Focus Goal notification
  if (preferences.studyGoal) {
    const goalMinutes =
      input.dailyFocusGoalMinutes ?? DEFAULT_DAILY_FOCUS_GOAL_MINUTES;
    const focusProgress = computeDailyFocusGoalProgress(
      input.focusSessions,
      todayIso,
      goalMinutes,
      viewerProfileId,
      viewerProfileId,
    );
    if (focusProgress.goalCompleted) {
      candidates.push({
        dedupeKey: `study-goal:${todayIso}:${viewerProfileId}:${goalMinutes}`,
        date: todayIso,
        category: "Study Goal",
        title: "Daily Focus Goal Reached!",
        message: `You completed ${focusProgress.completedMinutesToday} min toward your ${goalMinutes} min daily study target.`,
        targetProfileId: viewerProfileId,
        sourceId: "daily-study-goal",
        sourceHref: "/focus-timer",
        visibility: "shared",
        createdBy: viewerProfileId,
      });
    }
  }

  // 7. Personal Calendar Events today
  if (preferences.calendarEvents) {
    for (const event of input.calendarEvents) {
      if (!isVisibleToViewer(event, viewerProfileId)) continue;
      if (event.date.slice(0, 10) !== todayIso) continue;
      if (
        event.assignedTo &&
        event.assignedTo !== "both" &&
        event.assignedTo !== viewerProfileId
      ) {
        continue;
      }
      if (
        event.startTime &&
        !isTimeAtOrAfter(currentHHmm, event.startTime, input.ignoreTimeGate)
      ) {
        continue;
      }

      candidates.push({
        dedupeKey: `event:${event.id}:${todayIso}`,
        date: todayIso,
        category: "Calendar",
        title: `Calendar Event: ${event.title}`,
        message: event.startTime
          ? `Scheduled today at ${event.startTime}.`
          : `Scheduled on your calendar today (${event.category}).`,
        targetProfileId: event.assignedTo ?? viewerProfileId,
        sourceId: event.id,
        sourceHref: "/calendar",
        visibility: event.visibility,
        createdBy: event.createdBy,
      });
    }
  }

  return candidates;
}

export function canTriggerBrowserNotification(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    Notification.permission === "granted"
  );
}

/**
 * Evaluates due local reminders, writes non-duplicate entries to IndexedDB `notifications`,
 * and dispatches browser notifications only when enabled and permission is granted.
 */
export async function syncLocalNotifications(
  db: TogetherStrongerDb,
  options: {
    todayIso: string;
    viewerProfileId: ProfileId;
    preferences: NotificationPreferences;
    dailyFocusGoalMinutes?: number;
    ignoreTimeGate?: boolean;
  },
): Promise<NotificationRecord[]> {
  if (!options.preferences.enabled) return [];

  const [
    tasks,
    assignments,
    habits,
    habitLogs,
    bibleReadings,
    prayerRequests,
    prayerLogs,
    focusSessions,
    calendarEvents,
    existingNotifications,
  ] = await Promise.all([
    db.tasks.toArray(),
    db.assignments.toArray(),
    db.habits.toArray(),
    db.habitLogs.toArray(),
    db.bibleReadings.toArray(),
    db.prayerRequests.toArray(),
    db.prayerLogs.toArray(),
    db.focusSessions.toArray(),
    db.calendarEvents.toArray(),
    db.notifications.toArray(),
  ]);

  const candidates = evaluateLocalReminders({
    todayIso: options.todayIso,
    viewerProfileId: options.viewerProfileId,
    preferences: options.preferences,
    dailyFocusGoalMinutes: options.dailyFocusGoalMinutes,
    ignoreTimeGate: options.ignoreTimeGate,
    tasks,
    assignments,
    habits,
    habitLogs,
    bibleReadings,
    prayerRequests,
    prayerLogs,
    focusSessions,
    calendarEvents,
  });

  const existingKeys = new Set(
    existingNotifications
      .map((n) => n.dedupeKey)
      .filter((k): k is string => Boolean(k)),
  );

  const inserted: NotificationRecord[] = [];
  const nowIso = new Date().toISOString();

  await db.transaction("rw", db.notifications, async () => {
    for (const candidate of candidates) {
      if (existingKeys.has(candidate.dedupeKey)) continue;
      existingKeys.add(candidate.dedupeKey);

      const id = `notif:${candidate.dedupeKey}`;
      const already = await db.notifications.get(id);
      if (already) continue;

      const record: NotificationRecord = {
        id,
        date: candidate.date,
        category: candidate.category,
        title: candidate.title,
        message: candidate.message,
        targetProfileId: candidate.targetProfileId,
        read: false,
        dedupeKey: candidate.dedupeKey,
        sourceId: candidate.sourceId,
        sourceHref: candidate.sourceHref,
        createdBy: candidate.createdBy,
        updatedBy: candidate.createdBy,
        createdAt: nowIso,
        updatedAt: nowIso,
        visibility: candidate.visibility,
        syncStatus: "local",
      };
      await db.notifications.put(record);
      inserted.push(record);
    }
  });

  if (
    inserted.length > 0 &&
    options.preferences.browserNotificationsEnabled &&
    canTriggerBrowserNotification()
  ) {
    for (const item of inserted.slice(0, 3)) {
      try {
        new Notification(item.title, {
          body: item.message,
        });
      } catch {
        // Ignore OS/browser notification dispatch restrictions
      }
    }
  }

  return inserted;
}
