"use client";

import { useState } from "react";
import {
  Calendar,
  Clock,
  Download,
  Paperclip,
  Pencil,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  AssignmentRecord,
  AssignmentStatus,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import {
  getAssignmentEffectiveStatus,
  getDeadlineCountdown,
} from "../logic";

const STATUS_LABEL: Record<AssignmentStatus | "overdue", string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  completed: "Completed",
  submitted: "Submitted",
  overdue: "Overdue",
};

const STATUS_BADGE: Record<AssignmentStatus | "overdue", string> = {
  not_started: "bg-pastel-cream text-foreground border border-border",
  in_progress: "bg-pastel-blue text-[#263F59]",
  completed: "bg-pastel-lavender text-[#3B3054]",
  submitted: "bg-pastel-mint text-[#244A3A]",
  overdue: "bg-[#F4C4CF] text-[#6B1D2F]",
};

interface AssignmentItemCardProps {
  assignment: AssignmentRecord;
  todayIso: string;
  femaleName: string;
  maleName: string;
  onChangeStatus: (id: string, status: AssignmentStatus) => void;
  onEdit: (assignment: AssignmentRecord) => void;
  onDelete: (id: string) => void;
}

export function AssignmentItemCard({
  assignment,
  todayIso,
  femaleName,
  maleName,
  onChangeStatus,
  onEdit,
  onDelete,
}: AssignmentItemCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const effectiveStatus = getAssignmentEffectiveStatus(assignment, todayIso);
  const countdown = getDeadlineCountdown(
    assignment.dueDate,
    assignment.status,
    todayIso,
  );

  const assigneeLabel =
    assignment.assignedTo === "both"
      ? "Both"
      : assignment.assignedTo === "female"
        ? femaleName
        : maleName;

  return (
    <div
      className={cn(
        "rounded-3xl border bg-white/85 p-4 shadow-[var(--shadow-soft)] dark:bg-card/90",
        effectiveStatus === "overdue"
          ? "border-[#E3A0AE] bg-pastel-pink/25"
          : "border-border/70",
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="rounded-full bg-pastel-blue/80 text-[#263F59]">
              {assignment.course}
            </Badge>
            <Badge
              className={cn(
                "rounded-full text-[11px]",
                STATUS_BADGE[effectiveStatus],
              )}
            >
              {STATUS_LABEL[effectiveStatus]}
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                "rounded-full text-[11px]",
                countdown.tone === "overdue"
                  ? "border-[#E3A0AE] text-[#6B1D2F]"
                  : countdown.tone === "urgent"
                    ? "border-amber-300 bg-pastel-peach/70 text-[#543824]"
                    : "border-border text-muted-foreground",
              )}
            >
              <Clock className="mr-1 size-3" />
              {countdown.label}
            </Badge>
          </div>

          <h3 className="text-base font-semibold text-foreground">
            {assignment.title}
          </h3>

          {assignment.description ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {assignment.description}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-full bg-pastel-cream px-2.5 py-0.5 text-foreground dark:bg-muted/30">
              <Calendar className="size-3" />
              Start {assignment.startDate} → Due {assignment.dueDate}
            </span>
            <span className="rounded-full bg-pastel-lavender/60 px-2.5 py-0.5 text-[#3B3054] capitalize">
              Priority: {assignment.priority}
            </span>
            <span className="rounded-full bg-pastel-pink/55 px-2.5 py-0.5 text-[#4D2D3D]">
              {assigneeLabel}
            </span>
            {assignment.submittedAt ? (
              <span className="rounded-full bg-pastel-mint/75 px-2.5 py-0.5 text-[#244A3A]">
                Submitted on {assignment.submittedAt}
              </span>
            ) : null}
          </div>

          {assignment.notes ? (
            <p className="rounded-2xl bg-pastel-cream/70 px-3 py-2 text-xs text-muted-foreground dark:bg-muted/20">
              Note: {assignment.notes}
            </p>
          ) : null}

          {assignment.attachments && assignment.attachments.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {assignment.attachments.map((att) => (
                <a
                  key={att.id}
                  href={att.dataUrl}
                  download={att.fileName}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white/90 px-2.5 py-1 text-xs font-medium text-foreground hover:bg-pastel-cream dark:bg-card"
                >
                  <Paperclip className="size-3" />
                  <span className="max-w-36 truncate">{att.fileName}</span>
                  <Download className="size-3 text-muted-foreground" />
                </a>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <select
            aria-label={`Change status for ${assignment.title}`}
            value={assignment.status}
            onChange={(e) =>
              onChangeStatus(assignment.id, e.target.value as AssignmentStatus)
            }
            className="h-8 rounded-xl border border-input bg-white/90 px-2 text-xs font-medium dark:bg-card"
          >
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="submitted">Submitted</option>
          </select>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onEdit(assignment)}
            aria-label={`Edit "${assignment.title}"`}
            className="size-8 rounded-xl p-0"
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setConfirmDelete((p) => !p)}
            aria-label={`Delete "${assignment.title}"`}
            className="size-8 rounded-xl p-0 text-destructive hover:bg-pastel-pink/60"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      {confirmDelete ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-destructive/25 bg-pastel-pink/70 p-3 text-xs text-[#6B2532]">
          <span>Delete &ldquo;{assignment.title}&rdquo;?</span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => onDelete(assignment.id)}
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
