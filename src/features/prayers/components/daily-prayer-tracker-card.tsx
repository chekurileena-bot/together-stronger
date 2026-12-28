"use client";

import { useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  RotateCcw,
  Save,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { prayersRepository } from "@/lib/database/repositories/prayers.repository";
import type { ProfileId } from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import {
  shiftPrayerDateIso,
  type DailyPrayerTrackerStats,
} from "../logic";

interface DailyPrayerTrackerCardProps {
  selectedDate: string;
  todayIso: string;
  activeProfileId: ProfileId;
  activeProfileName: string;
  stats: DailyPrayerTrackerStats;
  onChangeDate: (dateIso: string) => void;
}

export function DailyPrayerTrackerCard({
  selectedDate,
  todayIso,
  activeProfileId,
  activeProfileName,
  stats,
  onChangeDate,
}: DailyPrayerTrackerCardProps) {
  const [durationDraft, setDurationDraft] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const effectiveMinutes =
    durationDraft ??
    String(stats.selectedDayLog?.durationMinutes ?? 10);
  const effectiveNotes =
    noteDraft ?? (stats.selectedDayLog?.notes ?? "");

  async function handleToggleComplete() {
    setSaving(true);
    try {
      const nextCompleted = !stats.completedOnSelectedDate;
      await prayersRepository.setDailyPrayerLog(selectedDate, nextCompleted, {
        profileId: activeProfileId,
        scopeKey: "daily",
        durationMinutes: Math.max(0, Number(effectiveMinutes) || 0),
        notes: effectiveNotes.trim(),
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCorrection() {
    setSaving(true);
    try {
      await prayersRepository.setDailyPrayerLog(
        selectedDate,
        stats.completedOnSelectedDate,
        {
          profileId: activeProfileId,
          scopeKey: "daily",
          durationMinutes: Math.max(0, Number(effectiveMinutes) || 0),
          notes: effectiveNotes.trim(),
        },
      );
      setDurationDraft(null);
      setNoteDraft(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-gradient-to-br from-pastel-lavender/45 via-white/95 to-pastel-mint/45 shadow-[var(--shadow-card)] dark:from-card dark:to-secondary/20">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Daily Prayer Tracker
              </h2>
              <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
                {activeProfileName}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Check in daily, log prayer minutes, or correct previous days
              without duplicates.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setDurationDraft(null);
                setNoteDraft(null);
                onChangeDate(shiftPrayerDateIso(selectedDate, -1));
              }}
              aria-label="Previous prayer day"
              className="rounded-xl"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Input
              type="date"
              aria-label="Select prayer tracker date"
              value={selectedDate}
              onChange={(e) => {
                setDurationDraft(null);
                setNoteDraft(null);
                onChangeDate(e.target.value);
              }}
              className="h-9 w-36 rounded-xl bg-white/90 text-xs dark:bg-card"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setDurationDraft(null);
                setNoteDraft(null);
                onChangeDate(todayIso);
              }}
              className="rounded-xl text-xs"
            >
              Today
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setDurationDraft(null);
                setNoteDraft(null);
                onChangeDate(shiftPrayerDateIso(selectedDate, 1));
              }}
              aria-label="Next prayer day"
              className="rounded-xl"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>

        {/* Daily Check-in + Weekly/Monthly stats */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded-2xl border border-border/60 bg-white/85 p-4 dark:bg-card/80 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleToggleComplete()}
                  className={cn(
                    "rounded-2xl text-xs font-semibold",
                    stats.completedOnSelectedDate
                      ? "bg-pastel-mint text-[#1D4E3B] hover:bg-pastel-mint/90"
                      : "bg-pastel-lavender text-[#3B3054] hover:bg-pastel-lavender/90",
                  )}
                >
                  {stats.completedOnSelectedDate ? (
                    <>
                      <RotateCcw className="mr-1.5 size-3.5" />
                      Prayed on {selectedDate} (Reopen)
                    </>
                  ) : (
                    <>
                      <Check className="mr-1.5 size-3.5" />
                      Mark Prayer Completed
                    </>
                  )}
                </Button>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <label
                  htmlFor="prayer-log-minutes"
                  className="text-muted-foreground"
                >
                  Minutes:
                </label>
                <Input
                  id="prayer-log-minutes"
                  type="number"
                  min={0}
                  value={effectiveMinutes}
                  onChange={(e) => setDurationDraft(e.target.value)}
                  className="h-8 w-20 rounded-xl bg-white/90 text-xs dark:bg-background"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                aria-label="Daily prayer note"
                value={effectiveNotes}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Optional daily prayer note or reflection..."
                className="h-9 flex-1 rounded-xl bg-white/90 text-xs dark:bg-background"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={() => void handleSaveCorrection()}
                className="rounded-xl text-xs"
              >
                <Save className="mr-1.5 size-3.5" />
                Save Log Details
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:col-span-5">
            <div className="rounded-2xl bg-pastel-mint/65 p-3">
              <p className="text-[11px] text-[#1D4E3B]">Weekly Prayer Rate</p>
              <p className="mt-1 font-heading text-xl font-semibold text-[#1D4E3B]">
                {stats.weeklyPercent}%
              </p>
              <p className="text-[11px] text-[#1D4E3B]/80">
                {stats.weeklyCompleted}/{stats.weeklyTotal} days
              </p>
            </div>

            <div className="rounded-2xl bg-pastel-blue/65 p-3">
              <p className="text-[11px] text-[#1F3A5F]">Monthly Prayer Rate</p>
              <p className="mt-1 font-heading text-xl font-semibold text-[#1F3A5F]">
                {stats.monthlyPercent}%
              </p>
              <p className="text-[11px] text-[#1F3A5F]/80">
                {stats.monthlyCompleted}/{stats.monthlyTotal} days
              </p>
            </div>

            <div className="rounded-2xl bg-pastel-pink/65 p-3">
              <p className="text-[11px] text-[#6B2532]">Current Streak</p>
              <p className="mt-1 flex items-center gap-1 font-heading text-xl font-semibold text-[#6B2532]">
                <Flame className="size-4" />
                {stats.currentStreak}d
              </p>
            </div>

            <div className="rounded-2xl bg-pastel-peach/65 p-3">
              <p className="text-[11px] text-[#6B3B1E]">Longest Streak</p>
              <p className="mt-1 flex items-center gap-1 font-heading text-xl font-semibold text-[#6B3B1E]">
                <Trophy className="size-4" />
                {stats.longestStreak}d
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
