"use client";

import { CheckCircle2, Flame, ListChecks, UserCheck } from "lucide-react";
import { ProgressRing } from "@/components/shared/progress-ring";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ProfileId } from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import type { ProfileDashboardSummary } from "../metrics";

interface ProfileCardProps {
  summary: ProfileDashboardSummary;
  isActive: boolean;
  onSelectProfile: (id: ProfileId) => void;
}

export function ProfileCard({
  summary,
  isActive,
  onSelectProfile,
}: ProfileCardProps) {
  const { profile } = summary;
  const isFemale = profile.id === "female";

  return (
    <Card
      className={cn(
        "rounded-3xl border bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm transition-all duration-300 dark:bg-card/90",
        isActive
          ? isFemale
            ? "border-pastel-pink ring-2 ring-pastel-pink/80"
            : "border-pastel-blue ring-2 ring-pastel-blue/80"
          : "border-border/70 hover:-translate-y-0.5",
      )}
    >
      <CardContent className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "inline-flex size-12 items-center justify-center rounded-2xl font-heading text-lg font-semibold shadow-xs",
                isFemale
                  ? "bg-pastel-pink text-[#4D2D3D]"
                  : "bg-pastel-blue text-[#263F59]",
              )}
            >
              {profile.displayName.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading text-lg font-semibold text-foreground">
                  {profile.displayName}
                </h3>
                <Badge
                  className={cn(
                    "rounded-full text-[11px]",
                    isFemale
                      ? "bg-pastel-pink/80 text-[#4D2D3D]"
                      : "bg-pastel-blue/80 text-[#263F59]",
                  )}
                >
                  {isFemale ? "Female" : "Male"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {isActive ? "Active local profile" : "Local partner profile"}
              </p>
            </div>
          </div>

          <ProgressRing
            percent={summary.dailyCompletionPercent}
            size={54}
            strokeWidth={5}
            indicatorClassName={
              isFemale ? "text-[#D9789F]" : "text-[#6BA0D6]"
            }
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-2xl bg-pastel-cream/85 p-2.5 dark:bg-muted/25">
            <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
              <CheckCircle2 className="size-3 text-primary" />
              Habits
            </p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
              {summary.habitsCompletedToday}/{summary.totalActiveHabits}
            </p>
          </div>

          <div className="rounded-2xl bg-pastel-cream/85 p-2.5 dark:bg-muted/25">
            <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
              <Flame className="size-3 text-[#C96B4B]" />
              Streak
            </p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
              {summary.currentStreak}d
            </p>
          </div>

          <div className="rounded-2xl bg-pastel-cream/85 p-2.5 dark:bg-muted/25">
            <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
              <ListChecks className="size-3 text-primary" />
              Tasks
            </p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-foreground">
              {summary.tasksCompletedToday}/{summary.totalTasksToday}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-xs text-muted-foreground">
            Daily completion: <strong>{summary.dailyCompletionPercent}%</strong>
          </span>
          <Button
            type="button"
            size="sm"
            variant={isActive ? "secondary" : "outline"}
            onClick={() => onSelectProfile(profile.id)}
            disabled={isActive}
            className="h-8 rounded-xl text-xs"
          >
            {isActive ? (
              <>
                <UserCheck className="mr-1.5 size-3.5" />
                Active
              </>
            ) : (
              "Switch to profile"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
