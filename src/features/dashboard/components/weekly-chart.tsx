"use client";

import Link from "next/link";
import { BarChart3 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Card, CardContent } from "@/components/ui/card";
import { useMounted } from "@/hooks/use-mounted";
import type { WeeklyHabitPoint } from "../metrics";

interface WeeklyChartProps {
  data: WeeklyHabitPoint[];
  femaleName: string;
  maleName: string;
}

export function WeeklyChart({
  data,
  femaleName,
  maleName,
}: WeeklyChartProps) {
  const mounted = useMounted();
  const hasAnyLogs = data.some((point) => point.total > 0);

  return (
    <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm dark:bg-card/90">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Weekly Analytics"
          subtitle="7-day habit completions across both profiles."
          icon={<BarChart3 className="size-4" />}
          accentClassName="bg-pastel-blue text-[#263F59]"
          action={
            <Link
              href="/analytics"
              className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
            >
              Full analytics
            </Link>
          }
        />

        {!hasAnyLogs ? (
          <EmptyState
            icon={<BarChart3 className="size-5" />}
            accentClassName="bg-pastel-blue text-[#263F59]"
            title="No habit logs recorded this week"
            description="Complete habits on the dashboard or Habit Tracker to visualize your 7-day progress chart."
          />
        ) : !mounted ? (
          <div className="h-60 w-full animate-pulse rounded-2xl bg-pastel-blue/25" />
        ) : (
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#EADFD7"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: "#6E616D" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#6E616D" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "16px",
                    border: "1px solid #EADFD7",
                    backgroundColor: "#FFFCF6",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="female"
                  name={femaleName}
                  stackId="habits"
                  fill="#E9A8C2"
                  radius={[0, 0, 6, 6]}
                />
                <Bar
                  dataKey="male"
                  name={maleName}
                  stackId="habits"
                  fill="#9EC4EC"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
