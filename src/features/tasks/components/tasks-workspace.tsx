"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Bell,
  CheckSquare,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getLocalDateIso } from "@/features/dashboard/metrics";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { tasksRepository } from "@/lib/database/repositories/tasks.repository";
import type {
  ProfileId,
  TaskPriority,
  TaskRecord,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import {
  computeTasksSummary,
  filterAndSortTasks,
  type TaskSortOption,
  type TaskViewTab,
} from "../logic";
import { TaskFormDialog } from "./task-form-dialog";
import { TaskItemCard } from "./task-item-card";

const emptySubscribe = () => () => {};

const VIEW_TABS: { key: TaskViewTab; label: string }[] = [
  { key: "today", label: "Today's Tasks" },
  { key: "upcoming", label: "Upcoming" },
  { key: "overdue", label: "Overdue" },
  { key: "completed", label: "Completed" },
  { key: "all", label: "All Tasks" },
];

export function TasksWorkspace() {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;

  const todayIso = useSyncExternalStore(
    emptySubscribe,
    () => getLocalDateIso(),
    () => "",
  );

  const [view, setView] = useState<TaskViewTab>("today");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "completed"
  >("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>(
    "all",
  );
  const [profileFilter, setProfileFilter] = useState<"all" | ProfileId | "both">(
    "all",
  );
  const [dateFilter, setDateFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<TaskSortOption>("due_asc");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: tasks, isLoading } = useLiveQuery<TaskRecord[]>(
    () => tasksRepository.tasks.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const effectiveToday = todayIso || "2026-01-01";
  const summary = computeTasksSummary(tasks, effectiveToday);
  const visibleTasks = filterAndSortTasks(tasks, {
    view,
    statusFilter,
    priorityFilter,
    profileFilter,
    dateFilter,
    searchQuery,
    sortBy,
    todayIso: effectiveToday,
  });

  async function handleToggleComplete(taskId: string) {
    const res = await tasksRepository.toggleTaskComplete(
      taskId,
      activeProfileId,
    );
    if (res.nextOccurrence) {
      setFeedback(
        `Completed! Next recurring task scheduled for ${res.nextOccurrence.dueDate}.`,
      );
    } else {
      setFeedback(null);
    }
  }

  async function handleDelete(taskId: string) {
    await tasksRepository.tasks.delete(taskId);
    setFeedback("Task deleted from IndexedDB.");
  }

  async function handleRequestNotifications() {
    if (typeof Notification === "undefined") {
      setFeedback(
        "Browser Web Notifications are unsupported here; reminders still appear in the top-bar Notification bell.",
      );
      return;
    }
    const perm = await Notification.requestPermission();
    setFeedback(
      perm === "granted"
        ? "Browser reminders enabled! Tasks with reminder times also log to the in-app bell."
        : "Browser notification permission was not granted; reminders remain visible in the in-app Notification bell.",
    );
  }

  return (
    <PlannerShell
      selectedDate={todayIso || undefined}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      className="gap-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-pastel-pink text-[#4D2D3D] shadow-[var(--shadow-soft)]">
            <CheckSquare className="size-5" />
          </span>
          <div>
            <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
              To-Do List
            </h1>
            <p className="text-sm text-muted-foreground">
              Shared &amp; personal tasks, priorities, recurring schedules, and
              reminders.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleRequestNotifications()}
            className="h-10 rounded-2xl bg-white/85 text-xs dark:bg-card"
          >
            <Bell className="mr-1.5 size-3.5" />
            Reminders
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setDialogOpen(true);
            }}
            className="h-10 rounded-2xl bg-primary px-4 text-primary-foreground shadow-[var(--shadow-soft)] hover:bg-primary/90"
          >
            <Plus className="mr-1.5 size-4" />
            Add Task
          </Button>
        </div>
      </header>

      {feedback ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-pastel-mint/75 px-4 py-3 text-sm text-[#244A3A]"
        >
          <span className="flex items-center gap-2">
            <Sparkles className="size-4 shrink-0" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Daily Summary & Completion Percentages */}
      <section className="grid gap-3 sm:grid-cols-4">
        <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/90">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Today&apos;s progress</p>
            <p className="mt-1 font-mono text-xl font-semibold text-foreground">
              {summary.todayCompleted}/{summary.todayTotal} ({summary.todayPercent}
              %)
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border/60">
              <div
                className="h-full rounded-full bg-[#E9A8C2] transition-all duration-500"
                style={{ width: `${summary.todayPercent}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/90">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Overall completion</p>
            <p className="mt-1 font-mono text-xl font-semibold text-foreground">
              {summary.completed}/{summary.total} ({summary.completionPercent}%)
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border/60">
              <div
                className="h-full rounded-full bg-[#9AD4BA] transition-all duration-500"
                style={{ width: `${summary.completionPercent}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/90">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Overdue tasks</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#6B2532]">
              {summary.overdueCount}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Prioritize past-due items
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/90">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Active profile</p>
            <p className="mt-1 text-base font-semibold text-foreground">
              {settings.profiles[activeProfileId].displayName}
            </p>
            <Badge className="mt-1 rounded-full bg-pastel-lavender text-[11px] text-[#3B3054]">
              Shared + Private visible
            </Badge>
          </CardContent>
        </Card>
      </section>

      {/* View Tabs & Filters */}
      <section className="space-y-3 rounded-3xl border border-border/70 bg-white/80 p-4 shadow-[var(--shadow-soft)] dark:bg-card/90">
        <div className="flex flex-wrap gap-1.5">
          {VIEW_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setView(tab.key)}
              className={cn(
                "rounded-2xl px-3.5 py-2 text-xs font-semibold transition-all",
                view === tab.key
                  ? "bg-pastel-pink text-[#4D2D3D] shadow-xs"
                  : "bg-pastel-cream/70 text-muted-foreground hover:text-foreground dark:bg-muted/25",
              )}
            >
              {tab.label}
              {tab.key === "overdue" && summary.overdueCount > 0
                ? ` (${summary.overdueCount})`
                : ""}
            </button>
          ))}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, tag..."
              className="h-9 rounded-xl bg-white/90 pl-8 text-xs dark:bg-card"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "pending" | "completed")
            }
            className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
          >
            <option value="all">Status: All</option>
            <option value="pending">Status: Pending</option>
            <option value="completed">Status: Completed</option>
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as "all" | TaskPriority)
            }
            className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
          >
            <option value="all">Priority: All</option>
            <option value="urgent">Priority: Urgent</option>
            <option value="high">Priority: High</option>
            <option value="medium">Priority: Medium</option>
            <option value="low">Priority: Low</option>
          </select>

          <select
            aria-label="Filter by profile"
            value={profileFilter}
            onChange={(e) =>
              setProfileFilter(e.target.value as "all" | ProfileId | "both")
            }
            className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
          >
            <option value="all">Assigned: Everyone</option>
            <option value="both">Assigned: Both</option>
            <option value="female">
              Assigned: {settings.profiles.female.displayName}
            </option>
            <option value="male">
              Assigned: {settings.profiles.male.displayName}
            </option>
          </select>

          <div className="flex gap-1.5">
            <Input
              type="date"
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-9 flex-1 rounded-xl bg-white/90 text-xs dark:bg-card"
            />
            <select
              aria-label="Sort tasks"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as TaskSortOption)}
              className="h-9 rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
            >
              <option value="due_asc">Due ↑</option>
              <option value="due_desc">Due ↓</option>
              <option value="priority_desc">Priority ↑</option>
              <option value="priority_asc">Priority ↓</option>
            </select>
          </div>
        </div>
      </section>

      {/* Task List */}
      {isLoading ? (
        <LoadingState variant="list" />
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="size-5" />}
          accentClassName="bg-pastel-pink text-[#4D2D3D]"
          title="No tasks match this view"
          description="Create a new shared or private task, or clear your current filters."
          action={
            <Button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setDialogOpen(true);
              }}
              className="rounded-2xl bg-primary text-primary-foreground"
            >
              <Plus className="mr-1.5 size-4" />
              Add Task
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {visibleTasks.map((task) => (
            <TaskItemCard
              key={task.id}
              task={task}
              todayIso={effectiveToday}
              femaleName={settings.profiles.female.displayName}
              maleName={settings.profiles.male.displayName}
              onToggleComplete={(id) => void handleToggleComplete(id)}
              onEdit={(item) => {
                setEditingTask(item);
                setDialogOpen(true);
              }}
              onDelete={(id) => void handleDelete(id)}
            />
          ))}
        </div>
      )}

      {dialogOpen ? (
        <TaskFormDialog
          key={editingTask?.id ?? "new"}
          open={dialogOpen}
          editingTask={editingTask}
          defaultDate={effectiveToday}
          onClose={() => {
            setDialogOpen(false);
            setEditingTask(null);
          }}
        />
      ) : null}
    </PlannerShell>
  );
}
