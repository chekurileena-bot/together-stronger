"use client";

import { useState } from "react";
import {
  Bell,
  Calendar,
  Check,
  Clock,
  Lock,
  Pencil,
  Repeat,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TaskRecord } from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import { getEffectiveTaskDate, isTaskOverdue } from "../logic";

const PRIORITY_BADGE = {
  urgent: "bg-[#F4C4CF] text-[#6B1D2F]",
  high: "bg-pastel-pink text-[#5C2436]",
  medium: "bg-pastel-peach text-[#543824]",
  low: "bg-pastel-mint text-[#244A3A]",
} as const;

interface TaskItemCardProps {
  task: TaskRecord;
  todayIso: string;
  femaleName: string;
  maleName: string;
  onToggleComplete: (taskId: string) => void;
  onEdit: (task: TaskRecord) => void;
  onDelete: (taskId: string) => void;
}

export function TaskItemCard({
  task,
  todayIso,
  femaleName,
  maleName,
  onToggleComplete,
  onEdit,
  onDelete,
}: TaskItemCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const overdue = isTaskOverdue(task, todayIso);
  const due = getEffectiveTaskDate(task);

  const assigneeLabel =
    task.assignedTo === "both"
      ? "Both partners"
      : task.assignedTo === "female"
        ? femaleName
        : maleName;

  return (
    <div
      className={cn(
        "rounded-3xl border bg-white/85 p-4 shadow-[var(--shadow-soft)] transition-all dark:bg-card/90",
        overdue
          ? "border-[#E3A0AE] bg-pastel-pink/25"
          : "border-border/70 hover:bg-white",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <button
            type="button"
            onClick={() => onToggleComplete(task.id)}
            aria-label={
              task.completed
                ? `Reopen task "${task.title}"`
                : `Complete task "${task.title}"`
            }
            className={cn(
              "mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-lg border transition-colors",
              task.completed
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-white hover:border-primary dark:bg-card",
            )}
          >
            {task.completed ? <Check className="size-3.5" /> : null}
          </button>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={cn(
                  "text-base font-semibold",
                  task.completed
                    ? "text-muted-foreground line-through"
                    : "text-foreground",
                )}
              >
                {task.title}
              </h3>

              <Badge
                className={cn(
                  "rounded-full text-[11px] capitalize",
                  PRIORITY_BADGE[task.priority],
                )}
              >
                {task.priority}
              </Badge>

              {overdue ? (
                <Badge className="rounded-full bg-[#F4C4CF] text-[#6B1D2F] text-[11px]">
                  Overdue
                </Badge>
              ) : null}

              {task.visibility === "private" ? (
                <Badge
                  variant="outline"
                  className="rounded-full border-border bg-pastel-lavender/40 text-[11px]"
                >
                  <Lock className="mr-1 size-3" />
                  Private
                </Badge>
              ) : null}
            </div>

            {task.description ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {task.description}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1 rounded-full bg-pastel-cream px-2.5 py-0.5 text-foreground dark:bg-muted/30">
                <Calendar className="size-3" />
                {due}
                {task.dueTime ? ` · ${task.dueTime}` : ""}
              </span>

              <span className="rounded-full bg-pastel-blue/65 px-2.5 py-0.5 text-[#263F59]">
                {assigneeLabel}
              </span>

              <span className="rounded-full bg-pastel-lavender/65 px-2.5 py-0.5 text-[#3B3054]">
                {task.category}
              </span>

              {task.recurrence !== "none" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-pastel-mint/75 px-2.5 py-0.5 text-[#244A3A] capitalize">
                  <Repeat className="size-3" />
                  {task.recurrence === "custom"
                    ? `Every ${task.recurrenceIntervalDays ?? 2}d`
                    : task.recurrence}
                </span>
              ) : null}

              {task.reminderAt ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-pastel-peach/75 px-2.5 py-0.5 text-[#543824]">
                  <Bell className="size-3" />
                  <Clock className="size-3" />
                  {task.reminderAt.replace("T", " ")}
                </span>
              ) : null}

              {(task.tags ?? []).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-border/70 bg-white/80 px-2 py-0.5 dark:bg-card"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {task.completed ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onToggleComplete(task.id)}
              title="Reopen task"
              className="h-8 rounded-xl px-2 text-xs"
            >
              <RotateCcw className="mr-1 size-3.5" />
              Reopen
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onEdit(task)}
            aria-label={`Edit "${task.title}"`}
            className="size-8 rounded-xl p-0"
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setConfirmDelete((prev) => !prev)}
            aria-label={`Delete "${task.title}"`}
            className="size-8 rounded-xl p-0 text-destructive hover:bg-pastel-pink/60"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      {confirmDelete ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-destructive/25 bg-pastel-pink/70 p-3 text-xs text-[#6B2532]">
          <span>Permanently delete &ldquo;{task.title}&rdquo;?</span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => onDelete(task.id)}
              className="h-7 rounded-xl bg-[#9B2C3E] px-3 text-xs text-white hover:bg-[#822232]"
            >
              Confirm delete
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setConfirmDelete(false)}
              className="h-7 rounded-xl text-xs"
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
