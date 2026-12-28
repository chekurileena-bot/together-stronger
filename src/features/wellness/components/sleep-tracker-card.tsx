"use client";

import { useState } from "react";
import { Lock, Moon, Pencil, Plus, Trash2, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  calculateSleepDurationHours,
  type WellnessSummarySnapshot,
} from "@/features/wellness/logic";
import { sessionsRepository } from "@/lib/database/repositories/sessions.repository";
import type {
  ProfileId,
  RecordVisibility,
  SleepLogRecord,
} from "@/lib/database/schema";

interface SleepTrackerCardProps {
  summary: WellnessSummarySnapshot;
  selectedDate: string;
  activeProfileId: ProfileId;
}

const SLEEP_QUALITIES: Array<{
  value: SleepLogRecord["quality"];
  label: string;
}> = [
  { value: "poor", label: "Poor" },
  { value: "fair", label: "Fair" },
  { value: "good", label: "Good" },
  { value: "great", label: "Great" },
];

export function SleepTrackerCard({
  summary,
  selectedDate,
  activeProfileId,
}: SleepTrackerCardProps) {
  const [startTime, setStartTime] = useState("23:00");
  const [wakeTime, setWakeTime] = useState("06:30");
  const [manualOverride, setManualOverride] = useState<string>("");
  const [quality, setQuality] = useState<SleepLogRecord["quality"]>("good");
  const [dateInput, setDateInput] = useState(selectedDate);
  const [notes, setNotes] = useState("");
  const [visibility, setVisibility] = useState<RecordVisibility>("shared");
  const [editingRecord, setEditingRecord] = useState<SleepLogRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const autoHours = calculateSleepDurationHours(startTime, wakeTime);
  const effectiveHours =
    manualOverride.trim() !== "" ? Number(manualOverride) : autoHours;

  const resetForm = () => {
    setStartTime("23:00");
    setWakeTime("06:30");
    setManualOverride("");
    setQuality("good");
    setDateInput(selectedDate);
    setNotes("");
    setEditingRecord(null);
    setError(null);
  };

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!Number.isFinite(effectiveHours) || effectiveHours <= 0 || effectiveHours > 24) {
      setError("Sleep duration must be between 0.1 and 24 hours.");
      return;
    }

    setError(null);
    const payload = {
      date: dateInput || selectedDate,
      startTime,
      wakeTime,
      hours: Number(effectiveHours.toFixed(2)),
      quality,
      notes: notes.trim() || undefined,
    };

    if (editingRecord) {
      await sessionsRepository.sleepLogs.update(
        editingRecord.id,
        { ...payload, visibility },
        activeProfileId,
      );
      resetForm();
      return;
    }

    await sessionsRepository.sleepLogs.create(payload, {
      profileId: activeProfileId,
      visibility,
    });
    resetForm();
  }

  function startEdit(record: SleepLogRecord) {
    setEditingRecord(record);
    setStartTime(record.startTime ?? "23:00");
    setWakeTime(record.wakeTime ?? "06:30");
    setManualOverride(String(record.hours));
    setQuality(record.quality);
    setDateInput(record.date.slice(0, 10));
    setNotes(record.notes ?? "");
    setVisibility(record.visibility);
    setError(null);
  }

  async function handleDelete(id: string) {
    await sessionsRepository.sleepLogs.delete(id);
    setConfirmDeleteId(null);
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Sleep Tracker"
          subtitle="Overnight sleep calculation, manual corrections & weekly/monthly averages"
          icon={<Moon className="size-4" />}
          accentClassName="bg-pastel-lavender text-[#3B3054]"
          action={
            <Badge className="rounded-full bg-pastel-lavender text-xs font-semibold text-[#3B3054]">
              Wk avg {summary.sleep.weeklyAverageHours}h · Mo avg{" "}
              {summary.sleep.monthlyAverageHours}h
            </Badge>
          }
        />

        <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="sleep-start" className="text-xs">
                Sleep Start
              </Label>
              <Input
                id="sleep-start"
                type="time"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setManualOverride("");
                }}
                className="h-9 rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sleep-wake" className="text-xs">
                Wake-Up Time
              </Label>
              <Input
                id="sleep-wake"
                type="time"
                value={wakeTime}
                onChange={(e) => {
                  setWakeTime(e.target.value);
                  setManualOverride("");
                }}
                className="h-9 rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sleep-hours-override" className="text-xs">
                Duration (auto {autoHours}h)
              </Label>
              <Input
                id="sleep-hours-override"
                type="number"
                step="0.1"
                min="0.1"
                max="24"
                placeholder={String(autoHours)}
                value={manualOverride}
                onChange={(e) => setManualOverride(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sleep-date" className="text-xs">
                Wake Date
              </Label>
              <Input
                id="sleep-date"
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Quality:
            </span>
            {SLEEP_QUALITIES.map((q) => (
              <button
                key={q.value}
                type="button"
                onClick={() => setQuality(q.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  quality === q.value
                    ? "bg-pastel-lavender text-[#3B3054] ring-1 ring-[#C9BCEE]"
                    : "bg-muted/70 text-foreground"
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Optional sleep notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
              {editingRecord ? "Update Sleep" : `Log ${effectiveHours}h`}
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

        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase">
            Recent Sleep Logs
          </p>
          {summary.sleep.allEntries.length === 0 ? (
            <EmptyState
              icon={<Moon className="size-4" />}
              title="No sleep logs yet"
              description="Enter your bedtime and wake-up time above; overnight sessions calculate automatically."
            />
          ) : (
            <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
              {summary.sleep.allEntries.slice(0, 8).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/60 bg-background/80 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      {item.hours} hrs ({item.quality}){" "}
                      <span className="font-normal text-muted-foreground">
                        {item.startTime && item.wakeTime
                          ? `· ${item.startTime} → ${item.wakeTime} `
                          : ""}
                        · {item.date.slice(0, 10)}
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
                      aria-label="Edit sleep record"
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
                        aria-label="Delete sleep record"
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
