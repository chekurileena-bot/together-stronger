"use client";

import { useState, type FormEvent } from "react";
import { BookMarked, Loader2, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import type {
  BibleNoteRecord,
  ProfileId,
  RecordVisibility,
  SavedVerseRecord,
} from "@/lib/database/schema";
import {
  BIBLE_BOOKS,
  BIBLE_NOTE_CATEGORIES,
  formatBibleReference,
  getBibleLocalDateIso,
  parseBibleReference,
} from "../bible-books";
import { parseNoteTags } from "../notes-logic";

interface BibleNoteDialogProps {
  open: boolean;
  defaultDate: string;
  savedVerses: SavedVerseRecord[];
  editingNote?: BibleNoteRecord | null;
  defaultBook?: string;
  defaultChapter?: number | null;
  defaultStartVerse?: number | null;
  defaultEndVerse?: number | null;
  onClose: () => void;
}

export function BibleNoteDialog({
  open,
  defaultDate,
  savedVerses,
  editingNote,
  defaultBook,
  defaultChapter,
  defaultStartVerse,
  defaultEndVerse,
  onClose,
}: BibleNoteDialogProps) {
  const settings = useLocalSettings();
  const parsedInitial = editingNote?.passage
    ? parseBibleReference(editingNote.passage)
    : { book: "Psalms", chapter: null, startVerse: null, endVerse: null };

  const [title, setTitle] = useState(editingNote?.title ?? "");
  const [category, setCategory] = useState(
    editingNote?.category ?? "Bible Study",
  );
  const [date, setDate] = useState(
    editingNote?.date ?? (defaultDate || getBibleLocalDateIso()),
  );
  const [book, setBook] = useState(
    editingNote?.book || defaultBook || parsedInitial.book || "Psalms",
  );
  const [chapter, setChapter] = useState(
    editingNote?.chapter != null
      ? String(editingNote.chapter)
      : defaultChapter != null
        ? String(defaultChapter)
        : parsedInitial.chapter != null
          ? String(parsedInitial.chapter)
          : "",
  );
  const [startVerse, setStartVerse] = useState(
    editingNote?.startVerse != null
      ? String(editingNote.startVerse)
      : defaultStartVerse != null
        ? String(defaultStartVerse)
        : parsedInitial.startVerse != null
          ? String(parsedInitial.startVerse)
          : "",
  );
  const [endVerse, setEndVerse] = useState(
    editingNote?.endVerse != null
      ? String(editingNote.endVerse)
      : defaultEndVerse != null
        ? String(defaultEndVerse)
        : parsedInitial.endVerse != null
          ? String(parsedInitial.endVerse)
          : "",
  );
  const [linkedVerseId, setLinkedVerseId] = useState(
    editingNote?.linkedVerseId ?? "",
  );
  const [tagsText, setTagsText] = useState(
    editingNote?.tags ? editingNote.tags.join(", ") : "",
  );
  const [content, setContent] = useState(editingNote?.content ?? "");
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(
    editingNote?.assignedTo ?? "both",
  );
  const [visibility, setVisibility] = useState<RecordVisibility>(
    editingNote?.visibility ?? "shared",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleLinkedVerseChange(nextId: string) {
    setLinkedVerseId(nextId);
    if (!nextId) return;
    const verse = savedVerses.find((v) => v.id === nextId);
    if (!verse) return;
    const parsed = parseBibleReference(verse.reference);
    if (parsed.book) setBook(parsed.book);
    if (parsed.chapter != null) setChapter(String(parsed.chapter));
    if (parsed.startVerse != null) setStartVerse(String(parsed.startVerse));
    if (parsed.endVerse != null) setEndVerse(String(parsed.endVerse));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!title.trim() || !content.trim()) {
      setError("Please provide both a note title and your study notes.");
      return;
    }

    const chNum = chapter.trim() ? Number(chapter) : null;
    const startNum = startVerse.trim() ? Number(startVerse) : null;
    const endNum = endVerse.trim() ? Number(endVerse) : null;

    if (
      startNum != null &&
      endNum != null &&
      !Number.isNaN(startNum) &&
      !Number.isNaN(endNum) &&
      endNum < startNum
    ) {
      setError("Ending verse cannot be smaller than starting verse.");
      return;
    }

    const formattedPassage = formatBibleReference(
      book,
      chNum,
      startNum,
      endNum,
    );

    setSaving(true);
    try {
      const payload = {
        date,
        passage: formattedPassage || book,
        title: title.trim(),
        category,
        content: content.trim(),
        tags: parseNoteTags(tagsText),
        book,
        chapter: chNum,
        startVerse: startNum,
        endVerse: endNum,
        linkedVerseId: linkedVerseId || null,
        assignedTo,
      };

      if (editingNote) {
        await bibleRepository.bibleNotes.update(
          editingNote.id,
          { ...payload, visibility },
          settings.activeProfileId,
        );
      } else {
        await bibleRepository.bibleNotes.create(payload, {
          profileId: settings.activeProfileId,
          visibility,
        });
      }

      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save Bible note.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingNote ? "Edit Bible note" : "New Bible note"}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-2xl rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-blue text-[#1F3A5F]">
              <BookMarked className="size-4" />
            </span>
            <h2 className="font-heading text-xl font-semibold text-foreground">
              {editingNote ? "Edit Bible Note" : "New Bible Note"}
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
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="note-title">Note title</Label>
              <Input
                id="note-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Sermon insight on walking in peace"
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note-category">Category</Label>
              <select
                id="note-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
              >
                {BIBLE_NOTE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note-date">Study date</Label>
              <Input
                id="note-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>
          </div>

          {/* Bible reference */}
          <div className="space-y-2 rounded-2xl border border-border/70 bg-pastel-cream/45 p-3.5 dark:bg-card/60">
            <p className="text-xs font-semibold text-foreground">
              Bible Reference
            </p>
            <div className="grid gap-2.5 sm:grid-cols-4">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="note-book" className="text-xs">
                  Book
                </Label>
                <select
                  id="note-book"
                  value={book}
                  onChange={(e) => setBook(e.target.value)}
                  className="h-9 w-full rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
                >
                  {BIBLE_BOOKS.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="note-chapter" className="text-xs">
                  Chapter
                </Label>
                <Input
                  id="note-chapter"
                  type="number"
                  min={1}
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                  placeholder="Ch."
                  className="h-9 rounded-xl bg-white/90 text-xs dark:bg-card"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div className="space-y-1">
                  <Label htmlFor="note-start-verse" className="text-xs">
                    Start v.
                  </Label>
                  <Input
                    id="note-start-verse"
                    type="number"
                    min={1}
                    value={startVerse}
                    onChange={(e) => setStartVerse(e.target.value)}
                    placeholder="1"
                    className="h-9 rounded-xl bg-white/90 text-xs dark:bg-card"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="note-end-verse" className="text-xs">
                    End v.
                  </Label>
                  <Input
                    id="note-end-verse"
                    type="number"
                    min={1}
                    value={endVerse}
                    onChange={(e) => setEndVerse(e.target.value)}
                    placeholder="6"
                    className="h-9 rounded-xl bg-white/90 text-xs dark:bg-card"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1 pt-1">
              <Label htmlFor="note-linked-verse" className="text-xs">
                Link to a Saved Verse (optional)
              </Label>
              <select
                id="note-linked-verse"
                value={linkedVerseId}
                onChange={(e) => handleLinkedVerseChange(e.target.value)}
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
              >
                <option value="">No linked verse</option>
                {savedVerses.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.reference} — {v.text.slice(0, 50)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="note-content">Study notes &amp; takeaways</Label>
            <textarea
              id="note-content"
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your reflections, key context, questions, or practical lessons..."
              required
              className="w-full rounded-2xl border border-input bg-white/90 p-3.5 text-sm leading-relaxed outline-none focus-visible:border-ring dark:bg-card"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="note-tags">Tags (comma separated)</Label>
              <Input
                id="note-tags"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="faith, prayer, grace"
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note-assigned">Profile</Label>
              <select
                id="note-assigned"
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

            <div className="space-y-1.5">
              <Label htmlFor="note-visibility">Visibility</Label>
              <select
                id="note-visibility"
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
              className="rounded-2xl bg-pastel-blue text-[#1F3A5F] hover:bg-pastel-blue/90"
            >
              {saving ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 size-4" />
              )}
              {editingNote ? "Update Note" : "Save Note"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
