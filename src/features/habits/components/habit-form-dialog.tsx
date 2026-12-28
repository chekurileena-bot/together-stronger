"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Plus, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getLocalDateIso } from "@/features/dashboard/metrics";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { habitsRepository } from "@/lib/database/repositories/habits.repository";
import type {
  HabitColorKey,
  HabitFrequency,
  HabitIconKey,
  HabitRecord,
  ProfileId,
  RecordVisibility,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import { HABIT_CATEGORIES, WEEKDAY_OPTIONS } from "../logic";
import {
  HABIT_COLOR_STYLES,
  HABIT_ICON_OPTIONS,
  HabitIcon,
} from "./habit-icon";

interface HabitFormDialogProps {
  open: boolean;
  editingHabit?: HabitRecord | null;
  onClose: () => void;
}

export function HabitFormDialog({
  open,
  editingHabit,
  onClose,
}: HabitFormDialogProps) {
  const settings = useLocalSettings();
  const todayIso = getLocalDateIso();

  const [title, setTitle] = useState(editingHabit?.title ?? "");
  const [description, setDescription] = useState(
    editingHabit?.description ?? "",
  );
  const [category, setCategory] = useState(
    editingHabit?.category ?? "Spiritual",
  );
  const [icon, setIcon] = useState<HabitIconKey>(
    editingHabit?.icon ?? "flame",
  );
  const [color, setColor] = useState<HabitColorKey>(
    editingHabit?.color ?? "peach",
  );
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(
    editingHabit?.assignedTo ?? "both",
  );
  const [visibility, setVisibility] = useState<RecordVisibility>(
    editingHabit?.visibility ?? "shared",
  );
  const [frequency, setFrequency] = useState<HabitFrequency>(
    editingHabit?.frequency ?? "daily",
  );
  const [weekdays, setWeekdays] = useState<number[]>(
    editingHabit?.weekdays ?? [1, 2, 3, 4, 5],
  );
  const [customInterval, setCustomInterval] = useState(
    String(editingHabit?.customIntervalDays ?? 2),
  );
  const [dailyTarget, setDailyTarget] = useState(
    String(editingHabit?.dailyTarget ?? 1),
  );
  const [targetPerWeek, setTargetPerWeek] = useState(
    String(editingHabit?.targetPerWeek ?? 7),
  );
  const [startDate, setStartDate] = useState(
    editingHabit?.startDate ?? todayIso,
  );
  const [targetDate, setTargetDate] = useState(
    editingHabit?.targetDate ?? "",
  );
  const [preferredTime, setPreferredTime] = useState(
    editingHabit?.preferredTime ?? "",
  );
  const [reminderTime, setReminderTime] = useState(
    editingHabit?.reminderTime ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function toggleWeekday(day: number) {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Please enter a habit name.");
      return;
    }
    if (frequency === "weekdays" && weekdays.length === 0) {
      setError("Please select at least one weekday.");
      return;
    }

    const computedWeekTarget =
      frequency === "daily"
        ? 7
        : frequency === "weekdays"
          ? weekdays.length
          : frequency === "weekly"
            ? Math.max(1, Math.min(7, Number(targetPerWeek) || 3))
            : Math.max(1, Math.round(7 / Math.max(1, Number(customInterval) || 2)));

    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      category,
      icon,
      color,
      assignedTo,
      frequency,
      weekdays:
        frequency === "weekdays"
          ? weekdays.slice().sort((a, b) => a - b)
          : [0, 1, 2, 3, 4, 5, 6],
      customIntervalDays:
        frequency === "custom"
          ? Math.max(1, Number(customInterval) || 2)
          : undefined,
      dailyTarget: Math.max(1, Number(dailyTarget) || 1),
      targetPerWeek: computedWeekTarget,
      startDate: startDate || todayIso,
      targetDate: targetDate.trim() || null,
      preferredTime: preferredTime.trim() || null,
      reminderTime: reminderTime.trim() || null,
      archived: editingHabit?.archived ?? false,
    };

    setSaving(true);
    setError(null);
    try {
      if (editingHabit) {
        await habitsRepository.habits.update(
          editingHabit.id,
          { ...payload, visibility },
          settings.activeProfileId,
        );
      } else {
        await habitsRepository.habits.create(payload, {
          profileId: settings.activeProfileId,
          visibility,
        });
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save habit.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingHabit ? "Edit habit" : "Create habit"}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-xl rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-heading text-xl font-semibold text-foreground">
            {editingHabit ? "Edit Habit" : "New Habit"}
          </h2>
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
              <Label htmlFor="habit-title">Habit name</Label>
              <Input
                id="habit-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Morning Bible Reading"
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="habit-category">Category</Label>
              <select
                id="habit-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 w-full rounded-2xl border border-input bg-white/90 px-3 text-sm dark:bg-card"
              >
                {HABIT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="habit-desc">Description (optional)</Label>
            <Input
              id="habit-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Intention or details for staying consistent"
              className="h-10 rounded-2xl bg-white/90 dark:bg-card"
            />
          </div>

          {/* Icon & Color */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Icon</Label>
              <div className="flex flex-wrap gap-1.5">
                {HABIT_ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setIcon(opt.key)}
                    title={opt.label}
                    aria-label={`Select icon ${opt.label}`}
                    className={cn(
                      "inline-flex size-8 items-center justify-center rounded-xl border transition-all",
                      icon === opt.key
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-white/80 text-foreground dark:bg-card",
                    )}
                  >
                    <HabitIcon name={opt.key} className="size-4" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Pastel color</Label>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(HABIT_COLOR_STYLES) as HabitColorKey[]).map(
                  (key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setColor(key)}
                      title={HABIT_COLOR_STYLES[key].label}
                      aria-label={`Select color ${HABIT_COLOR_STYLES[key].label}`}
                      className={cn(
                        "h-8 rounded-xl border px-2.5 text-xs font-medium transition-all",
                        HABIT_COLOR_STYLES[key].bg,
                        color === key
                          ? "ring-2 ring-primary ring-offset-1"
                          : "opacity-80 hover:opacity-100",
                      )}
                    >
                      {key}
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>

          {/* Assignment, Visibility & Frequency */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="habit-assigned" className="text-xs">
                Assign to
              </Label>
              <select
                id="habit-assigned"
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
              <Label htmlFor="habit-vis" className="text-xs">
                Visibility
              </Label>
              <select
                id="habit-vis"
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
              <Label htmlFor="habit-freq" className="text-xs">
                Frequency
              </Label>
              <select
                id="habit-freq"
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as HabitFrequency)
                }
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                <option value="daily">Daily</option>
                <option value="weekdays">Selected Weekdays</option>
                <option value="weekly">Weekly Goal</option>
                <option value="custom">Custom Interval</option>
              </select>
            </div>
          </div>

          {frequency === "weekdays" ? (
            <div className="space-y-1.5">
              <Label className="text-xs">Scheduled weekdays</Label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_OPTIONS.map((wd) => {
                  const selected = weekdays.includes(wd.value);
                  return (
                    <button
                      key={wd.value}
                      type="button"
                      onClick={() => toggleWeekday(wd.value)}
                      aria-pressed={selected}
                      className={cn(
                        "h-8 rounded-xl border px-3 text-xs font-medium transition-colors",
                        selected
                          ? "border-primary bg-pastel-lavender text-[#3B3054]"
                          : "border-border bg-white/80 text-muted-foreground dark:bg-card",
                      )}
                    >
                      {wd.short}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {frequency === "weekly" ? (
            <div className="space-y-1.5">
              <Label htmlFor="habit-weekly-target" className="text-xs">
                Times per week (1–7)
              </Label>
              <Input
                id="habit-weekly-target"
                type="number"
                min={1}
                max={7}
                value={targetPerWeek}
                onChange={(e) => setTargetPerWeek(e.target.value)}
                className="h-9 w-32 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
            </div>
          ) : null}

          {frequency === "custom" ? (
            <div className="space-y-1.5">
              <Label htmlFor="habit-custom-interval" className="text-xs">
                Repeat every N days
              </Label>
              <Input
                id="habit-custom-interval"
                type="number"
                min={1}
                max={90}
                value={customInterval}
                onChange={(e) => setCustomInterval(e.target.value)}
                className="h-9 w-32 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="habit-start" className="text-xs">
                Start date
              </Label>
              <Input
                id="habit-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="h-9 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="habit-end" className="text-xs">
                Target date (optional)
              </Label>
              <Input
                id="habit-end"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="h-9 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="habit-daily-target" className="text-xs">
                Daily target
              </Label>
              <Input
                id="habit-daily-target"
                type="number"
                min={1}
                value={dailyTarget}
                onChange={(e) => setDailyTarget(e.target.value)}
                className="h-9 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="habit-pref-time" className="text-xs">
                Preferred time (optional)
              </Label>
              <Input
                id="habit-pref-time"
                type="time"
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                className="h-9 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="habit-rem-time" className="text-xs">
                Reminder time (optional)
              </Label>
              <Input
                id="habit-rem-time"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="h-9 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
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
              className="rounded-2xl bg-primary px-5 text-primary-foreground hover:bg-primary/90"
            >
              {saving ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : editingHabit ? (
                <Save className="mr-2 size-4" />
              ) : (
                <Plus className="mr-2 size-4" />
              )}
              {editingHabit ? "Save habit" : "Create habit"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
