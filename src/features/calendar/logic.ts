import type {
  AssignmentRecord,
  BibleReadingPlanRecord,
  BibleReadingRecord,
  CalendarEventRecord,
  FocusSessionRecord,
  GoalRecord,
  HabitLogRecord,
  HabitRecord,
  PrayerRequestRecord,
  ProfileId,
  RecordVisibility,
  TaskRecord,
} from "../../lib/database/schema.ts";
import { getAssignmentEffectiveStatus } from "../assignments/logic.ts";
import { resolveSessionStatus, computeSessionElapsedSeconds } from "../focus/logic.ts";
import {
  isHabitRelevantToProfile,
  isHabitScheduledOnDate,
} from "../habits/logic.ts";
import { resolvePrayerStatus } from "../prayers/logic.ts";
import { getEffectiveTaskDate, isTaskOverdue } from "../tasks/logic.ts";

export type CalendarViewMode = "month" | "week" | "day";

export const CALENDAR_CATEGORIES = [
  "Personal",
  "Study",
  "Work",
  "Bible",
  "Prayer",
  "Health",
  "Important",
  "Other",
] as const;

export type CalendarCategory = (typeof CALENDAR_CATEGORIES)[number];

export type CalendarItemSource =
  | "personal_event"
  | "task"
  | "assignment"
  | "goal"
  | "goal_milestone"
  | "habit"
  | "bible_reading"
  | "prayer"
  | "focus_session";

export interface CalendarItem {
  id: string;
  source: CalendarItemSource;
  sourceRecordId: string;
  date: string; // strict local YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  title: string;
  description?: string;
  category: CalendarCategory;
  assignedTo: ProfileId | "both";
  visibility: RecordVisibility;
  createdBy: ProfileId;
  completed: boolean;
  overdue: boolean;
  isImportant: boolean;
  statusLabel: string;
  href: string;
  notes?: string;
  editablePersonalEvent?: CalendarEventRecord;
}

export interface CalendarFilters {
  searchQuery: string;
  category: "all" | CalendarCategory;
  profile: "all" | ProfileId | "both";
  visibility: "all" | RecordVisibility;
  sourceFilter: "all" | CalendarItemSource;
}

/**
 * Formats a Date into strict local YYYY-MM-DD without UTC conversion shifts.
 */
export function getCalendarLocalDateIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string strictly into local midnight Date (never UTC).
 */
