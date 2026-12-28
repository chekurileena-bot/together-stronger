import { getLocalDateIso } from "../dashboard/metrics.ts";
import type {
  AssignmentRecord,
  AssignmentStatus,
  ProfileId,
} from "../../lib/database/schema.ts";

export type EffectiveAssignmentStatus = AssignmentStatus | "overdue";

export type AssignmentViewTab =
  | "all"
  | "upcoming"
  | "overdue"
  | "completed"
  | "submitted"
  | "calendar";

export function getAssignmentEffectiveStatus(
  assignment: Pick<AssignmentRecord, "status" | "dueDate">,
  todayIso = getLocalDateIso(),
): EffectiveAssignmentStatus {
  if (
    assignment.status !== "completed" &&
    assignment.status !== "submitted" &&
    assignment.dueDate.slice(0, 10) < todayIso
  ) {
    return "overdue";
  }
  return assignment.status;
}

export interface DeadlineCountdown {
  daysRemaining: number;
  label: string;
  tone: "overdue" | "urgent" | "upcoming" | "done";
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.slice(0, 10).split("-").map(Number);
  const [ty, tm, td] = toIso.slice(0, 10).split("-").map(Number);
  const fromUtc = Date.UTC(fy || 2026, (fm || 1) - 1, fd || 1);
  const toUtc = Date.UTC(ty || 2026, (tm || 1) - 1, td || 1);
  return Math.round((toUtc - fromUtc) / (1000 * 60 * 60 * 24));
}

export function getDeadlineCountdown(
  dueDate: string,
  status: AssignmentStatus,
  todayIso = getLocalDateIso(),
): DeadlineCountdown {
  const daysRemaining = diffDaysIso(todayIso, dueDate);

  if (status === "submitted") {
    return { daysRemaining, label: "Submitted", tone: "done" };
  }
  if (status === "completed") {
    return {
      daysRemaining,
      label: "Completed (awaiting submission)",
      tone: "done",
    };
  }
  if (daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining);
    return {
      daysRemaining,
      label:
        overdueDays === 1 ? "1 day overdue" : `${overdueDays} days overdue`,
      tone: "overdue",
    };
  }
  if (daysRemaining === 0) {
    return { daysRemaining: 0, label: "Due today", tone: "urgent" };
  }
  if (daysRemaining === 1) {
    return { daysRemaining: 1, label: "Due tomorrow", tone: "urgent" };
  }
  if (daysRemaining <= 3) {
    return {
      daysRemaining,
      label: `${daysRemaining} days left`,
      tone: "urgent",
    };
  }
  return {
    daysRemaining,
    label: `${daysRemaining} days left`,
    tone: "upcoming",
  };
}

export interface AssignmentFilterOptions {
  tab: AssignmentViewTab;
  subjectFilter: string;
  profileFilter: "all" | ProfileId | "both";
  searchQuery: string;
  todayIso?: string;
}

export function filterAssignments(
  assignments: AssignmentRecord[],
  options: AssignmentFilterOptions,
): AssignmentRecord[] {
  const todayIso = options.todayIso ?? getLocalDateIso();
  const cleanSearch = options.searchQuery.trim().toLowerCase();

  return assignments
    .filter((item) => {
      const effective = getAssignmentEffectiveStatus(item, todayIso);

      if (
        options.tab === "upcoming" &&
        (effective === "overdue" ||
          effective === "completed" ||
          effective === "submitted")
      ) {
        return false;
      }
      if (options.tab === "overdue" && effective !== "overdue") return false;
      if (options.tab === "completed" && item.status !== "completed") {
        return false;
      }
      if (options.tab === "submitted" && item.status !== "submitted") {
        return false;
      }

      if (
        options.subjectFilter !== "all" &&
        item.course.toLowerCase() !== options.subjectFilter.toLowerCase()
      ) {
        return false;
      }

      if (
        options.profileFilter !== "all" &&
        item.assignedTo !== options.profileFilter
      ) {
        return false;
      }

      if (cleanSearch) {
        const haystack = [
          item.title,
          item.course,
          item.description ?? "",
          item.notes ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(cleanSearch)) return false;
      }

      return true;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function listUniqueSubjects(assignments: AssignmentRecord[]): string[] {
  const set = new Set<string>();
  for (const item of assignments) {
    const clean = item.course.trim();
    if (clean) set.add(clean);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function groupAssignmentsByDueDate(
  assignments: AssignmentRecord[],
  monthIso: string,
): Record<string, AssignmentRecord[]> {
  const map: Record<string, AssignmentRecord[]> = {};
  for (const item of assignments) {
    if (!item.dueDate.startsWith(monthIso)) continue;
    const key = item.dueDate.slice(0, 10);
    if (!map[key]) map[key] = [];
    map[key].push(item);
  }
  return map;
}
