"use client";

import { useState, type FormEvent } from "react";
import { History, Loader2, TrendingUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getLocalDateIso } from "@/features/dashboard/metrics";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { goalsRepository } from "@/lib/database/repositories/goals.repository";
import type { GoalProgressRecord, GoalRecord } from "@/lib/database/schema";

interface GoalProgressDialogProps {
  goal: GoalRecord | null;
  onClose: () => void;
}

export function GoalProgressDialog({ goal, onClose }: GoalProgressDialogProps) {
  const settings = useLocalSettings();
  const [updateMode, setUpdateMode] = useState<"add" | "set">("add");
  const [valueInput, setValueInput] = useState("1");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: history } = useLiveQuery<GoalProgressRecord[]>(
    async () => {
      if (!goal) return [];
      const all = await goalsRepository.goalProgress.list(
        settings.activeProfileId,
      );
      return all.filter((item) => item.goalId === goal.id);
    },
    [goal?.id, settings.activeProfileId],
    [],
  );

  if (!goal) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!goal) return;
    const numeric = Number(valueInput);
    if (!Number.isFinite(numeric)) {
      setError("Please enter a valid number.");
      return;
    }

    setSaving(true);
    setError(null);
    const todayIso = getLocalDateIso();
    try {
      if (updateMode === "add") {
        await goalsRepository.recordGoalProgress(
          goal.id,
          numeric,
          todayIso,
          note,
          settings.activeProfileId,
        );
      } else {
        await goalsRepository.setGoalProgressValue(
          goal.id,
          numeric,
          todayIso,
          note,
          settings.activeProfileId,
        );
      }
      setNote("");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update progress.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Update progress for ${goal.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-md rounded-3xl border border-border bg-popover p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-heading text-lg font-semibold text-foreground">
              Update Progress
            </h3>
            <p className="text-xs text-muted-foreground">
              {goal.title} · Currently {goal.currentValue}/{goal.targetValue}{" "}
              {goal.unit} ({goal.progressPercent}%)
            </p>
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

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {error ? (
            <p className="rounded-xl bg-pastel-pink/80 p-2.5 text-xs text-[#6B2532]">
              {error}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setUpdateMode("add");
                setValueInput("1");
              }}
              className={`h-9 rounded-xl border text-xs font-medium ${
                updateMode === "add"
                  ? "border-primary bg-pastel-mint text-[#244A3A]"
                  : "border-border bg-white/80 text-muted-foreground dark:bg-card"
              }`}
            >
              Add increment (+Δ)
            </button>
            <button
              type="button"
              onClick={() => {
                setUpdateMode("set");
                setValueInput(String(goal.currentValue));
              }}
              className={`h-9 rounded-xl border text-xs font-medium ${
                updateMode === "set"
                  ? "border-primary bg-pastel-blue text-[#263F59]"
                  : "border-border bg-white/80 text-muted-foreground dark:bg-card"
              }`}
            >
              Set total value
            </button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="progress-value">
              {updateMode === "add"
                ? `Amount to add (${goal.unit})`
                : `New current total (${goal.unit})`}
            </Label>
            <Input
              id="progress-value"
              type="number"
              step="any"
              value={valueInput}
              onChange={(e) => setValueInput(e.target.value)}
              required
              className="h-10 rounded-2xl bg-white/90 dark:bg-card"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="progress-note">Progress note (optional)</Label>
            <Input
              id="progress-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Finished chapter 12"
              className="h-10 rounded-2xl bg-white/90 dark:bg-card"
            />
          </div>

          <Button
            type="submit"
            disabled={saving}
            className="h-10 w-full rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {saving ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <TrendingUp className="mr-2 size-4" />
            )}
            Save progress update
          </Button>
        </form>

        <div className="mt-5 space-y-2 border-t border-border/70 pt-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <History className="size-3.5 text-primary" />
            Completion History ({history.length})
          </p>
          {history.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No progress entries logged yet.
            </p>
          ) : (
            <ul className="max-h-40 space-y-1.5 overflow-y-auto">
              {history.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between rounded-xl bg-pastel-cream/75 px-3 py-2 text-xs dark:bg-muted/25"
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {entry.deltaValue >= 0
                        ? `+${entry.deltaValue}`
                        : entry.deltaValue}{" "}
                      {goal.unit}
                      {entry.note ? ` · ${entry.note}` : ""}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {entry.date} ·{" "}
                      {settings.profiles[entry.createdBy].displayName}
                    </p>
                  </div>
                  {entry.newValue !== undefined ? (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      → {entry.newValue}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
