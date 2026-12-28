"use client";

import { useState, type FormEvent } from "react";
import { BookOpen, Loader2, Save, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import type {
  BibleReadingPlanRecord,
  BibleReadingPlanTemplateKey,
  ProfileId,
  RecordVisibility,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import {
  BIBLE_BOOKS,
  getBibleLocalDateIso,
  shiftBibleDateIso,
} from "../bible-books";
import {
  generatePlanSchedule,
  getTemplateMeta,
  READING_PLAN_TEMPLATES,
} from "../reading-logic";

interface ReadingPlanDialogProps {
  open: boolean;
  editingPlan?: BibleReadingPlanRecord | null;
  onClose: () => void;
}

export function ReadingPlanDialog({
  open,
  editingPlan,
  onClose,
}: ReadingPlanDialogProps) {
  const settings = useLocalSettings();
  const todayIso = getBibleLocalDateIso();

  const initialTemplate = editingPlan?.templateKey ?? "one_year";
  const initialTemplateMeta = getTemplateMeta(initialTemplate);

  const [templateKey, setTemplateKey] =
    useState<BibleReadingPlanTemplateKey>(initialTemplate);
  const [title, setTitle] = useState(
    editingPlan?.title ?? initialTemplateMeta.title,
  );
  const [description, setDescription] = useState(
    editingPlan?.description ?? initialTemplateMeta.description,
  );
  const [startDate, setStartDate] = useState(
    editingPlan?.startDate ?? todayIso,
  );
  const [targetDate, setTargetDate] = useState(
    editingPlan?.targetDate ??
      shiftBibleDateIso(todayIso, initialTemplateMeta.defaultDays - 1),
  );
  const [selectedBooks, setSelectedBooks] = useState<string[]>(
    editingPlan?.booksIncluded ?? initialTemplateMeta.books,
  );
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(
    editingPlan?.assignedTo ?? "both",
  );
  const [visibility, setVisibility] = useState<RecordVisibility>(
    editingPlan?.visibility ?? "shared",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const isEditing = Boolean(editingPlan);

  function handleSelectTemplate(nextKey: BibleReadingPlanTemplateKey) {
    setTemplateKey(nextKey);
    const meta = getTemplateMeta(nextKey);
    setTitle(meta.title);
    setDescription(meta.description);
    setTargetDate(shiftBibleDateIso(startDate, meta.defaultDays - 1));
    setSelectedBooks(meta.books);
  }

  function handleToggleBook(bookName: string) {
    setSelectedBooks((prev) =>
      prev.includes(bookName)
        ? prev.filter((b) => b !== bookName)
        : [...prev, bookName],
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Please enter a reading plan title.");
      return;
    }
    if (targetDate < startDate) {
      setError("Target date must be on or after the start date.");
      return;
    }
    if (selectedBooks.length === 0) {
      setError("Please choose at least one Bible book for this plan.");
      return;
    }

    setSaving(true);
    try {
      if (editingPlan) {
        await bibleRepository.bibleReadingPlans.update(
          editingPlan.id,
          {
            title: title.trim(),
            description: description.trim(),
            startDate,
            targetDate,
            assignedTo,
            visibility,
          },
          settings.activeProfileId,
        );
      } else {
        const readings = generatePlanSchedule({
          templateKey,
          startDate,
          targetDate,
          booksIncluded: selectedBooks,
          assignedTo,
        });

        const totalChapters = readings.length;
        const spanDays = Math.max(
          1,
          Math.round(
            (Date.parse(targetDate) - Date.parse(startDate)) / 86_400_000,
          ) + 1,
        );

        await bibleRepository.createPlanWithReadings(
          {
            templateKey,
            title: title.trim(),
            description: description.trim(),
            status: "active",
            startDate,
            targetDate,
            assignedTo,
            booksIncluded: selectedBooks,
            chaptersPerDay: Math.max(1, Math.round(totalChapters / spanDays)),
          },
          readings,
          {
            profileId: settings.activeProfileId,
            visibility,
          },
        );
      }

      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save reading plan.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit reading plan" : "Create reading plan"}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-2xl rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054]">
              <BookOpen className="size-4" />
            </span>
            <div>
              <h2 className="font-heading text-xl font-semibold text-foreground">
                {isEditing ? "Edit Reading Plan" : "New Bible Reading Plan"}
              </h2>
              <p className="text-xs text-muted-foreground">
                Choose a template or build your own schedule together.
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

          {!isEditing ? (
            <div className="space-y-2">
              <Label>Plan template</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {READING_PLAN_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.key)}
                    className={cn(
                      "rounded-2xl border p-3 text-left transition-all",
                      templateKey === tpl.key
                        ? "border-primary bg-pastel-lavender/65 shadow-xs"
                        : "border-border bg-white/75 hover:bg-pastel-cream/70 dark:bg-card",
                    )}
                  >
                    <p className="text-xs font-semibold text-foreground">
                      {tpl.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                      {tpl.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="plan-title">Plan title</Label>
              <Input
                id="plan-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="plan-description">Description</Label>
              <Input
                id="plan-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Shared reading goals and encouragement"
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-start-date">Start date</Label>
              <Input
                id="plan-start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  const next = e.target.value;
                  setStartDate(next);
                  if (!isEditing) {
                    const meta = getTemplateMeta(templateKey);
                    setTargetDate(shiftBibleDateIso(next, meta.defaultDays - 1));
                  }
                }}
                required
                disabled={isEditing}
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-target-date">Target date</Label>
              <Input
                id="plan-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-assigned-to">Assigned to</Label>
              <select
                id="plan-assigned-to"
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
              <Label htmlFor="plan-visibility">Visibility</Label>
              <select
                id="plan-visibility"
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

          {!isEditing && templateKey === "custom" ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>Books included ({selectedBooks.length} selected)</Label>
                <div className="flex gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedBooks(BIBLE_BOOKS.map((b) => b.name))
                    }
                    className="font-medium text-foreground underline underline-offset-2"
                  >
                    All 66
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedBooks(
                        BIBLE_BOOKS.filter((b) => b.testament === "new").map(
                          (b) => b.name,
                        ),
                      )
                    }
                    className="font-medium text-foreground underline underline-offset-2"
                  >
                    NT Only
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedBooks([])}
                    className="text-muted-foreground underline underline-offset-2"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="max-h-40 overflow-y-auto rounded-2xl border border-border/70 bg-white/75 p-2.5 dark:bg-card/70">
                <div className="flex flex-wrap gap-1.5">
                  {BIBLE_BOOKS.map((book) => {
                    const active = selectedBooks.includes(book.name);
                    return (
                      <button
                        key={book.name}
                        type="button"
                        onClick={() => handleToggleBook(book.name)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                          active
                            ? "border-primary bg-pastel-mint text-[#1D4E3B]"
                            : "border-border bg-white/90 text-muted-foreground hover:text-foreground dark:bg-card",
                        )}
                      >
                        {book.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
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
              ) : isEditing ? (
                <Save className="mr-1.5 size-4" />
              ) : (
                <Sparkles className="mr-1.5 size-4" />
              )}
              {isEditing ? "Save Changes" : "Create Reading Plan"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
