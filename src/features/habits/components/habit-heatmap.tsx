"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type {
  HabitLogRecord,
  HabitRecord,
  ProfileId,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import { buildHabitHeatmapDays } from "../logic";

interface HabitHeatmapProps {
  habit: HabitRecord;
  logs: HabitLogRecord[];
  todayIso: string;
  profileId: ProfileId;
}

function shiftMonth(monthIso: string, delta: number): string {
  const [y, m] = monthIso.split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export function HabitHeatmap({
  habit,
  logs,
  todayIso,
  profileId,
}: HabitHeatmapProps) {
  const [monthIso, setMonthIso] = useState(todayIso.slice(0, 7));

  const [y, m] = monthIso.split("-").map(Number);
  const firstWeekday = new Date(y || 2026, (m || 1) - 1, 1).getDay();
  const days = buildHabitHeatmapDays(habit, logs, monthIso, todayIso, profileId);

  const monthLabel = new Date(y || 2026, (m || 1) - 1, 1).toLocaleDateString(
    undefined,
    { month: "long", year: "numeric" },
  );

  const habitHistory = logs
    .filter(
      (l) => l.habitId === habit.id && l.completed && l.createdBy === profileId,
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);

  return (
    <div className="space-y-4 rounded-2xl border border-border/70 bg-pastel-cream/65 p-3.5 dark:bg-muted/20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-foreground">
          Calendar Heatmap · {monthLabel}
        </p>

        <div className="flex items-center gap-1 rounded-xl border border-border bg-white/80 p-0.5 dark:bg-card">
          <button
            type="button"
            onClick={() => setMonthIso((prev) => shiftMonth(prev, -1))}
            aria-label="Previous heatmap month"
            className="inline-flex size-6 items-center justify-center rounded-lg hover:bg-pastel-cream"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setMonthIso(todayIso.slice(0, 7))}
            className="px-2 text-[11px] font-medium"
          >
            Current
          </button>
          <button
            type="button"
            onClick={() => setMonthIso((prev) => shiftMonth(prev, 1))}
            aria-label="Next heatmap month"
            className="inline-flex size-6 items-center justify-center rounded-lg hover:bg-pastel-cream"
          >
            <ChevronRight className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-muted-foreground">
        {["S", "M", "T", "W", "T", "F", "S"].map((label, idx) => (
          <div key={`${label}-${idx}`}>{label}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: firstWeekday }).map((_, i) => (
          <div key={`pad-${i}`} className="h-7" />
        ))}
        {days.map((day) => (
          <div
            key={day.date}
            title={`${day.date}: ${day.status}${day.note ? ` — ${day.note}` : ""}`}
            className={cn(
              "flex h-7 items-center justify-center rounded-lg font-mono text-[11px] font-medium transition-colors",
              day.status === "completed" &&
                "bg-pastel-mint font-semibold text-[#244A3A] ring-1 ring-[#9AD4BA]",
              day.status === "missed" &&
                "bg-pastel-pink/75 text-[#6B2532]",
              day.status === "upcoming" &&
                "border border-dashed border-[#B9A7EA] bg-white/70 text-muted-foreground dark:bg-card",
              day.status === "unscheduled" &&
                "bg-white/40 text-muted-foreground/50 dark:bg-card/30",
            )}
          >
            {day.dayNumber}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="size-3 rounded bg-pastel-mint ring-1 ring-[#9AD4BA]" />
          Completed
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-3 rounded bg-pastel-pink/75" />
          Missed
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-3 rounded border border-dashed border-[#B9A7EA] bg-white" />
          Upcoming
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-3 rounded bg-white/50 ring-1 ring-border/60" />
          Unscheduled
        </span>
      </div>

      {/* Consistency History */}
      <div className="space-y-1.5 border-t border-border/60 pt-3">
        <p className="text-[11px] font-semibold text-foreground">
          Recent Consistency History
        </p>
        {habitHistory.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">
            No completion logs recorded for this profile yet.
          </p>
        ) : (
          <ul className="space-y-1">
            {habitHistory.map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground"
              >
                <span className="font-mono text-foreground">{log.date}</span>
                <span className="truncate">
                  {log.notes ? log.notes : "Completed"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
