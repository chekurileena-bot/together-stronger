"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { prayersRepository } from "@/lib/database/repositories/prayers.repository";
import type { PrayerRequestRecord } from "@/lib/database/schema";
import { getPrayerLocalDateIso } from "../logic";

interface AnswerPrayerDialogProps {
  prayer: PrayerRequestRecord | null;
  defaultDate: string;
  onClose: () => void;
}

export function AnswerPrayerDialog({
  prayer,
  defaultDate,
  onClose,
}: AnswerPrayerDialogProps) {
  const settings = useLocalSettings();
  const [answeredDate, setAnsweredDate] = useState(
    defaultDate || getPrayerLocalDateIso(),
  );
  const [testimony, setTestimony] = useState(prayer?.testimony ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!prayer) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!prayer) return;

    setError(null);
    setSaving(true);
    try {
      const cleanTestimony = testimony.trim();
      await prayersRepository.addPrayerUpdate(
        prayer.id,
        cleanTestimony || "Prayer marked as answered with thanksgiving.",
        true,
        answeredDate,
        settings.activeProfileId,
        cleanTestimony,
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not mark prayer answered.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Mark "${prayer.title}" answered`}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-lg rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-mint text-[#1D4E3B]">
              <Sparkles className="size-4" />
            </span>
            <div>
              <h2 className="font-heading text-xl font-semibold text-foreground">
                Record Answered Prayer
              </h2>
              <p className="text-xs text-muted-foreground">{prayer.title}</p>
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

          <div className="space-y-1.5">
            <Label htmlFor="answered-date">Answered date</Label>
            <Input
              id="answered-date"
              type="date"
              value={answeredDate}
              onChange={(e) => setAnsweredDate(e.target.value)}
              required
              className="h-10 rounded-2xl bg-white/90 dark:bg-card"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="answered-testimony">
              Personal testimony &amp; praise note
            </Label>
            <textarea
              id="answered-testimony"
              rows={4}
              value={testimony}
              onChange={(e) => setTestimony(e.target.value)}
              placeholder="Write down how this prayer was answered so you can remember it together..."
              className="w-full rounded-2xl border border-input bg-pastel-mint/25 p-3 text-sm leading-relaxed outline-none focus-visible:border-ring dark:bg-card"
            />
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
              className="rounded-2xl bg-pastel-mint text-[#1D4E3B] hover:bg-pastel-mint/90"
            >
              {saving ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-1.5 size-4" />
              )}
              Save Testimony &amp; Mark Answered
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
