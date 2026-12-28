"use client";

import { useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Bell,
  CalendarDays,
  Check,
  Clock,
  Flame,
  Lock,
  MessageSquarePlus,
  Pencil,
  Trash2,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  HabitLogRecord,
  HabitRecord,
  ProfileId,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import {
  calculateHabitStreaks,
  computeHabitRates,
  formatHabitFrequencyLabel,
  isHabitScheduledOnDate,
} from "../logic";
import { HabitHeatmap } from "./habit-heatmap";
import { HABIT_COLOR_STYLES, HabitIcon } from "./habit-icon";

interface HabitTrackerCardProps {
  habit: HabitRecord;
  allLogs: HabitLogRecord[];
  selectedDate: string;
  todayIso: string;
  activeProfileId: ProfileId;
  femaleName: string;
  maleName: string;
  onToggleCompletion: (habitId: string, note?: string) => void;
  onSaveCompletionNote: (habitId: string, note: string) => void;
  onEdit: (habit: HabitRecord) => void;
  onToggleArchive: (habit: HabitRecord) => void;
  onDelete: (habitId: string) => void;
}

export function HabitTrackerCard({
  habit,
  allLogs,
  selectedDate,
  todayIso,
  activeProfileId,
  femaleName,
  maleName,
  onToggleCompletion,
  onSaveCompletionNote,
  onEdit,
  onToggleArchive,
  onDelete,
}: HabitTrackerCardProps) {
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showNoteBox, setShowNoteBox] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selectedLog = allLogs.find(
    (l) =>
      l.habitId === habit.id &&
      l.completed &&
      l.date.slice(0, 10) === selectedDate &&
      l.createdBy === activeProfileId,
  );
  const isCompletedOnSelected = Boolean(selectedLog);
  const [noteInput, setNoteInput] = useState<string | null>(null);

  const scheduledOnSelected = isHabitScheduledOnDate(habit, selectedDate);
  const streaks = calculateHabitStreaks(
    habit,
    allLogs,
    todayIso,
    activeProfileId,
  );
  const rates = computeHabitRates(habit, allLogs, selectedDate, activeProfileId);
  const style = HABIT_COLOR_STYLES[habit.color ?? "peach"];

  const assigneeLabel =
    habit.assignedTo === "both"
      ? "Both partners"
      : habit.assignedTo === "female"
        ? femaleName
        : maleName;

  return (
    <div className="space-y-3 rounded-3xl border border-border/70 bg-white/85 p-4 shadow-[var(--shadow-soft)] dark:bg-card/90 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          {/* Completion Checkbox */}
          <button
            type="button"
            disabled={habit.archived}
            onClick={() =>
              onToggleCompletion(habit.id, noteInput ?? selectedLog?.notes)
            }
            aria-label={
              isCompletedOnSelected
                ? `Mark "${habit.title}" incomplete for ${selectedDate}`
                : `Mark "${habit.title}" complete for ${selectedDate}`
            }
            className={cn(
              "mt-1 inline-flex size-7 shrink-0 items-center justify-center rounded-xl border transition-all disabled:opacity-40",
              isCompletedOnSelected
                ? "border-primary bg-primary text-primary-foreground shadow-xs"
                : "border-border bg-white hover:border-primary dark:bg-card",
            )}
          >
            {isCompletedOnSelected ? <Check className="size-4" /> : null}
          </button>

          <span
            className={cn(
              "mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-2xl shadow-xs",
              style.bg,
            )}
          >
            <HabitIcon name={habit.icon ?? "flame"} className="size-5" />
          </span>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-foreground">
                {habit.title}
              </h3>
              <Badge className={cn("rounded-full text-[11px]", style.bg)}>
                {habit.category}
              </Badge>
              {!scheduledOnSelected && !habit.archived ? (
                <Badge
                  variant="outline"
                  className="rounded-full text-[11px] text-muted-foreground"
                >
                  Not scheduled on {selectedDate}
                </Badge>
              ) : null}
              {habit.visibility === "private" ? (
                <Badge
                  variant="outline"
                  className="rounded-full border-border bg-pastel-lavender/40 text-[11px]"
                >
                  <Lock className="mr-1 size-3" />
                  Private
                </Badge>
              ) : null}
            </div>

            {habit.description ? (
              <p className="text-xs text-muted-foreground">
                {habit.description}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <span className="rounded-full bg-pastel-cream px-2.5 py-0.5 text-foreground dark:bg-muted/30">
                {formatHabitFrequencyLabel(habit)}
              </span>
              <span className="rounded-full bg-pastel-blue/65 px-2.5 py-0.5 text-[#263F59]">
                {assigneeLabel}
              </span>
              {habit.preferredTime ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-pastel-lavender/60 px-2.5 py-0.5 text-[#3B3054]">
                  <Clock className="size-3" />
                  {habit.preferredTime}
                </span>
              ) : null}
              {habit.reminderTime ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-pastel-peach/70 px-2.5 py-0.5 text-[#543824]">
                  <Bell className="size-3" />
                  {habit.reminderTime}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          {!habit.archived ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setShowNoteBox((p) => !p)}
              title="Add or edit completion note"
              className="h-8 rounded-xl px-2 text-xs"
            >
              <MessageSquarePlus className="mr-1 size-3.5" />
              Note
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setShowHeatmap((p) => !p)}
            title="View calendar heatmap & history"
            className="h-8 rounded-xl px-2 text-xs"
          >
            <CalendarDays className="mr-1 size-3.5" />
            Heatmap
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onEdit(habit)}
            aria-label={`Edit "${habit.title}"`}
            className="size-8 rounded-xl p-0"
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onToggleArchive(habit)}
            title={habit.archived ? "Unarchive habit" : "Archive habit"}
            aria-label={habit.archived ? "Unarchive habit" : "Archive habit"}
            className="size-8 rounded-xl p-0"
          >
            {habit.archived ? (
              <ArchiveRestore className="size-3.5" />
            ) : (
              <Archive className="size-3.5" />
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setConfirmDelete((p) => !p)}
            aria-label={`Delete "${habit.title}"`}
            className="size-8 rounded-xl p-0 text-destructive hover:bg-pastel-pink/60"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Streaks & Progress Stats */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl bg-pastel-cream/80 p-2.5 text-xs dark:bg-muted/20">
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Flame className="size-3 text-[#C96B4B]" />
            Current streak
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
            {streaks.currentStreak} {streaks.unitLabel}
          </p>
        </div>

        <div className="rounded-2xl bg-pastel-cream/80 p-2.5 text-xs dark:bg-muted/20">
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Trophy className="size-3 text-primary" />
            Longest streak
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
            {streaks.longestStreak} {streaks.unitLabel}
          </p>
        </div>

        <div className="rounded-2xl bg-pastel-cream/80 p-2.5 text-xs dark:bg-muted/20">
          <p className="text-[11px] text-muted-foreground">Weekly rate</p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
            {rates.weeklyPercent}% ({rates.weeklyCompleted}/{rates.weeklyTarget})
          </p>
        </div>

        <div className="rounded-2xl bg-pastel-cream/80 p-2.5 text-xs dark:bg-muted/20">
          <p className="text-[11px] text-muted-foreground">
            Monthly · Total days
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
            {rates.monthlyPercent}% · {streaks.totalCompletedDays}d
          </p>
        </div>
      </div>

      {/* Weekly Progress Bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/60">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            style.bar,
          )}
          style={{ width: `${rates.weeklyPercent}%` }}
        />
      </div>

      {/* Optional Completion Note Box */}
      {showNoteBox ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 bg-pastel-cream/70 p-2.5 dark:bg-muted/20">
          <Input
            value={noteInput ?? selectedLog?.notes ?? ""}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder={`Optional note for ${selectedDate}...`}
            className="h-8 flex-1 rounded-xl bg-white/90 text-xs dark:bg-card"
          />
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onSaveCompletionNote(
                habit.id,
                noteInput ?? selectedLog?.notes ?? "",
              );
              setShowNoteBox(false);
            }}
            className="h-8 rounded-xl bg-primary px-3 text-xs text-primary-foreground"
          >
            {isCompletedOnSelected ? "Update note" : "Complete & save note"}
          </Button>
        </div>
      ) : selectedLog?.notes ? (
        <p className="rounded-xl bg-pastel-mint/45 px-3 py-1.5 text-xs text-[#244A3A]">
          Note ({selectedDate}): {selectedLog.notes}
        </p>
      ) : null}

      {/* Expandable Calendar Heatmap & Consistency History */}
      {showHeatmap ? (
        <HabitHeatmap
          habit={habit}
          logs={allLogs}
          todayIso={todayIso}
          profileId={activeProfileId}
        />
      ) : null}

      {confirmDelete ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-destructive/25 bg-pastel-pink/70 p-3 text-xs text-[#6B2532]">
          <span>
            Delete &ldquo;{habit.title}&rdquo; and all of its completion logs?
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => onDelete(habit.id)}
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