export function parseCalendarDateIso(dateIso: string): Date {
  const [y, m, d] = dateIso.slice(0, 10).split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function shiftCalendarDateIso(
  dateIso: string,
  deltaDays: number,
): string {
  const dt = parseCalendarDateIso(dateIso);
  dt.setDate(dt.getDate() + deltaDays);
  return getCalendarLocalDateIso(dt);
}

export function shiftCalendarMonth(dateIso: string, deltaMonths: number): string {
  const dt = parseCalendarDateIso(dateIso);
  const originalDay = dt.getDate();
  const targetYear = dt.getFullYear();
  const targetMonth = dt.getMonth() + deltaMonths;
  const firstOfTarget = new Date(targetYear, targetMonth, 1);
  const maxDay = new Date(
    firstOfTarget.getFullYear(),
    firstOfTarget.getMonth() + 1,
    0,
  ).getDate();
  return getCalendarLocalDateIso(
    new Date(
      firstOfTarget.getFullYear(),
      firstOfTarget.getMonth(),
      Math.min(originalDay, maxDay),
    ),
  );
}

export function formatCalendarHeading(
  anchorDateIso: string,
  view: CalendarViewMode,
): string {
  const dt = parseCalendarDateIso(anchorDateIso);
  if (view === "month") {
    return dt.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
  }
  if (view === "day") {
    return dt.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }
  const weekDates = getWeekGridDates(anchorDateIso);
  const start = parseCalendarDateIso(weekDates[0]);
  const end = parseCalendarDateIso(weekDates[6]);
  return `${start.toLocaleDateString(undefined, { month: "short", day: "numeric" })} - ${end.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
}

export interface CalendarMonthCell {
  dateIso: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

/**
 * Builds a deterministic 42-cell (6 weeks x 7 days, Sunday-start) month grid.
 */
export function getMonthGridCells(anchorDateIso: string): CalendarMonthCell[] {
  const clean = anchorDateIso.slice(0, 10);
  const [y, m] = clean.split("-").map(Number);
  const year = y || 2026;
  const monthIndex = (m || 1) - 1;
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startOffset = firstOfMonth.getDay(); // 0 (Sun) - 6 (Sat)
  const gridStartIso = shiftCalendarDateIso(
    getCalendarLocalDateIso(firstOfMonth),
    -startOffset,
  );
  const currentMonthPrefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;

  const cells: CalendarMonthCell[] = [];
  for (let idx = 0; idx < 42; idx += 1) {
    const dateIso = shiftCalendarDateIso(gridStartIso, idx);
    cells.push({
      dateIso,
      dayNumber: Number(dateIso.slice(8, 10)),
      inCurrentMonth: dateIso.slice(0, 7) === currentMonthPrefix,
    });
  }
  return cells;
}

/**
 * Builds a 7-day Sunday-Saturday array for the week containing anchorDateIso.
 */
export function getWeekGridDates(anchorDateIso: string): string[] {
  const dt = parseCalendarDateIso(anchorDateIso);
  const startIso = shiftCalendarDateIso(anchorDateIso.slice(0, 10), -dt.getDay());
  return Array.from({ length: 7 }, (_, i) => shiftCalendarDateIso(startIso, i));
}

export function mapDomainCategoryToCalendarCategory(
  rawCategory: string | undefined,
  fallback: CalendarCategory = "Other",
): CalendarCategory {
  if (!rawCategory) return fallback;
  const normalized = rawCategory.trim().toLowerCase();
  if (normalized === "personal") return "Personal";
  if (
    normalized === "study" ||
    normalized === "academic" ||
    normalized === "research" ||
    normalized === "assignment"
  ) {
    return "Study";
  }
  if (normalized === "work" || normalized === "productivity") return "Work";
  if (
    normalized === "bible" ||
    normalized === "spiritual" ||
    normalized === "spiritual growth" ||
    normalized === "bible study"
  ) {
    return "Bible";
  }
  if (normalized === "prayer" || normalized === "gratitude") return "Prayer";
  if (normalized === "health" || normalized === "physical") return "Health";
  if (normalized === "important" || normalized === "relationship") {
    return "Important";
  }
  return CALENDAR_CATEGORIES.includes(rawCategory as CalendarCategory)
    ? (rawCategory as CalendarCategory)
    : fallback;
}

export interface CalendarSourceBundle {
  calendarEvents: CalendarEventRecord[];
  tasks: TaskRecord[];
  assignments: AssignmentRecord[];
  goals: GoalRecord[];
  habits: HabitRecord[];
  habitLogs: HabitLogRecord[];
  bibleReadings: BibleReadingRecord[];
  biblePlans: BibleReadingPlanRecord[];
  prayerRequests: PrayerRequestRecord[];
  focusSessions: FocusSessionRecord[];
}

function isRecordVisibleToProfile(
  record: { visibility: RecordVisibility; createdBy: ProfileId },
  viewerProfileId: ProfileId,
): boolean {
  if (record.visibility === "private" && record.createdBy !== viewerProfileId) {
    return false;
  }
  return true;
}

/**
 * Collects linked calendar items from all real IndexedDB stores across `visibleDates`
 * without duplicating task/assignment/goal records.
 */
export function buildUnifiedCalendarItems(
  bundle: CalendarSourceBundle,
  options: {
    viewerProfileId: ProfileId;
    visibleDates: string[];
    todayIso?: string;
  },
): CalendarItem[] {
  const todayIso = (options.todayIso ?? getCalendarLocalDateIso()).slice(0, 10);
  const dateSet = new Set(options.visibleDates.map((d) => d.slice(0, 10)));
  const items: CalendarItem[] = [];

  // 1. Personal Calendar Events (calendarEvents store)
  for (const event of bundle.calendarEvents) {
    if (!isRecordVisibleToProfile(event, options.viewerProfileId)) continue;
    const date = event.date.slice(0, 10);
    if (!dateSet.has(date)) continue;
    items.push({
      id: `event:${event.id}`,
      source: "personal_event",
      sourceRecordId: event.id,
      date,
      startTime: event.startTime,
      endTime: event.endTime,
      title: event.title,
      description: event.description,
      category: mapDomainCategoryToCalendarCategory(event.category, "Personal"),
      assignedTo: event.assignedTo ?? event.createdBy,
      visibility: event.visibility,
      createdBy: event.createdBy,
      completed: false,
      overdue: false,
      isImportant: Boolean(event.isImportant || event.category === "Important"),
      statusLabel: event.isImportant ? "Important Event" : "Personal Event",
      href: "/calendar",
      notes: event.notes,
      editablePersonalEvent: event,
    });
  }

  // 2. Tasks (linked directly to tasks store)
  for (const task of bundle.tasks) {
    if (!isRecordVisibleToProfile(task, options.viewerProfileId)) continue;
    const date = getEffectiveTaskDate(task);
    if (!dateSet.has(date)) continue;
    const overdue = isTaskOverdue(task, todayIso);
    items.push({
      id: `task:${task.id}`,
      source: "task",
      sourceRecordId: task.id,
      date,
      startTime: task.dueTime ?? undefined,
      title: task.title,
      description: task.description,
      category:
        task.priority === "urgent"
          ? "Important"
          : mapDomainCategoryToCalendarCategory(task.category, "Personal"),
      assignedTo: task.assignedTo,
      visibility: task.visibility,
      createdBy: task.createdBy,
      completed: task.completed,
      overdue,
      isImportant: task.priority === "urgent" || task.priority === "high",
      statusLabel: task.completed
        ? "Completed Task"
        : overdue
          ? "Overdue Task"
          : `${task.priority[0].toUpperCase()}${task.priority.slice(1)} Priority Task`,
      href: "/tasks",
    });
  }

  // 3. Academic Assignments
  for (const assignment of bundle.assignments) {
    if (!isRecordVisibleToProfile(assignment, options.viewerProfileId)) continue;
    const date = assignment.dueDate.slice(0, 10);
    if (!dateSet.has(date)) continue;
    const effectiveStatus = getAssignmentEffectiveStatus(assignment, todayIso);
    const done =
      assignment.status === "completed" || assignment.status === "submitted";
    items.push({
      id: `assignment:${assignment.id}`,
      source: "assignment",
      sourceRecordId: assignment.id,
      date,
      title: `${assignment.course}: ${assignment.title}`,
      description: assignment.description,
      category: "Study",
      assignedTo: assignment.assignedTo,
      visibility: assignment.visibility,
      createdBy: assignment.createdBy,
      completed: done,
      overdue: effectiveStatus === "overdue",
      isImportant:
        assignment.priority === "urgent" || assignment.priority === "high",
      statusLabel:
        effectiveStatus === "overdue"
          ? "Overdue Assignment"
          : effectiveStatus === "submitted"
            ? "Submitted Assignment"
            : effectiveStatus === "completed"
              ? "Completed Assignment"
              : "Assignment Deadline",
      href: "/assignments",
      notes: assignment.notes,
    });
  }

  // 4. Monthly Goals & Milestones
  for (const goal of bundle.goals) {
    if (!isRecordVisibleToProfile(goal, options.viewerProfileId)) continue;
    const targetDate = (goal.targetDate || `${goal.month}-01`).slice(0, 10);
    if (dateSet.has(targetDate)) {
      const overdue = !goal.completed && targetDate < todayIso;
      items.push({
        id: `goal:${goal.id}`,
        source: "goal",
        sourceRecordId: goal.id,
        date: targetDate,
        title: `Goal Target: ${goal.title}`,
        description: `${goal.currentValue}/${goal.targetValue} ${goal.unit} (${Math.round(goal.progressPercent)}%)`,
        category: mapDomainCategoryToCalendarCategory(goal.category, "Important"),
        assignedTo: goal.assignedTo,
        visibility: goal.visibility,
        createdBy: goal.createdBy,
        completed: goal.completed,
        overdue,
        isImportant: true,
        statusLabel: goal.completed
          ? "Goal Achieved"
          : `${Math.round(goal.progressPercent)}% Goal Progress`,
        href: "/goals",
      });
    }

    for (const ms of goal.milestones ?? []) {
      const milestoneDate = ms.reachedAt
        ? ms.reachedAt.slice(0, 10)
        : targetDate;
      if (!ms.reached || !dateSet.has(milestoneDate)) continue;
      items.push({
        id: `milestone:${goal.id}:${ms.id}`,
        source: "goal_milestone",
        sourceRecordId: goal.id,
        date: milestoneDate,
        title: `Milestone: ${ms.title}`,
        description: `${goal.title} (${ms.targetValue} ${goal.unit})`,
        category: mapDomainCategoryToCalendarCategory(goal.category, "Important"),
        assignedTo: goal.assignedTo,
        visibility: goal.visibility,
        createdBy: goal.createdBy,
        completed: true,
        overdue: false,
        isImportant: false,
        statusLabel: "Goal Milestone Reached",
        href: "/goals",
      });
    }
  }

  // 5. Scheduled Habits & Logs
  const completedHabitLogKeys = new Set(
    bundle.habitLogs
      .filter((log) => log.completed)
      .map((log) => `${log.habitId}:${log.date.slice(0, 10)}`),
  );

  for (const habit of bundle.habits) {
    if (!isRecordVisibleToProfile(habit, options.viewerProfileId)) continue;
    if (habit.archived) continue;
    for (const dayIso of dateSet) {
      if (!isHabitScheduledOnDate(habit, dayIso)) continue;
      const done = completedHabitLogKeys.has(`${habit.id}:${dayIso}`);
      items.push({
        id: `habit:${habit.id}:${dayIso}`,
        source: "habit",
        sourceRecordId: habit.id,
        date: dayIso,
        startTime: habit.preferredTime ?? undefined,
        title: habit.title,
        description: habit.description,
        category: mapDomainCategoryToCalendarCategory(habit.category, "Personal"),
        assignedTo: habit.assignedTo,
        visibility: habit.visibility,
        createdBy: habit.createdBy,
        completed: done,
        overdue: false,
        isImportant: false,
        statusLabel: done ? "Habit Completed" : "Scheduled Habit",
        href: "/habits",
      });
    }
  }

  // 6. Bible Reading Plan Schedule & Logs
  const planTitleMap = new Map(
    bundle.biblePlans.map((plan) => [plan.id, plan.title]),
  );
  for (const reading of bundle.bibleReadings) {
    if (!isRecordVisibleToProfile(reading, options.viewerProfileId)) continue;
    const date = reading.date.slice(0, 10);
    if (!dateSet.has(date)) continue;
    const done = reading.completed !== false;
    const planName = reading.planId ? planTitleMap.get(reading.planId) : null;
    items.push({
      id: `bible:${reading.id}`,
      source: "bible_reading",
      sourceRecordId: reading.id,
      date,
      title: `Bible: ${reading.book} ${reading.chapters}${reading.verseRange ? `:${reading.verseRange}` : ""}`,
      description: planName ?? reading.reflection,
      category: "Bible",
      assignedTo: reading.assignedTo ?? reading.createdBy,
      visibility: reading.visibility,
      createdBy: reading.createdBy,
      completed: done,
      overdue: !done && date < todayIso,
      isImportant: false,
      statusLabel: done ? "Reading Completed" : "Scheduled Bible Reading",
      href: "/bible",
    });
  }

  // 7. Prayer Target Dates / Reminders
  for (const prayer of bundle.prayerRequests) {
    if (!isRecordVisibleToProfile(prayer, options.viewerProfileId)) continue;
    const status = resolvePrayerStatus(prayer);
    if (status === "archived") continue;
    const reminderDate = prayer.targetDate?.slice(0, 10);
    if (!reminderDate || !dateSet.has(reminderDate)) continue;
    const answered = status === "answered";
    items.push({
      id: `prayer:${prayer.id}`,
      source: "prayer",
      sourceRecordId: prayer.id,
      date: reminderDate,
      title: `Prayer: ${prayer.title}`,
      description: prayer.details,
      category: "Prayer",
      assignedTo: prayer.assignedTo ?? prayer.createdBy,
      visibility: prayer.visibility,
      createdBy: prayer.createdBy,
      completed: answered,
      overdue: false,
      isImportant: prayer.priority === "high",
      statusLabel: answered ? "Answered Prayer" : "Prayer Reminder",
      href: "/prayers",
    });
  }

  // 8. Study & Focus Sessions
  for (const session of bundle.focusSessions) {
    if (!isRecordVisibleToProfile(session, options.viewerProfileId)) continue;
    const date = session.date.slice(0, 10);
    if (!dateSet.has(date)) continue;
    const status = resolveSessionStatus(session);
    const elapsedMins = Math.round(computeSessionElapsedSeconds(session) / 60);
    const sessionStartTime = session.startedAt
      ? (() => {
          const dt = new Date(session.startedAt);
          if (Number.isNaN(dt.getTime())) return undefined;
          return `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
        })()
      : undefined;

    items.push({
      id: `focus:${session.id}`,
      source: "focus_session",
      sourceRecordId: session.id,
      date,
      startTime: sessionStartTime,
      title: session.title || session.subject || "Focus Session",
      description: `${session.activityType ?? session.category} • ${elapsedMins} min`,
      category:
        session.activityType === "Bible Study" ? "Bible" : "Study",
      assignedTo: session.assignedTo ?? session.createdBy,
      visibility: session.visibility,
      createdBy: session.createdBy,
      completed: status === "completed",
      overdue: false,
      isImportant: false,
      statusLabel:
        status === "completed" ? `Focus (${elapsedMins}m)` : "Active Focus Timer",
      href: "/focus-timer",
    });
  }

  return sortCalendarItems(items);
}

