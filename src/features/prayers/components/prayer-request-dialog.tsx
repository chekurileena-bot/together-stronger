"use client";

import { useState, type FormEvent } from "react";
import { HeartHandshake, Loader2, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { prayersRepository } from "@/lib/database/repositories/prayers.repository";
import type {
  PrayerPriority,
  PrayerRequestRecord,
  PrayerStatus,
  ProfileId,
  RecordVisibility,
} from "@/lib/database/schema";
import {
  getPrayerLocalDateIso,
  PRAYER_CATEGORIES,
  PRAYER_PRIORITIES,
  resolvePrayerDate,
  resolvePrayerPriority,
  resolvePrayerStatus,
} from "../logic";

interface PrayerRequestDialogProps {
  open: boolean;
  defaultDate: string;
  editingPrayer?: PrayerRequestRecord | null;
  onClose: () => void;
}

export function PrayerRequestDialog({
  open,
  defaultDate,
  editingPrayer,
  onClose,
}: PrayerRequestDialogProps) {
  const settings = useLocalSettings();
  const initialStatus = editingPrayer
    ? resolvePrayerStatus(editingPrayer)
    : "active";

  const [title, setTitle] = useState(editingPrayer?.title ?? "");
  const [details, setDetails] = useState(editingPrayer?.details ?? "");
  const [category, setCategory] = useState(
    editingPrayer?.category ?? PRAYER_CATEGORIES[0],
  );
  const [priority, setPriority] = useState<PrayerPriority>(
    editingPrayer ? resolvePrayerPriority(editingPrayer) : "medium",
  );
  const [status, setStatus] = useState<PrayerStatus>(initialStatus);
  const [createdDate, setCreatedDate] = useState(
    editingPrayer
      ? resolvePrayerDate(editingPrayer)
      : defaultDate || getPrayerLocalDateIso(),
  );
  const [targetDate, setTargetDate] = useState(editingPrayer?.targetDate ?? "");
  const [testimony, setTestimony] = useState(editingPrayer?.testimony ?? "");
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(
    editingPrayer?.assignedTo ?? "both",
  );
  const [visibility, setVisibility] = useState<RecordVisibility>(
    editingPrayer?.visibility ?? "shared",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Please enter a prayer request title.");
      return;
    }

    const isAnswered = status === "answered";
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        details: details.trim(),
        category,
        priority,
        status,
        answered: isAnswered,
        answeredAt: isAnswered
          ? editingPrayer?.answeredAt ?? getPrayerLocalDateIso()
          : null,
        createdDate,
        targetDate: targetDate.trim() ? targetDate.trim() : null,
        testimony: testimony.trim(),
        assignedTo,
      };

      if (editingPrayer) {
        await prayersRepository.prayerRequests.update(
          editingPrayer.id,
          { ...payload, visibility },
          settings.activeProfileId,
        );
      } else {
        await prayersRepository.prayerRequests.create(payload, {
          profileId: settings.activeProfileId,
          visibility,
        });
      }

      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save prayer request.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingPrayer ? "Edit prayer request" : "New prayer request"}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-xl rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054]">
              <HeartHandshake className="size-4" />
            </span>
            <h2 className="font-heading text-xl font-semibold text-foreground">
              {editingPrayer ? "Edit Prayer Request" : "New Prayer Request"}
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

          <div className="space-y-1.5">
            <Label htmlFor="prayer-title">Prayer title</Label>
            <Input
              id="prayer-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Peace and wisdom for upcoming exams"
              required
              className="h-10 rounded-2xl bg-white/90 dark:bg-card"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prayer-details">Description / details</Label>
            <textarea
              id="prayer-details"
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Share what you are lifting up in prayer..."
              className="w-full rounded-2xl border border-input bg-white/90 p-3 text-sm leading-relaxed outline-none focus-visible:border-ring dark:bg-card"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="prayer-category">Category</Label>
              <select
                id="prayer-category"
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
              <Label htmlFor="prayer-priority">Priority</Label>
              <select
                id="prayer-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PrayerPriority)}
                className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
              >
                {PRAYER_PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prayer-status">Status</Label>
              <select
                id="prayer-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as PrayerStatus)}
                className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
              >
                <option value="active">Active</option>
                <option value="answered">Answered</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prayer-created-date">Creation date</Label>
              <Input
                id="prayer-created-date"
                type="date"
                value={createdDate}
                onChange={(e) => setCreatedDate(e.target.value)}
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prayer-target-date">Target date (optional)</Label>
              <Input
                id="prayer-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prayer-assigned">Assigned profile</Label>
              <select
                id="prayer-assigned"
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
            <Label htmlFor="prayer-visibility">Visibility</Label>
            <select
              id="prayer-visibility"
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

          {status === "answered" ? (
            <div className="space-y-1.5">
              <Label htmlFor="prayer-testimony">
                Personal testimony (optional)
              </Label>
              <textarea
                id="prayer-testimony"
                rows={2}
                value={testimony}
                onChange={(e) => setTestimony(e.target.value)}
                placeholder="Record how God answered this prayer..."
                className="w-full rounded-2xl border border-input bg-pastel-mint/35 p-3 text-sm leading-relaxed outline-none focus-visible:border-ring dark:bg-card"
              />
            </div>
          ) : null}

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
              {editingPrayer ? "Update Prayer" : "Save Prayer Request"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
