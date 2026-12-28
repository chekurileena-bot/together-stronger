import Link from "next/link";
import { Target } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { GoalRecord } from "@/lib/database/schema";

interface GoalCardProps {
  goals: GoalRecord[];
}

export function GoalCard({ goals }: GoalCardProps) {
  return (
    <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm dark:bg-card/90">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Monthly Goals"
          subtitle="Shared and personal milestones in progress."
          icon={<Target className="size-4" />}
          accentClassName="bg-pastel-mint text-[#244A3A]"
          action={
            <Link
              href="/goals"
              className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
            >
              All goals
            </Link>
          }
        />

        {goals.length === 0 ? (
          <EmptyState
            icon={<Target className="size-5" />}
            accentClassName="bg-pastel-mint text-[#244A3A]"
            title="No monthly goals added yet"
            description="Track monthly targets across faith, study, wellness, and savings."
            action={
              <Link
                href="/goals"
                className="inline-flex h-8 items-center justify-center rounded-xl bg-pastel-mint px-3.5 text-xs font-semibold text-[#244A3A] hover:opacity-90"
              >
                Explore Monthly Goals
              </Link>
            }
          />
        ) : (
          <ul className="space-y-3">
            {goals.slice(0, 4).map((goal) => (
              <li
                key={goal.id}
                className="space-y-2 rounded-2xl border border-border/60 bg-pastel-cream/65 p-3.5 dark:bg-muted/20"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {goal.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {goal.currentValue}/{goal.targetValue} {goal.unit} · Due{" "}
                      {goal.targetDate}
                    </p>
                  </div>
                  <Badge className="shrink-0 rounded-full bg-pastel-mint text-[#244A3A]">
                    {goal.category}
                  </Badge>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-border/60">
                    <div
                      className="h-full rounded-full bg-[#67BA94] transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.max(0, goal.progressPercent))}%`,
                      }}
                    />
                  </div>
                  <span className="font-mono text-xs font-semibold text-foreground">
                    {goal.progressPercent}%
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
