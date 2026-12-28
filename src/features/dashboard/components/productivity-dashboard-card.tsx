"use client";

import Link from "next/link";
import { ArrowRight, Pause, Play, Square, Timer } from "lucide-react";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  computeSessionElapsedSeconds,
  formatDurationReadable,
  formatSecondsToHhMmSs,
  resolveActivityType,
  resolveSessionStatus,
  type DailyFocusGoalProgress,
} from "@/features/focus/logic";
import { useLiveElapsedSeconds } from "@/features/focus/use-live-elapsed";
import { sessionsRepository } from "@/lib/database/repositories/sessions.repository";
import type { FocusSessionRecord, ProfileId } from "@/lib/database/schema";

interface ProductivityDashboardCardProps {
  activeSession: FocusSessionRecord | null;
  recentSessions: FocusSessionRecord[];
  goalProgress: DailyFocusGoalProgress;
  activeProfileId: ProfileId;
}

export function ProductivityDashboardCard({
  activeSession,
  recentSessions,
  goalProgress,
  activeProfileId,
}: ProductivityDashboardCardProps) {
  const liveElapsed = useLiveElapsedSeconds(activeSession);
  const activeStatus = activeSession
    ? resolveSessionStatus(activeSession)
    : null;

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-4 p-5 sm:p-6">
        <SectionHeader
          title="Productivity Overview"
          subtitle="Today's focus time, daily study goal, active timer &amp; recent sessions"
          icon={<Timer className="size-4" />}
          accentClassName="bg-pastel-peach text-[#5C3A21]"
          action={
            <div className="flex flex-wrap items-center gap-2">
              {activeSession && activeStatus === "paused" ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    void sessionsRepository.resumeFocusSession(
                      activeSession.id,
                      new Date().toISOString(),
                      activeProfileId,
                    )
                  }
                  className="h-8 rounded-full bg-pastel-mint px-3.5 text-xs font-semibold text-[#1F4A3A] hover:bg-pastel-mint/90"
                >
                  <Play className="mr-1.5 size-3.5" />
                  Resume Session
                </Button>
              ) : null}
              <Link
                href="/focus-timer"
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#393746] px-3.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-90 dark:bg-primary dark:text-primary-foreground"
              >
                {activeSession ? "Open Timer" : "Start Study"}
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          }
        />

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Today's Focus Goal + Active Session */}
          <div className="space-y-3 rounded-2xl border border-border/60 bg-pastel-cream/70 p-4 dark:bg-card/60">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted-foreground">
                Today&apos;s Focus Time &amp; Daily Study Goal
              </span>
              <Badge
                className={
                  goalProgress.goalCompleted
                    ? "rounded-full bg-pastel-mint text-[11px] font-semibold text-[#1F4A3A]"
                    : "rounded-full bg-pastel-lavender text-[11px] font-semibold text-[#3B3054]"
                }
              >
                {goalProgress.progressPercent}% of {goalProgress.goalMinutes}m
              </Badge>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <p className="font-heading text-2xl font-bold text-foreground">
                {formatDurationReadable(goalProgress.completedSecondsToday)}
              </p>
              <p className="text-xs text-muted-foreground">
                {goalProgress.remainingMinutes}m remaining
              </p>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-muted">
              <div
                className="h-full rounded-full bg-[#6CA6DF] transition-all duration-300"
                style={{ width: `${goalProgress.progressPercent}%` }}
              />
            </div>

            {activeSession ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/60 bg-white/85 p-3 text-xs dark:bg-muted/40">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Badge className="rounded-full bg-pastel-mint text-[10px] text-[#1F4A3A]">
                      {activeStatus === "running" ? "Running" : "Paused"}
                    </Badge>
                    <Badge variant="secondary" className="rounded-full text-[10px]">
                      {resolveActivityType(activeSession)}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate font-semibold text-foreground">
                    {activeSession.title || activeSession.subject}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold tabular-nums">
                    {formatSecondsToHhMmSs(liveElapsed)}
                  </span>
                  {activeStatus === "running" ? (
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      aria-label="Pause active session"
                      onClick={() =>
                        void sessionsRepository.pauseFocusSession(
                          activeSession.id,
                          new Date().toISOString(),
                          activeProfileId,
                        )
                      }
                      className="size-7 rounded-full"
                    >
                      <Pause className="size-3.5" />
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="icon"
                    aria-label="Stop and save active session"
                    onClick={() =>
                      void sessionsRepository.stopAndSaveFocusSession(
                        activeSession.id,
                        new Date().toISOString(),
                        activeProfileId,
                      )
                    }
                    className="size-7 rounded-full bg-[#393746] text-white dark:bg-primary dark:text-primary-foreground"
                  >
                    <Square className="size-3" />
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No session currently running. Click <strong>Start Study</strong>{" "}
                to begin a timestamped focus block.
              </p>
            )}
          </div>

          {/* Recent Completed Sessions */}
          <div className="space-y-2.5 rounded-2xl border border-border/60 bg-pastel-blue/30 p-4 dark:bg-card/60">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                Recent Completed Sessions
              </span>
              <span className="text-[11px] text-muted-foreground">
                {goalProgress.sessionsCompletedToday} completed today
              </span>
            </div>

            {recentSessions.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No completed focus sessions yet. Completed sessions will appear
                here automatically.
              </p>
            ) : (
              <div className="space-y-2">
                {recentSessions.slice(0, 3).map((s) => {
                  const secs = computeSessionElapsedSeconds(s);
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white/85 px-3 py-2 text-xs dark:bg-muted/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {s.title || s.subject}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {resolveActivityType(s)} · {s.date.slice(0, 10)}
                        </p>
                      </div>
                      <Badge className="shrink-0 rounded-full bg-pastel-mint text-[11px] font-semibold text-[#1F4A3A]">
                        {formatDurationReadable(secs)}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
