"use client";

import { useState } from "react";
import { CheckCircle2, Pencil, Target } from "lucide-react";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  formatDurationReadable,
  type DailyFocusGoalProgress,
  type FocusPeriodSummary,
} from "@/features/focus/logic";
import { setDailyFocusGoalMinutes } from "@/lib/storage/local-storage";

interface DailyGoalCardProps {
  goalProgress: DailyFocusGoalProgress;
  periodSummary: FocusPeriodSummary;
}

const GOAL_PRESETS = [
  { label: "1h (60m)", minutes: 60 },
  { label: "2h (120m)", minutes: 120 },
  { label: "3h (180m)", minutes: 180 },
  { label: "4h (240m)", minutes: 240 },
] as const;

export function DailyGoalCard({
  goalProgress,
  periodSummary,
}: DailyGoalCardProps) {
  const [editing, setEditing] = useState(false);
  const [goalInput, setGoalInput] = useState(String(goalProgress.goalMinutes));

  function handleSaveGoal(e: React.FormEvent) {
    e.preventDefault();
    const mins = Number(goalInput);
    if (!Number.isFinite(mins) || mins < 10) return;
    setDailyFocusGoalMinutes(mins);
    setEditing(false);
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Daily Study Goal &amp; Summary"
          subtitle="Calculated strictly from actual saved focus sessions"
          icon={<Target className="size-4" />}
          accentClassName="bg-pastel-blue text-[#224568]"
          action={
            <div className="flex items-center gap-2">
              <Badge
                className={
                  goalProgress.goalCompleted
                    ? "rounded-full bg-pastel-mint text-xs font-semibold text-[#1F4A3A]"
                    : "rounded-full bg-pastel-cream text-xs font-semibold text-foreground"
                }
              >
                {goalProgress.goalCompleted ? (
                  <>
                    <CheckCircle2 className="mr-1 size-3.5" />
                    Goal Reached
                  </>
                ) : (
                  `${goalProgress.progressPercent}%`
                )}
              </Badge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setGoalInput(String(goalProgress.goalMinutes));
                  setEditing((e) => !e);
                }}
                className="h-8 rounded-full text-xs"
              >
                <Pencil className="mr-1 size-3" />
                Edit Goal
              </Button>
            </div>
          }
        />

        {editing ? (
          <form
            onSubmit={handleSaveGoal}
            className="space-y-2.5 rounded-2xl bg-pastel-cream/75 p-3.5 dark:bg-muted/40"
          >
            <div className="flex flex-wrap gap-1.5">
              {GOAL_PRESETS.map((p) => (
                <button
                  key={p.minutes}
                  type="button"
                  onClick={() => {
                    setGoalInput(String(p.minutes));
                    setDailyFocusGoalMinutes(p.minutes);
                    setEditing(false);
                  }}
                  className="rounded-full bg-white px-3 py-1 text-xs font-medium text-foreground shadow-2xs hover:bg-pastel-blue/50 dark:bg-card"
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="number"
                min={10}
                max={720}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                aria-label="Daily focus goal in minutes"
                className="h-8 w-28 rounded-xl bg-background text-xs"
              />
              <span className="text-xs text-muted-foreground">minutes/day</span>
              <Button type="submit" size="sm" className="h-8 rounded-full text-xs">
                Save Goal
              </Button>
            </div>
          </form>
        ) : null}

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              Completed today:{" "}
              <strong className="text-foreground">
                {formatDurationReadable(goalProgress.completedSecondsToday)}
              </strong>{" "}
              ({goalProgress.sessionsCompletedToday} session(s))
            </span>
            <span className="text-muted-foreground">
              Remaining:{" "}
              <strong className="text-foreground">
                {goalProgress.remainingMinutes}m
              </strong>{" "}
              / {goalProgress.goalMinutes}m goal
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-muted/80">
            <div
              className="h-full rounded-full bg-[#6CA6DF] transition-all duration-300"
              style={{ width: `${goalProgress.progressPercent}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
          <div className="rounded-2xl bg-pastel-blue/40 p-3 dark:bg-muted/40">
            <p className="text-muted-foreground">Today</p>
            <p className="mt-0.5 font-heading text-lg font-bold">
              {formatDurationReadable(periodSummary.dailySeconds)}
            </p>
          </div>
          <div className="rounded-2xl bg-pastel-lavender/45 p-3 dark:bg-muted/40">
            <p className="text-muted-foreground">Last 7 Days</p>
            <p className="mt-0.5 font-heading text-lg font-bold">
              {formatDurationReadable(periodSummary.weeklySeconds)}
            </p>
          </div>
          <div className="rounded-2xl bg-pastel-mint/45 p-3 dark:bg-muted/40">
            <p className="text-muted-foreground">This Month</p>
            <p className="mt-0.5 font-heading text-lg font-bold">
              {formatDurationReadable(periodSummary.monthlySeconds)}
            </p>
          </div>
          <div className="rounded-2xl bg-pastel-peach/45 p-3 dark:bg-muted/40">
            <p className="text-muted-foreground">Total Hours</p>
            <p className="mt-0.5 font-heading text-lg font-bold">
              {periodSummary.totalHours}h
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
