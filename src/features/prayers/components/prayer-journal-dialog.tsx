"use client";

import { useState, type FormEvent } from "react";
import { BookHeart, Loader2, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { prayersRepository } from "@/lib/database/repositories/prayers.repository";
import type {
  PrayerJournalEntryRecord,
  PrayerJournalType,
  PrayerRequestRecord,
  ProfileId,
  RecordVisibility,
} from "@/lib/database/schema";
import {
  getPrayerLocalDateIso,
  parsePrayerTags,
  PRAYER_CATEGORIES,
  PRAYER_JOURNAL_TYPES,
} from "../logic";

interface PrayerJournalDialogProps {
  open: boolean;
  defaultDate: string;
  prayers: PrayerRequestRecord[];
  editingEntry?: PrayerJournalEntryRecord | null;
  onClose: () => void;
}

export function PrayerJournalDialog({
  open,
  defaultDate,
  prayers,
  editingEntry,
  onClose,
}: PrayerJournalDialogProps) {
  const settings = useLocalSettings();

  const [entryType, setEntryType] = useState<PrayerJournalType>(
    editingEntry?.entryType ?? "prayer_reflection",
  );
  const [title, setTitle] = useState(editingEntry?.title ?? "");
  const [content, setContent] = useState(editingEntry?.content ?? "");
  const [category, setCategory] = useState(
    editingEntry?.category ?? "Spiritual Growth",
  );
  const [date, setDate] = useState(
    editingEntry?.date ?? (defaultDate || getPrayerLocalDateIso()),
  );
  const [linkedPrayerId, setLinkedPrayerId] = useState(
    editingEntry?.linkedPrayerId ?? "",
  );
  const [tagsText, setTagsText] = useState(
    editingEntry?.tags ? editingEntry.tags.join(", ") : "",
  );
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(
    editingEntry?.assignedTo ?? "both",
  );
  const [visibility, setVisibility] = useState<RecordVisibility>(
    editingEntry?.visibility ?? "shared",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!title.trim() || !content.trim()) {
      setError("Please enter both a journal title and reflection content.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        date,
        entryType,
        title: title.trim(),
        content: content.trim(),
        category,
        tags: parsePrayerTags(tagsText),
        linkedPrayerId: linkedPrayerId || null,
        assignedTo,
      };

      if (editingEntry) {
        await prayersRepository.prayerJournalEntries.update(
          editingEntry.id,
          { ...payload, visibility },
          settings.activeProfileId,
        );
      } else {
        await prayersRepository.prayerJournalEntries.create(payload, {
          profileId: settings.activeProfileId,
          visibility,
        });
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save prayer journal.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        editingEntry ? "Edit prayer journal entry" : "New prayer journal entry"
      }
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-xl rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-pink text-[#6B2532]">
              <BookHeart className="size-4" />
            </span>
            <h2 className="font-heading text-xl font-semibold text-foreground">
              {editingEntry ? "Edit Prayer Journal" : "New Prayer Journal Entry"}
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
              <Label htmlFor="pj-type">Entry type</Label>
              <select
                id="pj-type"
                value={entryType}
                onChange={(e) =>
                  setEntryType(e.target.value as PrayerJournalType)
                }
                className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
              >
                {PRAYER_JOURNAL_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pj-date">Entry date</Label>
              <Input
                id="pj-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pj-title">Title</Label>
              <Input
                id="pj-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Thankful for answered peace this morning"
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pj-category">Category</Label>
              <select
                id="pj-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
              >
                {PRAYER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pj-linked-prayer">
                Link to prayer request (optional)
              </Label>
              <select
                id="pj-linked-prayer"
                value={linkedPrayerId}
                onChange={(e) => setLinkedPrayerId(e.target.value)}
                className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
              >
                <option value="">No linked prayer</option>
                {prayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pj-content">Reflection / gratitude notes</Label>
            <textarea
              id="pj-content"
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your prayer reflection, gratitude list, or spiritual insight..."
              required
              className="w-full rounded-2xl border border-input bg-white/90 p-3 text-sm leading-relaxed outline-none focus-visible:border-ring dark:bg-card"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="pj-tags">Tags (comma separated)</Label>
              <Input
                id="pj-tags"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="gratitude, peace, faith"
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pj-assigned">Profile</Label>
              <select
                id="pj-assigned"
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
              <Label htmlFor="pj-visibility">Visibility</Label>
              <select
                id="pj-visibility"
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
              className="rounded-2xl bg-pastel-pink text-[#6B2532] hover:bg-pastel-pink/90"
            >
              {saving ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 size-4" />
              )}
              {editingEntry ? "Update Journal" : "Save Journal Entry"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
