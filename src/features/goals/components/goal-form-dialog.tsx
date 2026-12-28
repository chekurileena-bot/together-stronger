"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getLocalDateIso } from "@/features/dashboard/metrics";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { generateRecordId } from "@/lib/database/repositories/base.repository";
import { goalsRepository } from "@/lib/database/repositories/goals.repository";
import type {
  GoalMilestone,
  GoalRecord,
  ProfileId,
  RecordVisibility,
} from "@/lib/database/schema";
import {
  computeGoalProgressPercent,
  GOAL_CATEGORIES,
  updateMilestonesForProgress,
} from "../logic";

interface GoalFormDialogProps {
  open: boolean;
  editingGoal?: GoalRecord | null;
  defaultMonth: string;
  onClose: () => void;
}

export function GoalFormDialog({
  open,
  editingGoal,
  defaultMonth,
  onClose,
}: GoalFormDialogProps) {
  const settings = useLocalSettings();
  const todayIso = getLocalDateIso();
  const month = editingGoal?.month ?? defaultMonth;

  const [y, m] = month.split("-").map(Number);
  const lastDay = new Date(y || 2026, m || 1, 0).getDate();
  const defaultTargetDate = `${month}-${String(lastDay).padStart(2, "0")}`;

  const [title, setTitle] = useState(editingGoal?.title ?? "");
  const [description, setDescription] = useState(
    editingGoal?.description ?? "",
  );
  const [category, setCategory] = useState(
    editingGoal?.category ?? "Spiritual",
  );
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(
    editingGoal?.assignedTo ?? "both",
  );
  const [visibility, setVisibility] = useState<RecordVisibility>(
    editingGoal?.visibility ?? "shared",
  );
  const [startDate, setStartDate] = useState(
    editingGoal?.startDate ?? todayIso,
  );
  const [targetDate, setTargetDate] = useState(
    editingGoal?.targetDate ?? defaultTargetDate,
  );
  const [trackingMode, setTrackingMode] = useState<"numeric" | "percentage">(
    editingGoal?.trackingMode ?? "numeric",
  );
  const [unit, setUnit] = useState(editingGoal?.unit ?? "chapters");
  const [targetValue, setTargetValue] = useState(
    String(editingGoal?.targetValue ?? 30),
  );
  const [currentValue, setCurrentValue] = useState(
    String(editingGoal?.currentValue ?? 0),
  );
  const [milestones, setMilestones] = useState<GoalMilestone[]>(
    editingGoal?.milestones ?? [],
  );
  const [newMilestoneTitle, setNewMilestoneTitle] = useState("");
  const [newMilestoneTarget, setNewMilestoneTarget] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleAddMilestone() {
    const cleanTitle = newMilestoneTitle.trim();
    const numTarget = Number(newMilestoneTarget);
    if (!cleanTitle || !Number.isFinite(numTarget) || numTarget <= 0) return;

    setMilestones((prev) => [
      ...prev,
      {
        id: generateRecordId(),
        title: cleanTitle,
        targetValue: numTarget,
        reached: false,
        reachedAt: null,
      },
    ]);
    setNewMilestoneTitle("");
    setNewMilestoneTarget("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Please enter a goal title.");
      return;
    }

    const parsedTarget =
      trackingMode === "percentage"
        ? 100
        : Math.max(1, Number(targetValue) || 1);
    const parsedCurrent = Math.max(0, Number(currentValue) || 0);
    const goalMonth = (targetDate || startDate).slice(0, 7) || month;
    const progressPercent = computeGoalProgressPercent(
      parsedCurrent,
      parsedTarget,
      trackingMode,
    );
    const completed = progressPercent >= 100;
    const now = new Date().toISOString();
    const syncedMilestones = updateMilestonesForProgress(
      milestones,
      parsedCurrent,
      now,
    );

    setSaving(true);
    setError(null);
    try {
      if (editingGoal) {
        await goalsRepository.goals.update(
          editingGoal.id,
          {
            title: title.trim(),
            description: description.trim() || undefined,
            category,
            assignedTo,
            visibility,
            month: goalMonth,
            startDate,
            targetDate,
            trackingMode,
            unit: trackingMode === "percentage" ? "%" : unit.trim() || "units",
            targetValue: parsedTarget,
            currentValue: parsedCurrent,
            progressPercent,
            completed,
            completedAt: completed ? (editingGoal.completedAt ?? now) : null,
            milestones: syncedMilestones,
          },
          settings.activeProfileId,
        );
      } else {
        await goalsRepository.goals.create(
          {
            title: title.trim(),
            description: description.trim() || undefined,
            category,
            assignedTo,
            month: goalMonth,
            startDate,
            targetDate,
            trackingMode,
            unit: trackingMode === "percentage" ? "%" : unit.trim() || "units",
            targetValue: parsedTarget,
            currentValue: parsedCurrent,
            progressPercent,
            completed,
            completedAt: completed ? now : null,
            milestones: syncedMilestones,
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
        err instanceof Error ? err.message : "Could not save monthly goal.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingGoal ? "Edit monthly goal" : "Create monthly goal"}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-lg rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-heading text-xl font-semibold text-foreground">
            {editingGoal ? "Edit Monthly Goal" : "New Monthly Goal"}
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

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {error ? (
            <p className="rounded-2xl bg-pastel-pink/80 p-3 text-xs text-[#6B2532]">
              {error}
            </p>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="goal-title">Goal title</Label>
            <Input
              id="goal-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Save ₹3,000 this month or Read 5 books"
              required
              className="h-10 rounded-2xl bg-white/90 dark:bg-card"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goal-desc">Description</Label>
            <textarea
              id="goal-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Why this goal matters to us this month"
              className="w-full rounded-2xl border border-input bg-white/90 px-3 py-2 text-sm outline-none focus:border-ring dark:bg-card"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="goal-category" className="text-xs">
                Category
              </Label>
              <select
                id="goal-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                {GOAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="goal-assigned" className="text-xs">
                Assigned
              </Label>
              <select
                id="goal-assigned"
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
              <Label htmlFor="goal-vis" className="text-xs">
                Visibility
              </Label>
              <select
                id="goal-vis"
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
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="goal-start">Start date</Label>
              <Input
                id="goal-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal-target-date">Target date</Label>
              <Input
                id="goal-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="goal-mode" className="text-xs">
                Tracking
              </Label>
              <select
                id="goal-mode"
                value={trackingMode}
                onChange={(e) =>
                  setTrackingMode(e.target.value as "numeric" | "percentage")
                }
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                <option value="numeric">Numeric</option>
                <option value="percentage">Percentage (%)</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="goal-current" className="text-xs">
                Current
              </Label>
              <Input
                id="goal-current"
                type="number"
                min={0}
                step="any"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                className="h-9 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="goal-target-val" className="text-xs">
                Target
              </Label>
              <Input
                id="goal-target-val"
                type="number"
                min={1}
                step="any"
                disabled={trackingMode === "percentage"}
                value={trackingMode === "percentage" ? "100" : targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                className="h-9 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="goal-unit" className="text-xs">
                Unit
              </Label>
              <Input
                id="goal-unit"
                disabled={trackingMode === "percentage"}
                value={trackingMode === "percentage" ? "%" : unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="books, ₹, steps"
                className="h-9 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
            </div>
          </div>

          {/* Milestones */}
          <div className="space-y-2 rounded-2xl border border-border/70 bg-pastel-cream/65 p-3 dark:bg-muted/20">
            <Label className="text-xs">Milestones (optional)</Label>
            <div className="flex gap-2">
              <Input
                value={newMilestoneTitle}
                onChange={(e) => setNewMilestoneTitle(e.target.value)}
                placeholder="Milestone label (e.g., Halfway)"
                className="h-8 flex-1 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
              <Input
                type="number"
                min={1}
                value={newMilestoneTarget}
                onChange={(e) => setNewMilestoneTarget(e.target.value)}
                placeholder="Target"
                className="h-8 w-20 rounded-xl bg-white/90 text-xs dark:bg-card"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleAddMilestone}
                className="h-8 rounded-xl px-2.5 text-xs"
              >
                Add
              </Button>
            </div>
            {milestones.length > 0 ? (
              <ul className="space-y-1">
                {milestones.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between text-xs text-foreground"
                  >
                    <span>
                      {m.title} (at {m.targetValue}{" "}
                      {trackingMode === "percentage" ? "%" : unit})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setMilestones((prev) =>
                          prev.filter((item) => item.id !== m.id),
                        )
                      }
                      className="text-destructive"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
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
              ) : editingGoal ? (
                <Save className="mr-2 size-4" />
              ) : (
                <Plus className="mr-2 size-4" />
              )}
              {editingGoal ? "Save goal" : "Create goal"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
