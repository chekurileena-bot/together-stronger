import { getLocalDateIso, shiftIsoDate } from "../dashboard/metrics.ts";
import type {
  ProfileId,
  TaskPriority,
  TaskRecurrence,
  TaskRecord,
} from "../../lib/database/schema.ts";

export type TaskViewTab =
  | "today"
  | "upcoming"
  | "overdue"
  | "completed"
  | "all";

export type TaskSortOption =
  | "due_asc"
  | "due_desc"
  | "priority_desc"
  | "priority_asc";

export const TASK_PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export function computeNextRecurrenceDate(
  baseDateIso: string,
  recurrence: TaskRecurrence,
  customIntervalDays = 2,
): string | null {
  if (recurrence === "none") return null;
  if (recurrence === "daily") return shiftIsoDate(baseDateIso, 1);
  if (recurrence === "weekly") return shiftIsoDate(baseDateIso, 7);
  if (recurrence === "custom") {
    const step = Math.max(1, Math.round(customIntervalDays || 1));
    return shiftIsoDate(baseDateIso, step);
  }

  // monthly: clamp day to the last valid day of the next calendar month
  const [y, m, d] = baseDateIso.split("-").map(Number);
  const year = y || 2026;
  const monthIndex = (m || 1) - 1;
  const targetMonthIndex = monthIndex + 1;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = targetMonthIndex % 12;
  const maxDayInTarget = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(d || 1, maxDayInTarget);
  return getLocalDateIso(new Date(targetYear, normalizedMonth, clampedDay));
}

export function getEffectiveTaskDate(task: TaskRecord): string {
  return (task.dueDate ?? task.date).slice(0, 10);
}

export function isTaskOverdue(
  task: TaskRecord,
  todayIso = getLocalDateIso(),
): boolean {
  if (task.completed) return false;
  const due = getEffectiveTaskDate(task);
  return due < todayIso;
}

export interface TaskFilterOptions {
  view: TaskViewTab;
  statusFilter: "all" | "pending" | "completed";
  priorityFilter: "all" | TaskPriority;
  profileFilter: "all" | ProfileId | "both";
  dateFilter: string;
  searchQuery: string;
  sortBy: TaskSortOption;
  todayIso?: string;
}

export function filterAndSortTasks(
  tasks: TaskRecord[],
  options: TaskFilterOptions,
): TaskRecord[] {
  const todayIso = options.todayIso ?? getLocalDateIso();
  const cleanSearch = options.searchQuery.trim().toLowerCase();

  const filtered = tasks.filter((task) => {
    const due = getEffectiveTaskDate(task);

    if (options.view === "today" && due !== todayIso) return false;
    if (options.view === "upcoming" && (task.completed || due <= todayIso)) {
      return false;
    }
    if (options.view === "overdue" && !isTaskOverdue(task, todayIso)) {
      return false;
    }
    if (options.view === "completed" && !task.completed) return false;

    if (options.statusFilter === "pending" && task.completed) return false;
    if (options.statusFilter === "completed" && !task.completed) return false;

    if (
      options.priorityFilter !== "all" &&
      task.priority !== options.priorityFilter
    ) {
      return false;
    }

    if (
      options.profileFilter !== "all" &&
      task.assignedTo !== options.profileFilter
    ) {
      return false;
    }

    if (options.dateFilter && due !== options.dateFilter) {
      return false;
    }

    if (cleanSearch) {
      const haystack = [
        task.title,
        task.description ?? "",
        task.category,
        ...(task.tags ?? []),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(cleanSearch)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (options.sortBy === "priority_desc") {
      const diff =
        TASK_PRIORITY_WEIGHT[b.priority] - TASK_PRIORITY_WEIGHT[a.priority];
      if (diff !== 0) return diff;
    } else if (options.sortBy === "priority_asc") {
      const diff =
        TASK_PRIORITY_WEIGHT[a.priority] - TASK_PRIORITY_WEIGHT[b.priority];
      if (diff !== 0) return diff;
    } else if (options.sortBy === "due_desc") {
      const dateCmp = getEffectiveTaskDate(b).localeCompare(
        getEffectiveTaskDate(a),
      );
      if (dateCmp !== 0) return dateCmp;
    } else {
      const dateCmp = getEffectiveTaskDate(a).localeCompare(
        getEffectiveTaskDate(b),
      );
      if (dateCmp !== 0) return dateCmp;
    }

    if (a.completed !== b.completed) {
      return Number(a.completed) - Number(b.completed);
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export interface TasksSummaryMetrics {
  total: number;
  completed: number;
  completionPercent: number;
  todayTotal: number;
  todayCompleted: number;
  todayPercent: number;
  overdueCount: number;
}

export function computeTasksSummary(
  tasks: TaskRecord[],
  todayIso = getLocalDateIso(),
): TasksSummaryMetrics {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const todayList = tasks.filter((t) => getEffectiveTaskDate(t) === todayIso);
  const todayTotal = todayList.length;
  const todayCompleted = todayList.filter((t) => t.completed).length;
  const overdueCount = tasks.filter((t) => isTaskOverdue(t, todayIso)).length;

  return {
    total,
    completed,
    completionPercent: total > 0 ? Math.round((completed / total) * 100) : 0,
    todayTotal,
    todayCompleted,
    todayPercent:
      todayTotal > 0 ? Math.round((todayCompleted / todayTotal) * 100) : 0,
    overdueCount,
  };
}
