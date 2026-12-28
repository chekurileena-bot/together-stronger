"use client";

import { useMemo, useSyncExternalStore } from "react";
import { Timer } from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { LoadingState } from "@/components/shared/loading-state";
import { SectionHeader } from "@/components/shared/section-header";
import {
  computeDailyFocusGoalProgress,
  computeFocusPeriodSummary,
  DEFAULT_DAILY_FOCUS_GOAL_MINUTES,
  getFocusLocalDateIso,
  resolveSessionStatus,
} from "@/features/focus/logic";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { getDatabase } from "@/lib/database/db";
import type {
  FocusSessionRecord,
  ProfileRecord,
} from "@/lib/database/schema";
import { DailyGoalCard } from "./daily-goal-card";
import { FocusTimerCard } from "./focus-timer-card";
import { SessionHistoryCard } from "./session-history-card";

function subscribeNoop() {
  return () => {};
}

interface FocusRawData {
  profiles: ProfileRecord[];
  sessions: FocusSessionRecord[];
}

const EMPTY_DATA: FocusRawData = {
  profiles: [],
  sessions: [],
};

export function FocusTimerWorkspace() {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;
  const clientToday = useSyncExternalStore(
    subscribeNoop,
    () => getFocusLocalDateIso(),
    () => "",
  );
  const todayIso = clientToday || "2026-12-26";

  const liveState = useLiveQuery<FocusRawData>(
    async () => {
      const db = getDatabase();
      const [profiles, sessions] = await Promise.all([
        db.profiles.toArray(),
        db.focusSessions.toArray(),
      ]);
      return { profiles, sessions };
    },
    [],
    EMPTY_DATA,
  );

  const femaleName =
    liveState.data.profiles.find((p) => p.id === "female")?.displayName ??
    settings.profiles.female.displayName;
  const maleName =
    liveState.data.profiles.find((p) => p.id === "male")?.displayName ??
    settings.profiles.male.displayName;

  const activeSession = useMemo(
    () =>
      liveState.data.sessions.find((s) => {
        const st = resolveSessionStatus(s);
        return st === "running" || st === "paused";
      }) ?? null,
    [liveState.data.sessions],
  );

  const goalMinutes =
    settings.dailyFocusGoalMinutes ?? DEFAULT_DAILY_FOCUS_GOAL_MINUTES;

  const goalProgress = useMemo(
    () =>
      computeDailyFocusGoalProgress(
        liveState.data.sessions,
        todayIso,
        goalMinutes,
        activeProfileId,
      ),
    [liveState.data.sessions, todayIso, goalMinutes, activeProfileId],
  );

  const periodSummary = useMemo(
    () =>
      computeFocusPeriodSummary(
        liveState.data.sessions,
        todayIso,
        activeProfileId,
      ),
    [liveState.data.sessions, todayIso, activeProfileId],
  );

  return (
    <PlannerShell selectedDate={todayIso}>
      <div className="space-y-6">
        <SectionHeader
          title="Study &amp; Focus Timer"
          subtitle="Timestamp-accurate study timer, daily focus goals, and complete session history in IndexedDB"
          icon={<Timer className="size-4" />}
          accentClassName="bg-pastel-peach text-[#5C3A21]"
        />

        {liveState.error ? (
          <div className="rounded-3xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
            {liveState.error}
          </div>
        ) : null}

        {liveState.isLoading ? (
          <div className="space-y-4">
            <LoadingState variant="card" />
            <LoadingState variant="list" />
          </div>
        ) : (
          <>
            <FocusTimerCard
              activeSession={activeSession}
              activeProfileId={activeProfileId}
              femaleName={femaleName}
              maleName={maleName}
            />

            <DailyGoalCard
              goalProgress={goalProgress}
              periodSummary={periodSummary}
            />

            <SessionHistoryCard
              sessions={liveState.data.sessions}
              todayIso={todayIso}
              activeProfileId={activeProfileId}
              femaleName={femaleName}
              maleName={maleName}
            />
          </>
        )}
      </div>
    </PlannerShell>
  );
}
