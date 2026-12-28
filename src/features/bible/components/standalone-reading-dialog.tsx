"use client";

import { useState, type FormEvent } from "react";
import { BookOpen, Loader2, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import type {
  BibleReadingRecord,
  ProfileId,
  RecordVisibility,
} from "@/lib/database/schema";
import { BIBLE_BOOKS, getBibleLocalDateIso } from "../bible-books";

interface StandaloneReadingDialogProps {
  open: boolean;
  defaultDate: string;
  editingReading?: BibleReadingRecord | null;
  onClose: () => void;
}

export function StandaloneReadingDialog({
  open,
  defaultDate,
  editingReading,
  onClose,
}: StandaloneReadingDialogProps) {
  const settings = useLocalSettings();
  const [book, setBook] = useState(editingReading?.book ?? "Psalms");
  const [chapters, setChapters] = useState(editingReading?.chapters ?? "23");
  const [verseRange, setVerseRange] = useState(
    editingReading?.verseRange ?? "",
  );
  const [date, setDate] = useState(
    editingReading?.date ?? (defaultDate || getBibleLocalDateIso()),
  );
  const [durationMinutes, setDurationMinutes] = useState(
    String(editingReading?.durationMinutes ?? 15),
  );
  const [reflection, setReflection] = useState(
    editingReading?.reflection ?? "",
  );
  const [completed, setCompleted] = useState(
    editingReading ? editingReading.completed !== false : true,
  );
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(
    editingReading?.assignedTo ?? "both",
  );
  const [visibility, setVisibility] = useState<RecordVisibility>(
    editingReading?.visibility ?? "shared",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!book.trim() || !chapters.trim()) {
      setError("Please choose a Bible book and chapter(s).");
      return;
    }

    const mins = Math.max(0, Number(durationMinutes) || 0);
    setSaving(true);
    try {
      if (editingReading) {
        await bibleRepository.bibleReadings.update(
          editingReading.id,
          {
            book: book.trim(),
            chapters: chapters.trim(),
            verseRange: verseRange.trim(),
            date,
            durationMinutes: mins,
            reflection: reflection.trim(),
            completed,
            completedAt: completed
              ? editingReading.completedAt ?? new Date().toISOString()
              : null,
            assignedTo,
            visibility,
          },
          settings.activeProfileId,
        );
      } else {
        await bibleRepository.bibleReadings.create(
          {
            book: book.trim(),
            chapters: chapters.trim(),
            verseRange: verseRange.trim(),
            date,
            durationMinutes: mins,
            reflection: reflection.trim(),
            planId: null,
            dayNumber: null,
            completed,
            completedAt: completed ? new Date().toISOString() : null,
            assignedTo,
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
        err instanceof Error ? err.message : "Could not save Bible reading.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingReading ? "Edit Bible reading" : "Log Bible reading"}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-lg rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-mint text-[#1D4E3B]">
              <BookOpen className="size-4" />
            </span>
            <h2 className="font-heading text-xl font-semibold text-foreground">
              {editingReading ? "Edit Bible Reading" : "Log Bible Reading"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex size-8 items-center justify-center rounded-xl border border-border bg-white/80 dark:bg-card"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error ? (
            <p className="rounded-2xl bg-pastel-pink/80 p-3 text-xs text-[#6B2532]">
              {error}
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="reading-book">Bible book</Label>
              <select
                id="reading-book"
                value={book}
                onChange={(e) => setBook(e.target.value)}
                className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
              >
                {BIBLE_BOOKS.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reading-chapters">Chapter(s)</Label>
              <Input
                id="reading-chapters"
                value={chapters}
                onChange={(e) => setChapters(e.target.value)}
                placeholder="e.g., 1-3"
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reading-verses">Verse range (optional)</Label>
              <Input
                id="reading-verses"
                value={verseRange}
                onChange={(e) => setVerseRange(e.target.value)}
                placeholder="e.g., 1-14"
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reading-date">Reading date</Label>
              <Input
                id="reading-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reading-duration">Duration (minutes)</Label>
              <Input
                id="reading-duration"
                type="number"
                min={0}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reading-assigned">Assigned to</Label>
              <select
                id="reading-assigned"
                value={assignedTo}
                onChange={(e) =>
                  setAssignedTo(e.target.value as ProfileId | "both")
                }
                className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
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
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reading-visibility">Visibility</Label>
            <select
              id="reading-visibility"
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as RecordVisibility)
              }
              className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
            >
              <option value="shared">Shared workspace</option>
              <option value="private">Private to active profile</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reading-reflection">
              Personal reflection (optional)
            </Label>
            <textarea
              id="reading-reflection"
              rows={3}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="What stood out in today's passage?"
              className="w-full rounded-2xl border border-input bg-white/90 p-3 text-sm leading-relaxed outline-none focus-visible:border-ring dark:bg-card"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={completed}
              onChange={(e) => setCompleted(e.target.checked)}
              className="size-4 rounded border-border accent-primary"
            />
            Mark reading as completed
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-2xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="rounded-2xl bg-pastel-mint text-[#1D4E3B] hover:bg-pastel-mint/90"
            >
              {saving ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 size-4" />
              )}
              {editingReading ? "Update Reading" : "Save Reading"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
