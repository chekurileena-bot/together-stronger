import {
  BookOpen,
  CheckSquare,
  Droplets,
  Flame,
  Footprints,
  GraduationCap,
} from "lucide-react";
import { ProgressRing } from "@/components/shared/progress-ring";
import { SectionHeader } from "@/components/shared/section-header";
import { Card, CardContent } from "@/components/ui/card";
import type { DailyProgressMetrics } from "../metrics";

interface DailyProgressCardProps {
  metrics: DailyProgressMetrics;
}

export function DailyProgressCard({ metrics }: DailyProgressCardProps) {
  const items = [
    {
      label: "Habits",
      value: `${metrics.habits.completed}/${metrics.habits.total}`,
      sublabel: "completed",
      percent: metrics.habits.percent,
      icon: <Flame className="size-4 text-[#8D4B2C]" />,
      bg: "bg-pastel-peach/65",
      ring: "text-[#DF9464]",
    },
    {
      label: "Tasks",
      value: `${metrics.tasks.completed}/${metrics.tasks.total}`,
      sublabel: "done today",
      percent: metrics.tasks.percent,
      icon: <CheckSquare className="size-4 text-[#6B2D4A]" />,
      bg: "bg-pastel-pink/65",
      ring: "text-[#DF8EB2]",
    },
    {
      label: "Bible Reading",
      value: `${metrics.bibleReading.minutes}m`,
      sublabel: `${metrics.bibleReading.entries} log(s)`,
      percent: metrics.bibleReading.percent,
      icon: <BookOpen className="size-4 text-[#47386B]" />,
      bg: "bg-pastel-lavender/70",
      ring: "text-[#9C88DF]",
    },
    {
      label: "Study Time",
      value: `${metrics.studyTime.minutes}m`,
      sublabel: `${metrics.studyTime.sessions} session(s)`,
      percent: metrics.studyTime.percent,
      icon: <GraduationCap className="size-4 text-[#264363]" />,
      bg: "bg-pastel-blue/70",
      ring: "text-[#79AEE0]",
    },
    {
      label: "Steps",
      value: metrics.steps.steps.toLocaleString(),
      sublabel:
        metrics.steps.goal > 0
          ? `of ${metrics.steps.goal.toLocaleString()}`
          : "logged today",
      percent: metrics.steps.percent,
      icon: <Footprints className="size-4 text-[#244A3A]" />,
      bg: "bg-pastel-mint/75",
      ring: "text-[#67BA94]",
    },
    {
      label: "Water Intake",
      value: `${metrics.water.milliliters}ml`,
      sublabel:
        metrics.water.goal > 0
          ? `of ${metrics.water.goal}ml`
          : "logged today",
      percent: metrics.water.percent,
      icon: <Droplets className="size-4 text-[#264363]" />,
      bg: "bg-pastel-blue/65",
      ring: "text-[#6FA8DC]",
    },
  ];

  return (
    <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm dark:bg-card/90">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Daily Progress"
          subtitle="Calculated live from your IndexedDB logs for the selected day."
          icon={<Flame className="size-4" />}
          accentClassName="bg-pastel-mint text-[#244A3A]"
        />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {items.map((item) => (
            <div
              key={item.label}
              className="flex flex-col items-center justify-between gap-2.5 rounded-2xl border border-border/60 bg-pastel-cream/65 p-3.5 text-center transition-transform duration-200 hover:-translate-y-0.5 dark:bg-muted/20"
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span
                  className={`inline-flex size-7 items-center justify-center rounded-xl ${item.bg}`}
                >
                  {item.icon}
                </span>
                <span className="text-xs font-semibold text-foreground">
                  {item.label}
                </span>
              </div>

              <ProgressRing
                percent={item.percent}
                size={52}
                strokeWidth={5}
                indicatorClassName={item.ring}
              />

              <div>
                <p className="font-mono text-sm font-semibold text-foreground">
                  {item.value}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {item.sublabel}
                </p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
