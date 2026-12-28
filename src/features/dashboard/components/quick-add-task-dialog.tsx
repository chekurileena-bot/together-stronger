"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { tasksRepository } from "@/lib/database/repositories/tasks.repository";
import type {
  ProfileId,
  RecordVisibility,
  TaskPriority,
  TaskRecurrence,
} from "@/lib/database/schema";

interface QuickAddTaskDialogProps {
  open: boolean;
  defaultDate: string;
  onClose: () => void;
}

export function QuickAddTaskDialog({
  open,
  defaultDate,
  onClose,
}: QuickAddTaskDialogProps) {
  const settings = useLocalSettings();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Daily");
  const [tagsInput, setTagsInput] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">("both");
  const [visibility, setVisibility] = useState<RecordVisibility>("shared");
  const [dueDate, setDueDate] = useState(defaultDate);
  const [dueTime, setDueTime] = useState("");
  const [recurrence, setRecurrence] = useState<TaskRecurrence>("none");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Please enter a task name.");
      return;
    }

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    setSaving(true);
    setError(null);
    try {
      await tasksRepository.createTaskWithReminder(
        {
          title: cleanTitle,
          category: category.trim() || "Daily",
          tags,
          date: defaultDate || dueDate,
          dueDate: dueDate || defaultDate,
          dueTime: dueTime.trim() || null,
          priority,
          completed: false,
          completedAt: null,
          assignedTo,
          recurrence,
          reminderAt: null,
          parentRecurringTaskId: null,
        },
        {
          profileId: settings.activeProfileId,
          visibility,
        },
      );
      setTitle("");
      setTagsInput("");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save task locally.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add a new task"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-3xl border border-border bg-popover p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-heading text-xl font-semibold text-foreground">
              Add Task
            </h3>
            <p className="text-xs text-muted-foreground">
              Saved directly to IndexedDB under{" "}
              {settings.profiles[settings.activeProfileId].displayName}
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
            <p className="rounded-xl bg-pastel-pink/80 p-2.5 text-xs text-[#6B2532]">
              {error}
            </p>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="quick-task-title">Task title</Label>
            <Input
              id="quick-task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Prepare evening devotional"
              required
              autoFocus
              className="h-10 rounded-2xl bg-white/90 dark:bg-card"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="quick-task-due">Due date</Label>
              <Input
                id="quick-task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="quick-task-time">Due time</Label>
              <Input
                id="quick-task-time"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="quick-task-category">Category</Label>
              <Input
                id="quick-task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="quick-task-tags">Tags</Label>
              <Input
                id="quick-task-tags"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="morning, errands"
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="quick-task-priority" className="text-xs">
                Priority
              </Label>
              <select
                id="quick-task-priority"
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
              <Label htmlFor="quick-task-assigned" className="text-xs">
                Assigned
              </Label>
              <select
                id="quick-task-assigned"
                value={assignedTo}
                onChange={(e) =>
                  setAssignedTo(e.target.value as ProfileId | "both")
                }
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                <option value="both">Both</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="quick-task-visibility" className="text-xs">
                Visibility
              </Label>
              <select
                id="quick-task-visibility"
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

            <div className="space-y-1">
              <Label htmlFor="quick-task-recurrence" className="text-xs">
                Repeat
              </Label>
              <select
                id="quick-task-recurrence"
                value={recurrence}
                onChange={(e) =>
                  setRecurrence(e.target.value as TaskRecurrence)
                }
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                <option value="none">None</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="custom">Custom</option>
              </select>
            </div>
          </div>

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
              className="rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {saving ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <Plus className="mr-2 size-4" />
              )}
              Save Task
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
