"use client";

import { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Flag,
  Pencil,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { GoalRecord } from "@/lib/database/schema";
import { cn } from "@/lib/utils";

interface GoalItemCardProps {
  goal: GoalRecord;
  femaleName: string;
  maleName: string;
  onUpdateProgress: (goal: GoalRecord) => void;
  onEdit: (goal: GoalRecord) => void;
  onDelete: (goalId: string) => void;
}

export function GoalItemCard({
  goal,
  femaleName,
  maleName,
  onUpdateProgress,
  onEdit,
  onDelete,
}: GoalItemCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const assigneeLabel =
    goal.assignedTo === "both"
      ? "Shared (Both)"
      : goal.assignedTo === "female"
        ? femaleName
        : maleName;

  return (
    <div className="rounded-3xl border border-border/70 bg-white/85 p-5 shadow-[var(--shadow-soft)] dark:bg-card/90">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="rounded-full bg-pastel-mint text-[#244A3A]">
              {goal.category}
            </Badge>
            <Badge className="rounded-full bg-pastel-blue/70 text-[#263F59]">
              {assigneeLabel}
            </Badge>
            {goal.completed ? (
              <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
                <CheckCircle2 className="mr-1 size-3" />
                Completed
              </Badge>
            ) : null}
          </div>

          <h3 className="text-lg font-semibold text-foreground">
            {goal.title}
          </h3>

          {goal.description ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {goal.description}
            </p>
          ) : null}

          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Calendar className="size-3" />
            {goal.startDate} → {goal.targetDate}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            onClick={() => onUpdateProgress(goal)}
            className="h-8 rounded-xl bg-pastel-mint px-3 text-xs font-semibold text-[#244A3A] hover:opacity-90"
          >
            <TrendingUp className="mr-1.5 size-3.5" />
            Update progress
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onEdit(goal)}
            aria-label={`Edit "${goal.title}"`}
            className="size-8 rounded-xl p-0"
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setConfirmDelete((p) => !p)}
            aria-label={`Delete "${goal.title}"`}
            className="size-8 rounded-xl p-0 text-destructive hover:bg-pastel-pink/60"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono font-semibold text-foreground">
            {goal.currentValue} / {goal.targetValue} {goal.unit}
          </span>
          <span className="font-mono font-semibold text-foreground">
            {goal.progressPercent}%
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-border/60">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              goal.completed ? "bg-[#67BA94]" : "bg-[#9EC4EC]",
            )}
            style={{ width: `${goal.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Milestones */}
      {goal.milestones && goal.milestones.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {goal.milestones.map((m) => (
            <span
              key={m.id}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px]",
                m.reached
                  ? "bg-pastel-mint/80 font-medium text-[#244A3A]"
                  : "border border-border bg-pastel-cream/70 text-muted-foreground dark:bg-muted/20",
              )}
            >
              <Flag className="size-2.5" />
              {m.title} ({m.targetValue})
            </span>
          ))}
        </div>
      ) : null}

      {confirmDelete ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-destructive/25 bg-pastel-pink/70 p-3 text-xs text-[#6B2532]">
          <span>Delete goal &ldquo;{goal.title}&rdquo; and its history?</span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => onDelete(goal.id)}
              className="h-7 rounded-xl bg-[#9B2C3E] px-3 text-xs text-white"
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
