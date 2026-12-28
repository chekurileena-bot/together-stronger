"use client";

import { useState } from "react";
import { Footprints, Lock, Pencil, Plus, Trash2, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_DAILY_STEP_GOAL,
  type WellnessSummarySnapshot,
} from "@/features/wellness/logic";
import { sessionsRepository } from "@/lib/database/repositories/sessions.repository";
import type {
  ProfileId,
  RecordVisibility,
  StepLogRecord,
} from "@/lib/database/schema";

interface StepTrackerCardProps {
  summary: WellnessSummarySnapshot;
  selectedDate: string;
  activeProfileId: ProfileId;
}

export function StepTrackerCard({
  summary,
  selectedDate,
  activeProfileId,
}: StepTrackerCardProps) {
  const [stepsInput, setStepsInput] = useState("6000");
  const [goalInput, setGoalInput] = useState(
    String(summary.steps.todayGoal || DEFAULT_DAILY_STEP_GOAL),
  );
  const [dateInput, setDateInput] = useState(selectedDate);
  const [notesInput, setNotesInput] = useState("");
  const [visibility, setVisibility] = useState<RecordVisibility>("shared");
  const [editingRecord, setEditingRecord] = useState<StepLogRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setStepsInput("6000");
    setGoalInput(String(summary.steps.todayGoal || DEFAULT_DAILY_STEP_GOAL));
    setDateInput(selectedDate);
    setNotesInput("");
    setEditingRecord(null);
    setError(null);
  };

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const steps = Number(stepsInput);
    const goalSteps = Number(goalInput);
    if (!Number.isFinite(steps) || steps < 0 || !Number.isFinite(goalSteps) || goalSteps <= 0) {
      setError("Enter valid step count (>= 0) and daily goal (> 0).");
      return;
    }

    setError(null);
    if (editingRecord) {
      await sessionsRepository.stepLogs.update(
        editingRecord.id,
        {
          date: dateInput || selectedDate,
          steps: Math.round(steps),
          goalSteps: Math.round(goalSteps),
          notes: notesInput.trim() || undefined,
          visibility,
        },
        activeProfileId,
      );
      resetForm();
      return;
    }

    await sessionsRepository.stepLogs.create(
      {
        date: dateInput || selectedDate,
        steps: Math.round(steps),
        goalSteps: Math.round(goalSteps),
        notes: notesInput.trim() || undefined,
      },
      { profileId: activeProfileId, visibility },
    );
    resetForm();
  }

  function startEdit(record: StepLogRecord) {
    setEditingRecord(record);
    setStepsInput(String(record.steps));
    setGoalInput(String(record.goalSteps));
    setDateInput(record.date.slice(0, 10));
    setNotesInput(record.notes ?? "");
    setVisibility(record.visibility);
    setError(null);
  }

  async function handleDelete(id: string) {
    await sessionsRepository.stepLogs.delete(id);
    setConfirmDeleteId(null);
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Step Tracker"
          subtitle="Manual daily step entries & goal tracking (device pedometer sync is not connected)"
          icon={<Footprints className="size-4" />}
          accentClassName="bg-pastel-mint text-[#1F4A3A]"
          action={
            <Badge className="rounded-full bg-pastel-mint text-xs font-semibold text-[#1F4A3A]">
              {summary.steps.todaySteps.toLocaleString()} /{" "}
              {summary.steps.todayGoal.toLocaleString()}
            </Badge>
          }
        />

        {/* Progress & extremes summary */}
        <div className="space-y-2 rounded-2xl bg-pastel-cream/70 p-3 text-xs dark:bg-muted/40">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Selected day progress</span>
            <span className="font-semibold">{summary.steps.todayPercent}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-muted">
            <div
              className="h-full rounded-full bg-[#65B891] transition-all"
              style={{ width: `${summary.steps.todayPercent}%` }}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
            <span>
              Avg daily: <strong>{summary.steps.averageDailySteps.toLocaleString()}</strong>
            </span>
            <span>
              High:{" "}
              <strong>
                {summary.steps.highestDay
                  ? `${summary.steps.highestDay.label} (${summary.steps.highestDay.steps.toLocaleString()})`
                  : "—"}
              </strong>
            </span>
            <span>
              Low:{" "}
              <strong>
                {summary.steps.lowestDay
                  ? `${summary.steps.lowestDay.label} (${summary.steps.lowestDay.steps.toLocaleString()})`
                  : "—"}
              </strong>
            </span>
          </div>
        </div>

        {/* Manual entry form */}
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="steps-count" className="text-xs">
                Steps
              </Label>
              <Input
                id="steps-count"
                type="number"
                min={0}
                value={stepsInput}
                onChange={(e) => setStepsInput(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="steps-goal" className="text-xs">
                Daily Goal
              </Label>
              <Input
                id="steps-goal"
                type="number"
                min={1}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="steps-date" className="text-xs">
                Date
              </Label>
              <Input
                id="steps-date"
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Optional activity note (e.g. evening walk)"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              className="h-9 flex-1 rounded-xl text-xs"
            />
            <button
              type="button"
              onClick={() =>
                setVisibility((v) => (v === "shared" ? "private" : "shared"))
              }
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-border/70 bg-background px-3 text-xs font-medium"
            >
              {visibility === "shared" ? (
                <Users className="size-3.5 text-[#1F4A3A]" />
              ) : (
                <Lock className="size-3.5 text-[#5C2941]" />
              )}
              {visibility === "shared" ? "Shared" : "Private"}
            </button>
            <Button
              type="submit"
              size="sm"
              className="h-9 rounded-full bg-[#393746] px-4 text-xs text-white hover:opacity-90 dark:bg-primary dark:text-primary-foreground"
            >
              <Plus className="mr-1 size-3.5" />
              {editingRecord ? "Update Steps" : "Log Steps"}
            </Button>
            {editingRecord ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetForm}
                className="h-9 rounded-full text-xs"
              >
                Cancel
              </Button>
            ) : null}
          </div>

          {error ? (
            <p className="text-xs font-medium text-destructive">{error}</p>
          ) : null}
        </form>

        {/* History list */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase">
            Recent Step Entries
          </p>
          {summary.steps.allEntries.length === 0 ? (
            <EmptyState
              icon={<Footprints className="size-4" />}
              title="No steps recorded yet"
              description="Log your manual daily step count above to start tracking weekly and monthly movement trends."
            />
          ) : (
            <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
              {summary.steps.allEntries.slice(0, 8).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/60 bg-background/80 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      {item.steps.toLocaleString()} steps{" "}
                      <span className="font-normal text-muted-foreground">
                        / {item.goalSteps.toLocaleString()} goal · {item.date.slice(0, 10)}
                      </span>
                    </p>
                    {item.notes ? (
                      <p className="text-[11px] text-muted-foreground">
                        {item.notes}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Edit step record"
                      onClick={() => startEdit(item)}
                      className="size-7 rounded-full"
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    {confirmDeleteId === item.id ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => void handleDelete(item.id)}
                        className="h-7 rounded-full px-2.5 text-[11px]"
                      >
                        Confirm
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Delete step record"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="size-7 rounded-full text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