export function sortCalendarItems(items: CalendarItem[]): CalendarItem[] {
  return [...items].sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;

    // Scheduled time comes first, sorted ascending
    if (a.startTime && b.startTime) {
      const timeCmp = a.startTime.localeCompare(b.startTime);
      if (timeCmp !== 0) return timeCmp;
    } else if (a.startTime && !b.startTime) {
      return -1;
    } else if (!a.startTime && b.startTime) {
      return 1;
    }

    if (a.isImportant !== b.isImportant) return a.isImportant ? -1 : 1;
    return a.title.localeCompare(b.title);
  });
}

export function filterCalendarItems(
  items: CalendarItem[],
  filters: CalendarFilters,
): CalendarItem[] {
  const cleanSearch = filters.searchQuery.trim().toLowerCase();

  return items.filter((item) => {
    if (filters.category !== "all" && item.category !== filters.category) {
      return false;
    }
    if (filters.visibility !== "all" && item.visibility !== filters.visibility) {
      return false;
    }
    if (filters.sourceFilter !== "all" && item.source !== filters.sourceFilter) {
      return false;
    }
    if (filters.profile !== "all") {
      if (filters.profile === "both") {
        if (item.assignedTo !== "both") return false;
      } else {
        if (
          item.assignedTo !== "both" &&
          item.assignedTo !== filters.profile
        ) {
          return false;
        }
      }
    }
    if (cleanSearch) {
      const haystack = [
        item.title,
        item.description,
        item.category,
        item.statusLabel,
        item.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(cleanSearch)) return false;
    }
    return true;
  });
}

