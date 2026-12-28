"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Plus, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getLocalDateIso } from "@/features/dashboard/metrics";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { tasksRepository } from "@/lib/database/repositories/tasks.repository";
import type {
  ProfileId,
  RecordVisibility,
  TaskPriority,
  TaskRecurrence,
  TaskRecord,
} from "@/lib/database/schema";

interface TaskFormDialogProps {
  open: boolean;
  editingTask?: TaskRecord | null;
  defaultDate?: string;
  onClose: () => void;
}

export function TaskFormDialog({
  open,
  editingTask,
  defaultDate,
  onClose,
}: TaskFormDialogProps) {
  const settings = useLocalSettings();
  const fallbackDate = defaultDate || getLocalDateIso();

  const [title, setTitle] = useState(editingTask?.title ?? "");
  const [description, setDescription] = useState(
    editingTask?.description ?? "",
  );
  const [category, setCategory] = useState(editingTask?.category ?? "Daily");
  const [tagsInput, setTagsInput] = useState(
    (editingTask?.tags ?? []).join(", "),
  );
  const [dueDate, setDueDate] = useState(
    editingTask?.dueDate ?? fallbackDate,
  );
  const [dueTime, setDueTime] = useState(editingTask?.dueTime ?? "");
  const [priority, setPriority] = useState<TaskPriority>(
    editingTask?.priority ?? "medium",
  );
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(
    editingTask?.assignedTo ?? "both",
  );
  const [visibility, setVisibility] = useState<RecordVisibility>(
    editingTask?.visibility ?? "shared",
  );
  const [recurrence, setRecurrence] = useState<TaskRecurrence>(
    editingTask?.recurrence ?? "none",
  );
  const [intervalDays, setIntervalDays] = useState(
    String(editingTask?.recurrenceIntervalDays ?? 2),
  );
  const [reminderAt, setReminderAt] = useState(editingTask?.reminderAt ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Please enter a task title.");
      return;
    }

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const parsedInterval =
      recurrence === "custom"
        ? Math.max(1, Number.parseInt(intervalDays, 10) || 2)
        : undefined;

    setSaving(true);
    setError(null);
    try {
      if (editingTask) {
        await tasksRepository.tasks.update(
          editingTask.id,
          {
            title: cleanTitle,
            description: description.trim() || undefined,
            category: category.trim() || "Daily",
            tags,
            date: dueDate || fallbackDate,
            dueDate: dueDate || fallbackDate,
            dueTime: dueTime.trim() || null,
            priority,
            assignedTo,
            visibility,
            recurrence,
            recurrenceIntervalDays: parsedInterval,
            reminderAt: reminderAt.trim() || null,
          },
          settings.activeProfileId,
        );
      } else {
        await tasksRepository.createTaskWithReminder(
          {
            title: cleanTitle,
            description: description.trim() || undefined,
            category: category.trim() || "Daily",
            tags,
            date: dueDate || fallbackDate,
            dueDate: dueDate || fallbackDate,
            dueTime: dueTime.trim() || null,
            priority,
            completed: false,
            completedAt: null,
            assignedTo,
            recurrence,
            recurrenceIntervalDays: parsedInterval,
            reminderAt: reminderAt.trim() || null,
            parentRecurringTaskId: null,
          },
          {
            profileId: settings.activeProfileId,
            visibility,
          },
        );
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save task.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingTask ? "Edit task" : "Add task"}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-lg rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground">
              {editingTask ? "Edit Task" : "New Task"}
            </h2>
            <p className="text-xs text-muted-foreground">
              Active profile: {settings.profiles[settings.activeProfileId].displayName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex size-8 items-center justify-center rounded-xl border border-border bg-white/80 text-foreground dark:bg-card"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {error ? (
            <p className="rounded-2xl bg-pastel-pink/80 p-3 text-xs text-[#6B2532]">
              {error}
            </p>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Prepare groceries list"
              required
              autoFocus
              className="h-10 rounded-2xl bg-white/90 dark:bg-card"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Description</Label>
            <textarea
              id="task-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Optional notes or checklist details"
              className="w-full rounded-2xl border border-input bg-white/90 px-3 py-2 text-sm outline-none focus:border-ring dark:bg-card"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-due-date">Due date</Label>
              <Input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-due-time">Due time</Label>
              <Input
                id="task-due-time"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-category">Category</Label>
              <Input
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Daily, Home, Study, Faith..."
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-tags">Tags (comma-separated)</Label>
              <Input
                id="task-tags"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="morning, errands"
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="task-priority" className="text-xs">
                Priority
              </Label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="task-assigned" className="text-xs">
                Assign to
              </Label>
              <select
                id="task-assigned"
                value={assignedTo}
                onChange={(e) =>
                  setAssignedTo(e.target.value as ProfileId | "both")
                }
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                <option value="both">Both</option>
                <option value="female">
                  {settings.profiles.female.displayName}
                </option>
                <option value="male">
                  {settings.profiles.male.displayName}
                </option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="task-visibility" className="text-xs">
                Visibility
              </Label>
              <select
                id="task-visibility"
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as RecordVisibility)
                }
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                <option value="shared">Shared</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-recurrence">Recurrence</Label>
              <select
                id="task-recurrence"
                value={recurrence}
                onChange={(e) =>
                  setRecurrence(e.target.value as TaskRecurrence)
                }
                className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
              >
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="custom">Custom (every N days)</option>
              </select>
            </div>

            {recurrence === "custom" ? (
              <div className="space-y-1.5">
                <Label htmlFor="task-interval">Repeat every (days)</Label>
                <Input
                  id="task-interval"
                  type="number"
                  min={1}
                  max={365}
                  value={intervalDays}
                  onChange={(e) => setIntervalDays(e.target.value)}
                  className="h-10 rounded-2xl bg-white/90 dark:bg-card"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="task-reminder">Reminder (optional)</Label>
                <Input
                  id="task-reminder"
                  type="datetime-local"
                  value={reminderAt}
                  onChange={(e) => setReminderAt(e.target.value)}
                  className="h-10 rounded-2xl bg-white/90 text-xs dark:bg-card"
                />
              </div>
            )}
          </div>

          {recurrence === "custom" ? (
            <div className="space-y-1.5">
              <Label htmlFor="task-reminder-custom">Reminder (optional)</Label>
              <Input
                id="task-reminder-custom"
                type="datetime-local"
                value={reminderAt}
                onChange={(e) => setReminderAt(e.target.value)}
                className="h-10 rounded-2xl bg-white/90 text-xs dark:bg-card"
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              className="rounded-2xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="rounded-2xl bg-primary px-5 text-primary-foreground hover:bg-primary/90"
            >
              {saving ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : editingTask ? (
                <Save className="mr-2 size-4" />
              ) : (
                <Plus className="mr-2 size-4" />
              )}
              {editingTask ? "Save changes" : "Create task"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
