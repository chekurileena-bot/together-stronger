"use client";

import { useState, type FormEvent } from "react";
import { CalendarPlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { tasksRepository } from "@/lib/database/repositories/tasks.repository";
import type {
  CalendarEventRecord,
  ProfileId,
  RecordVisibility,
} from "@/lib/database/schema";
import { CALENDAR_CATEGORIES, type CalendarCategory } from "../logic";

interface CalendarEventDialogProps {
  open: boolean;
  defaultDate: string;
  editingEvent: CalendarEventRecord | null;
  onClose: () => void;
}

export function CalendarEventDialog({
  open,
  defaultDate,
  editingEvent,
  onClose,
}: CalendarEventDialogProps) {
  if (!open) return null;

  return (
    <CalendarEventDialogForm
      key={`${editingEvent?.id ?? "new"}-${defaultDate}`}
      defaultDate={defaultDate}
      editingEvent={editingEvent}
      onClose={onClose}
    />
  );
}

function CalendarEventDialogForm({
  defaultDate,
  editingEvent,
  onClose,
}: {
  defaultDate: string;
  editingEvent: CalendarEventRecord | null;
  onClose: () => void;
}) {
  const settings = useLocalSettings();
  const initialCategory: CalendarCategory =
    editingEvent &&
    CALENDAR_CATEGORIES.includes(editingEvent.category as CalendarCategory)
      ? (editingEvent.category as CalendarCategory)
      : "Personal";

  const [title, setTitle] = useState(editingEvent?.title ?? "");
  const [description, setDescription] = useState(
    editingEvent?.description ?? "",
  );
  const [date, setDate] = useState(
    editingEvent ? editingEvent.date.slice(0, 10) : defaultDate,
  );
  const [startTime, setStartTime] = useState(editingEvent?.startTime ?? "");
  const [endTime, setEndTime] = useState(editingEvent?.endTime ?? "");
  const [category, setCategory] = useState<CalendarCategory>(initialCategory);
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(
    editingEvent ? (editingEvent.assignedTo ?? editingEvent.createdBy) : "both",
  );
  const [visibility, setVisibility] = useState<RecordVisibility>(
    editingEvent?.visibility ?? "shared",
  );
  const [isImportant, setIsImportant] = useState(
    Boolean(editingEvent?.isImportant),
  );
  const [notes, setNotes] = useState(editingEvent?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Please enter an event title.");
      return;
    }
    if (!date) {
      setError("Please select a date.");
      return;
    }
    if (startTime && endTime && endTime < startTime) {
      setError("End time cannot be earlier than start time.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (editingEvent) {
        await tasksRepository.calendarEvents.update(
          editingEvent.id,
          {
            title: cleanTitle,
            description: description.trim() || undefined,
            date,
            startTime: startTime.trim() || undefined,
            endTime: endTime.trim() || undefined,
            category,
            assignedTo,
            visibility,
            isImportant,
            notes: notes.trim() || undefined,
          },
          settings.activeProfileId,
        );
      } else {
        await tasksRepository.calendarEvents.create(
          {
            title: cleanTitle,
            description: description.trim() || undefined,
            date,
            startTime: startTime.trim() || undefined,
            endTime: endTime.trim() || undefined,
            category,
            assignedTo,
            isImportant,
            notes: notes.trim() || undefined,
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
        err instanceof Error ? err.message : "Could not save calendar event.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingEvent ? "Edit calendar event" : "Add calendar event"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border bg-popover p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054]">
              <CalendarPlus className="size-4" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-semibold text-foreground">
                {editingEvent ? "Edit Personal Event" : "New Personal Event"}
              </h2>
              <p className="text-xs text-muted-foreground">
                Saved directly to your local calendarEvents IndexedDB store.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X className="size-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cal-event-title">Event Title</Label>
            <Input
              id="cal-event-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Sunday Dinner Together or Exam Review"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cal-event-desc">Description</Label>
            <Input
              id="cal-event-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional short summary"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cal-event-date">Date</Label>
              <Input
                id="cal-event-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cal-event-start">Start Time</Label>
              <Input
                id="cal-event-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cal-event-end">End Time (Optional)</Label>
              <Input
                id="cal-event-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cal-event-cat">Category</Label>
              <select
                id="cal-event-cat"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as CalendarCategory)
                }
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              >
                {CALENDAR_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-event-profile">Assigned Profile</Label>
              <select
                id="cal-event-profile"
                value={assignedTo}
                onChange={(e) =>
                  setAssignedTo(e.target.value as ProfileId | "both")
                }
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              >
                <option value="both">Both Partners</option>
                <option value="female">
                  {settings.profiles.female.displayName}
                </option>
                <option value="male">
                  {settings.profiles.male.displayName}
                </option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-event-vis">Visibility</Label>
              <select
                id="cal-event-vis"
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as RecordVisibility)
                }
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
              >
                <option value="shared">Shared</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-border bg-pastel-cream/65 px-3.5 py-2.5 text-sm dark:bg-muted/40">
            <input
              type="checkbox"
              checked={isImportant}
              onChange={(e) => setIsImportant(e.target.checked)}
              className="size-4 accent-primary"
            />
            <span className="font-medium text-foreground">
              Mark as an Important Date / Highlight
            </span>
          </label>

          <div className="space-y-1.5">
            <Label htmlFor="cal-event-notes">Notes (Optional)</Label>
            <textarea
              id="cal-event-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any preparation notes, location, or details..."
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>

          {error ? (
            <p className="rounded-xl bg-pastel-pink/70 px-3 py-2 text-xs font-medium text-[#6B2532]">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : null}
              {editingEvent ? "Save Changes" : "Add Event"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
