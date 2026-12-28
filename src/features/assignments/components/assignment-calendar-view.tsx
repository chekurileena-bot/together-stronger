"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { AssignmentRecord } from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import {
  getAssignmentEffectiveStatus,
  groupAssignmentsByDueDate,
} from "../logic";

interface AssignmentCalendarViewProps {
  assignments: AssignmentRecord[];
  todayIso: string;
}

function shiftMonth(monthIso: string, delta: number): string {
  const [y, m] = monthIso.split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export function AssignmentCalendarView({
  assignments,
  todayIso,
}: AssignmentCalendarViewProps) {
  const [monthIso, setMonthIso] = useState(todayIso.slice(0, 7));

  const [year, month] = monthIso.split("-").map(Number);
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const grouped = groupAssignmentsByDueDate(assignments, monthIso);

  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] dark:bg-card/90">
      <CardContent className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-lg font-semibold text-foreground">
            {monthLabel}
          </h3>
          <div className="flex items-center gap-1 rounded-2xl border border-border bg-white/80 p-1 dark:bg-card">
            <button
              type="button"
              onClick={() => setMonthIso((m) => shiftMonth(m, -1))}
              aria-label="Previous month"
              className="inline-flex size-8 items-center justify-center rounded-xl hover:bg-pastel-cream"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setMonthIso(todayIso.slice(0, 7))}
              className="px-2 text-xs font-medium"
            >
              Current
            </button>
            <button
              type="button"
              onClick={() => setMonthIso((m) => shiftMonth(m, 1))}
              aria-label="Next month"
              className="inline-flex size-8 items-center justify-center rounded-xl hover:bg-pastel-cream"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-muted-foreground">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((day, idx) => {
            if (!day) {
              return <div key={`empty-${idx}`} className="min-h-16 sm:min-h-20" />;
            }

            const dateIso = `${monthIso}-${String(day).padStart(2, "0")}`;
            const dayItems = grouped[dateIso] ?? [];
            const isToday = dateIso === todayIso;

            return (
              <div
                key={dateIso}
                className={cn(
                  "flex min-h-16 flex-col gap-1 rounded-2xl border p-1.5 sm:min-h-20 sm:p-2",
                  isToday
                    ? "border-primary bg-pastel-lavender/45"
                    : "border-border/60 bg-pastel-cream/55 dark:bg-muted/15",
                )}
              >
                <span className="font-mono text-[11px] font-semibold text-foreground">
                  {day}
                </span>
                <div className="space-y-1 overflow-hidden">
                  {dayItems.slice(0, 2).map((item) => {
                    const eff = getAssignmentEffectiveStatus(item, todayIso);
                    return (
                      <Badge
                        key={item.id}
                        className={cn(
                          "block w-full truncate rounded-lg px-1.5 py-0.5 text-left text-[10px]",
                          eff === "overdue"
                            ? "bg-[#F4C4CF] text-[#6B1D2F]"
                            : eff === "submitted"
                              ? "bg-pastel-mint text-[#244A3A]"
                              : "bg-pastel-blue text-[#263F59]",
                        )}
                        title={`${item.course}: ${item.title}`}
                      >
                        {item.title}
                      </Badge>
                    );
                  })}
                  {dayItems.length > 2 ? (
                    <span className="block text-[10px] text-muted-foreground">
                      +{dayItems.length - 2} more
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
