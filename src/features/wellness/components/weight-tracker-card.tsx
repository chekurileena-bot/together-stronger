"use client";

import { useState } from "react";
import { Lock, Pencil, Plus, Scale, Trash2, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { WellnessSummarySnapshot } from "@/features/wellness/logic";
import { sessionsRepository } from "@/lib/database/repositories/sessions.repository";
import type {
  HealthLogRecord,
  ProfileId,
  RecordVisibility,
} from "@/lib/database/schema";

interface WeightTrackerCardProps {
  summary: WellnessSummarySnapshot;
  selectedDate: string;
  activeProfileId: ProfileId;
}

export function WeightTrackerCard({
  summary,
  selectedDate,
  activeProfileId,
}: WeightTrackerCardProps) {
  const [weightInput, setWeightInput] = useState("");
  const [unit, setUnit] = useState<"kg" | "lbs">("kg");
  const [dateInput, setDateInput] = useState(selectedDate);
  const [notes, setNotes] = useState("");
  const [visibility, setVisibility] = useState<RecordVisibility>("private");
  const [editingRecord, setEditingRecord] = useState<HealthLogRecord | null>(
    null,
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setWeightInput("");
    setDateInput(selectedDate);
    setNotes("");
    setEditingRecord(null);
    setError(null);
  };

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const val = Number(weightInput);
    if (!Number.isFinite(val) || val <= 0 || val > 500) {
      setError("Enter a valid body weight greater than 0.");
      return;
    }

    setError(null);
    if (editingRecord) {
      await sessionsRepository.healthLogs.update(
        editingRecord.id,
        {
          date: dateInput || selectedDate,
          category: "weight",
          metricName: "Body Weight",
          value: Number(val.toFixed(1)),
          unit,
          notes: notes.trim() || undefined,
          visibility,
        },
        activeProfileId,
      );
      resetForm();
      return;
    }

    await sessionsRepository.healthLogs.create(
      {
        date: dateInput || selectedDate,
        category: "weight",
        metricName: "Body Weight",
        value: Number(val.toFixed(1)),
        unit,
        notes: notes.trim() || undefined,
      },
      { profileId: activeProfileId, visibility },
    );
    resetForm();
  }

  function startEdit(record: HealthLogRecord) {
    setEditingRecord(record);
    setWeightInput(String(record.value));
    setUnit(record.unit === "lbs" ? "lbs" : "kg");
    setDateInput(record.date.slice(0, 10));
    setNotes(record.notes ?? "");
    setVisibility(record.visibility);
    setError(null);
  }

  async function handleDelete(id: string) {
    await sessionsRepository.healthLogs.delete(id);
    setConfirmDeleteId(null);
  }

  const latest = summary.weight.latestRecord;

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Weight Tracker (Optional)"
          subtitle="Optional body weight logs, previous comparisons & trend direction"
          icon={<Scale className="size-4" />}
          accentClassName="bg-pastel-pink text-[#5C2941]"
          action={
            <Badge className="rounded-full bg-pastel-pink text-xs font-semibold text-[#5C2941]">
              {latest ? `${latest.value} ${latest.unit}` : "Optional"}
            </Badge>
          }
        />

        <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="weight-value" className="text-xs">
                Weight
              </Label>
              <Input
                id="weight-value"
                type="number"
                step="0.1"
                min="1"
                placeholder="e.g. 64.5"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Unit</Label>
              <div className="flex gap-1.5">
                {(["kg", "lbs"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`h-9 flex-1 rounded-xl text-xs font-medium transition-colors ${
                      unit === u
                        ? "bg-pastel-pink text-[#5C2941] ring-1 ring-[#E2A5C0]"
                        : "bg-muted/70 text-foreground"
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="weight-date" className="text-xs">
                Date
              </Label>
              <Input
                id="weight-date"
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="h-9 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Optional note"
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
              {editingRecord ? "Update Weight" : "Log Weight"}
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
            Weight History
          </p>
          {summary.weight.history.length === 0 ? (
            <EmptyState
              icon={<Scale className="size-4" />}
              title="Weight tracking is optional"
              description="Add an entry anytime to track weight changes and compare previous entries."
            />
          ) : (
            <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
              {summary.weight.history.slice(0, 8).map((item) => (
                <div
                  key={item.record.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/60 bg-background/80 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      {item.record.value} {item.record.unit}{" "}
                      {item.deltaFromPrevious !== null ? (
                        <span className="font-normal text-muted-foreground">
                          ({item.deltaFromPrevious > 0 ? "+" : ""}
                          {item.deltaFromPrevious} {item.record.unit} vs prev)
                        </span>
                      ) : null}{" "}
                      <span className="font-normal text-muted-foreground">
                        · {item.record.date.slice(0, 10)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Edit weight record"
                      onClick={() => startEdit(item.record)}
                      className="size-7 rounded-full"
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    {confirmDeleteId === item.record.id ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => void handleDelete(item.record.id)}
                        className="h-7 rounded-full px-2.5 text-[11px]"
                      >
                        Confirm
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Delete weight record"
                        onClick={() => setConfirmDeleteId(item.record.id)}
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
