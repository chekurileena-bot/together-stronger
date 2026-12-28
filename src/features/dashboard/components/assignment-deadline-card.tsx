import Link from "next/link";
import { Clock, GraduationCap } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getDeadlineCountdown } from "@/features/assignments/logic";
import type { AssignmentRecord } from "@/lib/database/schema";
import { cn } from "@/lib/utils";

interface AssignmentDeadlineCardProps {
  assignments: AssignmentRecord[];
  todayIso: string;
}

export function AssignmentDeadlineCard({
  assignments,
  todayIso,
}: AssignmentDeadlineCardProps) {
  return (
    <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm dark:bg-card/90">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Assignment Deadlines"
          subtitle="Upcoming and overdue coursework from IndexedDB."
          icon={<GraduationCap className="size-4" />}
          accentClassName="bg-pastel-blue text-[#263F59]"
          action={
            <Link
              href="/assignments"
              className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
            >
              Open tracker
            </Link>
          }
        />

        {assignments.length === 0 ? (
          <EmptyState
            icon={<GraduationCap className="size-5" />}
            accentClassName="bg-pastel-blue text-[#263F59]"
            title="No pending assignment deadlines"
            description="Add academic coursework in Assignments to see live countdowns on your dashboard."
            action={
              <Link
                href="/assignments"
                className="inline-flex h-8 items-center justify-center rounded-xl bg-pastel-blue px-3.5 text-xs font-semibold text-[#263F59] hover:opacity-90"
              >
                Add Assignment
              </Link>
            }
          />
        ) : (
          <ul className="space-y-2.5">
            {assignments.slice(0, 4).map((item) => {
              const countdown = getDeadlineCountdown(
                item.dueDate,
                item.status,
                todayIso,
              );
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-pastel-cream/65 p-3 dark:bg-muted/20"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {item.course} · Due {item.dueDate}
                    </p>
                  </div>
                  <Badge
                    className={cn(
                      "shrink-0 rounded-full text-[11px]",
                      countdown.tone === "overdue"
                        ? "bg-[#F4C4CF] text-[#6B1D2F]"
                        : countdown.tone === "urgent"
                          ? "bg-pastel-peach text-[#543824]"
                          : "bg-pastel-blue text-[#263F59]",
                    )}
                  >
                    <Clock className="mr-1 size-3" />
                    {countdown.label}
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
