"use client";

import { useState, type FormEvent } from "react";
import { Heart, Loader2, Save, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import type {
  ProfileId,
  RecordVisibility,
  SavedVerseRecord,
} from "@/lib/database/schema";
import {
  BIBLE_BOOKS,
  getBibleLocalDateIso,
  parseBibleReference,
  VERSE_CATEGORIES,
} from "../bible-books";
import { isAutomaticPromiseRecord } from "../promise-logic";

interface VerseFormDialogProps {
  open: boolean;
  defaultDate: string;
  defaultIsPromise?: boolean;
  editingVerse?: SavedVerseRecord | null;
  onClose: () => void;
}

export function VerseFormDialog({
  open,
  defaultDate,
  defaultIsPromise = true,
  editingVerse,
  onClose,
}: VerseFormDialogProps) {
  const settings = useLocalSettings();
  const [reference, setReference] = useState(editingVerse?.reference ?? "");
  const [book, setBook] = useState(
    editingVerse?.book ??
      (editingVerse?.reference
        ? parseBibleReference(editingVerse.reference).book
        : "Psalms"),
  );
  const [text, setText] = useState(editingVerse?.text ?? "");
  const [translation, setTranslation] = useState(
    editingVerse?.translation ?? "",
  );
  const [category, setCategory] = useState(
    editingVerse?.category ?? "Promise",
  );
  const [date, setDate] = useState(
    editingVerse?.date ?? (defaultDate || getBibleLocalDateIso()),
  );
  const [notes, setNotes] = useState(editingVerse?.notes ?? "");
  const [isPromise, setIsPromise] = useState(
    editingVerse ? Boolean(editingVerse.isPromise) : defaultIsPromise,
  );
  const [isFavorite, setIsFavorite] = useState(
    editingVerse ? editingVerse.isFavorite !== false : true,
  );
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(
    editingVerse?.assignedTo ?? "both",
  );
  const [visibility, setVisibility] = useState<RecordVisibility>(
    editingVerse?.visibility ?? "shared",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleReferenceChange(val: string) {
    setReference(val);
    const parsed = parseBibleReference(val);
    if (parsed.book) {
      const exactBook = BIBLE_BOOKS.find(
        (b) => b.name.toLowerCase() === parsed.book.toLowerCase(),
      );
      if (exactBook) {
        setBook(exactBook.name);
      }
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!reference.trim() || !text.trim()) {
      setError("Please enter both a Bible reference and the verse text.");
      return;
    }

    setSaving(true);
    try {
      const resolvedBook =
        book.trim() || parseBibleReference(reference).book || "Scripture";
      const payload = {
        reference: reference.trim(),
        text: text.trim(),
        translation: translation.trim() || "Personal entry",
        category: category.trim() || "Promise",
        book: resolvedBook,
        date,
        notes: notes.trim(),
        isPromise,
        isFavorite,
        assignedTo,
      };

      const isExistingPersisted =
        Boolean(editingVerse) && !isAutomaticPromiseRecord(editingVerse);

      if (isExistingPersisted && editingVerse) {
        await bibleRepository.savedVerses.update(
          editingVerse.id,
          { ...payload, visibility },
          settings.activeProfileId,
        );
      } else {
        await bibleRepository.savedVerses.create(payload, {
          profileId: settings.activeProfileId,
          visibility,
        });
      }

      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save Bible verse.",
      );
    } finally {
      setSaving(false);
    }
  }

  const isPersistedEdit =
    Boolean(editingVerse) && !isAutomaticPromiseRecord(editingVerse);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isPersistedEdit ? "Edit Bible verse" : "Add Bible verse"}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-xl rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054]">
              <Sparkles className="size-4" />
            </span>
            <div>
              <h2 className="font-heading text-xl font-semibold text-foreground">
                {isPersistedEdit
                  ? "Edit Bible Verse"
                  : editingVerse
                    ? "Save & Reflect on Daily Promise"
                    : "Add Daily Bible Promise"}
              </h2>
              <p className="text-xs text-muted-foreground">
                Enter your chosen reference and verse text directly from your
                Bible.
              </p>
            </div>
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
              <Label htmlFor="verse-reference">Bible reference</Label>
              <Input
                id="verse-reference"
                value={reference}
                onChange={(e) => handleReferenceChange(e.target.value)}
                placeholder="e.g., Book Chapter:Verse"
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="verse-book">Bible book</Label>
              <select
                id="verse-book"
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
              <Label htmlFor="verse-translation">Translation / source</Label>
              <Input
                id="verse-translation"
                value={translation}
                onChange={(e) => setTranslation(e.target.value)}
                placeholder="e.g., KJV, WEB, ESV, NIV"
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="verse-date">Promise date</Label>
              <Input
                id="verse-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="verse-category">Category</Label>
              <select
                id="verse-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
              >
                {VERSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="verse-assigned">Assigned to</Label>
              <select
                id="verse-assigned"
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
            <Label htmlFor="verse-text">Verse text</Label>
            <textarea
              id="verse-text"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste or type the exact Bible verse text you want to save..."
              required
              className="w-full rounded-2xl border border-input bg-white/90 p-3 text-sm leading-relaxed outline-none focus-visible:border-ring dark:bg-card"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="verse-notes">Personal reflection / notes</Label>
            <textarea
              id="verse-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="How does this promise speak to your day together?"
              className="w-full rounded-2xl border border-input bg-white/90 p-3 text-sm leading-relaxed outline-none focus-visible:border-ring dark:bg-card"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="verse-visibility">Visibility</Label>
              <select
                id="verse-visibility"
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

            <div className="flex flex-col justify-center gap-2 pt-2 text-xs font-medium">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isPromise}
                  onChange={(e) => setIsPromise(e.target.checked)}
                  className="size-4 rounded border-border accent-primary"
                />
                Include in Daily Bible Promises
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isFavorite}
                  onChange={(e) => setIsFavorite(e.target.checked)}
                  className="size-4 rounded border-border accent-primary"
                />
                <Heart className="size-3.5 text-[#9A3A50]" />
                Save to Favourite Verses
              </label>
            </div>
          </div>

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
              className="rounded-2xl bg-pastel-lavender text-[#3B3054] hover:bg-pastel-lavender/90"
            >
              {saving ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 size-4" />
              )}
              {editingVerse ? "Update Verse" : "Save Verse"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