export function getUpcomingAndOverdueItems(
  bundle: CalendarSourceBundle,
  viewerProfileId: ProfileId,
  todayIso = getCalendarLocalDateIso(),
): {
  overdue: CalendarItem[];
  upcoming: CalendarItem[];
  today: CalendarItem[];
} {
  const cleanToday = todayIso.slice(0, 10);
  // Look back up to 90 days for overdue items, forward 14 days for upcoming items
  const dateSet = new Set<string>([cleanToday]);
  for (const t of bundle.tasks) {
    if (!t.completed) {
      const d = getEffectiveTaskDate(t);
      if (d <= shiftCalendarDateIso(cleanToday, 14)) dateSet.add(d);
    }
  }
  for (const a of bundle.assignments) {
    if (a.status !== "completed" && a.status !== "submitted") {
      const d = a.dueDate.slice(0, 10);
      if (d <= shiftCalendarDateIso(cleanToday, 14)) dateSet.add(d);
    }
  }
  for (const e of bundle.calendarEvents) {
    const d = e.date.slice(0, 10);
    if (d >= cleanToday && d <= shiftCalendarDateIso(cleanToday, 14)) {
      dateSet.add(d);
    }
  }
  for (const g of bundle.goals) {
    const d = (g.targetDate || `${g.month}-01`).slice(0, 10);
    if (!g.completed && d <= shiftCalendarDateIso(cleanToday, 14)) {
      dateSet.add(d);
    }
  }
  for (const b of bundle.bibleReadings) {
    const d = b.date.slice(0, 10);
    if (d >= cleanToday && d <= shiftCalendarDateIso(cleanToday, 7)) {
      dateSet.add(d);
    }
  }
  for (const p of bundle.prayerRequests) {
    if (p.targetDate) {
      const d = p.targetDate.slice(0, 10);
      if (d >= cleanToday && d <= shiftCalendarDateIso(cleanToday, 14)) {
        dateSet.add(d);
      }
    }
  }

  const allItems = buildUnifiedCalendarItems(bundle, {
    viewerProfileId,
    visibleDates: Array.from(dateSet),
    todayIso: cleanToday,
  });

  const overdue = allItems.filter((item) => item.overdue);
  const today = allItems.filter((item) => item.date === cleanToday);
  const upcoming = allItems.filter(
    (item) =>
      item.date > cleanToday &&
      item.date <= shiftCalendarDateIso(cleanToday, 14) &&
      !item.completed &&
      item.source !== "habit",
  );

  return { overdue, today, upcoming };
}

export function isCalendarHabitProfileMatch(
  habit: HabitRecord,
  profileId: ProfileId,
): boolean {
  return isHabitRelevantToProfile(habit, profileId);
}
