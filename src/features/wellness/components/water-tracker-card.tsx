"use client";

import { useState } from "react";
import { Droplets, Lock, Pencil, Plus, Trash2, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_DAILY_WATER_GOAL_ML,
  WATER_QUICK_ADD_OPTIONS_ML,
  type WellnessSummarySnapshot,
} from "@/features/wellness/logic";
import { sessionsRepository } from "@/lib/database/repositories/sessions.repository";
import type {
  ProfileId,
  RecordVisibility,
  WaterLogRecord,
} from "@/lib/database/schema";

interface WaterTrackerCardProps {
  summary: WellnessSummarySnapshot;
  selectedDate: string;
  activeProfileId: ProfileId;
}

export function WaterTrackerCard({
  summary,
  selectedDate,
  activeProfileId,
}: WaterTrackerCardProps) {
  const [customMl, setCustomMl] = useState("300");
  const [goalMl, setGoalMl] = useState(
    String(summary.water.todayGoalMl || DEFAULT_DAILY_WATER_GOAL_ML),
  );
  const [dateInput, setDateInput] = useState(selectedDate);
  const [visibility, setVisibility] = useState<RecordVisibility>("shared");
  const [editingRecord, setEditingRecord] = useState<WaterLogRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const parsedGoal = Math.max(
    100,
    Number(goalMl) || summary.water.todayGoalMl || DEFAULT_DAILY_WATER_GOAL_ML,
  );

  async function handleQuickAdd(amountMl: number) {
    setError(null);
    await sessionsRepository.waterLogs.create(
      {
        date: dateInput || selectedDate,
        milliliters: amountMl,
        goalMilliliters: Math.round(parsedGoal),
        notes: `Quick add +${amountMl} ml`,
      },
      { profileId: activeProfileId, visibility },
    );
  }

  async function handleSaveCustom(e: React.FormEvent) {
    e.preventDefault();
    const ml = Number(customMl);
    const goal = Number(goalMl);
    if (!Number.isFinite(ml) || ml <= 0 || !Number.isFinite(goal) || goal <= 0) {
      setError("Enter valid water intake (> 0 ml) and daily goal (> 0 ml).");
      return;
    }

    setError(null);
    if (editingRecord) {
      await sessionsRepository.waterLogs.update(
        editingRecord.id,
        {
          date: dateInput || selectedDate,
          milliliters: Math.round(ml),
          goalMilliliters: Math.round(goal),
          visibility,
        },
        activeProfileId,
      );
      setEditingRecord(null);
      setCustomMl("300");
      return;
    }

    await sessionsRepository.waterLogs.create(
      {
        date: dateInput || selectedDate,
        milliliters: Math.round(ml),
        goalMilliliters: Math.round(goal),
      },
      { profileId: activeProfileId, visibility },
    );
    setCustomMl("300");
  }

  function startEdit(record: WaterLogRecord) {
    setEditingRecord(record);
    setCustomMl(String(record.milliliters));
    setGoalMl(String(record.goalMilliliters));
    setDateInput(record.date.slice(0, 10));
    setVisibility(record.visibility);
    setError(null);
  }

  async function handleDelete(id: string) {
    await sessionsRepository.waterLogs.delete(id);
    setConfirmDeleteId(null);
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Water Tracker"
          subtitle="Quick-add hydration cups, custom intake & daily goal tracking"
          icon={<Droplets className="size-4" />}
          accentClassName="bg-pastel-blue text-[#224568]"
          action={
            <Badge className="rounded-full bg-pastel-blue text-xs font-semibold text-[#224568]">
              {summary.water.todayMl.toLocaleString()} /{" "}
              {summary.water.todayGoalMl.toLocaleString()} ml
            </Badge>
          }
        />

        {/* Progress & Weekly/Monthly Stats */}
        <div className="space-y-2 rounded-2xl bg-pastel-blue/35 p-3 text-xs dark:bg-muted/40">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">
              Remaining today:{" "}
              <strong>{summary.water.remainingMl.toLocaleString()} ml</strong>
            </span>
            <span className="font-semibold">{summary.water.todayPercent}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-muted">
            <div
              className="h-full rounded-full bg-[#6CA6DF] transition-all"
              style={{ width: `${summary.water.todayPercent}%` }}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
            <span>
              Weekly avg:{" "}
              <strong>{summary.water.weeklyAverageMl.toLocaleString()} ml/d</strong>
            </span>
            <span>
              Monthly total:{" "}
              <strong>{summary.water.monthlyTotalMl.toLocaleString()} ml</strong>
            </span>
          </div>
        </div>

        {/* Quick add buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Quick Add:
          </span>
          {WATER_QUICK_ADD_OPTIONS_ML.map((ml) => (
            <Button
              key={ml}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleQuickAdd(ml)}
              className="h-8 rounded-full border-[#9EC4EC] bg-pastel-blue/50 px-3 text-xs font-semibold text-[#224568] hover:bg-pastel-blue"
            >
              +{ml} ml
            </Button>
          ))}
        </div>

        {/* Custom intake & goal form */}
        <form onSubmit={(e) => void handleSaveCustom(e)} className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="water-custom-ml" className="text-xs">
                Amount (ml)
              </Label>
              <Input
                id="water-custom-ml"
                type="number"
                min={1}
                value={customMl}
                onChange={(e) => setCustomMl(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="water-goal-ml" className="text-xs">
                Daily Goal (ml)
              </Label>
              <Input
                id="water-goal-ml"
                type="number"
                min={100}
                value={goalMl}
                onChange={(e) => setGoalMl(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="water-date" className="text-xs">
                Date
              </Label>
              <Input
                id="water-date"
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              {editingRecord ? "Update Water" : "Add Custom"}
            </Button>
            {editingRecord ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingRecord(null);
                  setCustomMl("300");
                }}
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

        {/* Water intake history */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase">
            Water Intake History
          </p>
          {summary.water.allEntries.length === 0 ? (
            <EmptyState
              icon={<Droplets className="size-4" />}
              title="No water logged yet"
              description="Use a quick-add button or custom entry to record hydration today."
            />
          ) : (
            <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
              {summary.water.allEntries.slice(0, 8).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/60 bg-background/80 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      {item.milliliters.toLocaleString()} ml{" "}
                      <span className="font-normal text-muted-foreground">
                        (goal {item.goalMilliliters.toLocaleString()} ml) ·{" "}
                        {item.date.slice(0, 10)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Edit water record"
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
                        aria-label="Delete water record"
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
