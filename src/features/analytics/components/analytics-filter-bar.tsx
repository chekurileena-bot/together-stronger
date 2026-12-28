"use client";

import { Calendar, Filter, Layers, LayoutGrid, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  AnalyticsDatePreset,
  AnalyticsFilters,
  AnalyticsGranularity,
  AnalyticsProfileScope,
  AnalyticsReportCategory,
  ResolvedDateRange,
} from "@/features/analytics/logic";
import { FOCUS_ACTIVITY_TYPES } from "@/features/focus/logic";

interface AnalyticsFilterBarProps {
  filters: AnalyticsFilters;
  range: ResolvedDateRange;
  previousRange: ResolvedDateRange;
  femaleName: string;
  maleName: string;
  onChange: (next: AnalyticsFilters) => void;
}

const DATE_PRESETS: Array<{ value: AnalyticsDatePreset; label: string }> = [
  { value: "today", label: "Today" },
  { value: "last_7_days", label: "Last 7 Days" },
  { value: "last_30_days", label: "Last 30 Days" },
  { value: "this_month", label: "This Month" },
  { value: "previous_month", label: "Previous Month" },
  { value: "custom", label: "Custom Range" },
];

const GRANULARITY_OPTIONS: Array<{ value: AnalyticsGranularity; label: string }> =
  [
    { value: "daily", label: "Daily View" },
    { value: "weekly", label: "Weekly View" },
    { value: "monthly", label: "Monthly View" },
  ];

const ANALYTICS_CATEGORIES: Array<{
  value: AnalyticsReportCategory;
  label: string;
}> = [
  { value: "overview", label: "Overview" },
  { value: "habits", label: "Habits" },
  { value: "bible", label: "Bible Reading" },
  { value: "productivity", label: "Tasks & Assignments" },
  { value: "goals", label: "Goals" },
  { value: "prayers", label: "Prayers" },
  { value: "study", label: "Study & Focus" },
  { value: "wellness", label: "Wellness & Health" },
  { value: "meals_memories", label: "Meals & Memories" },
  { value: "calendar_achievements", label: "Calendar & Achievements" },
];

export function AnalyticsFilterBar({
  filters,
  range,
  previousRange,
  femaleName,
  maleName,
  onChange,
}: AnalyticsFilterBarProps) {
  const granularity = filters.granularity ?? "daily";
  const profileOptions: Array<{
    value: AnalyticsProfileScope;
    label: string;
  }> = [
    { value: "all", label: "All Profiles" },
    { value: "female", label: femaleName },
    { value: "male", label: maleName },
    { value: "shared", label: "Shared / Both" },
  ];

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm backdrop-blur-xs">
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="rounded-full bg-pastel-lavender px-3 py-1 text-xs font-medium text-[#3B3054]">
              <Filter className="mr-1.5 size-3.5" />
              Interactive Filters
            </Badge>
            <Badge
              variant="secondary"
              className="rounded-full bg-pastel-cream px-3 py-1 text-xs text-foreground"
            >
              <Calendar className="mr-1.5 size-3.5" />
              {range.startDate} to {range.endDate} ({range.dayCount}{" "}
              {range.dayCount === 1 ? "day" : "days"})
            </Badge>
            <span className="text-[11px] text-muted-foreground">
              vs {previousRange.startDate} to {previousRange.endDate}
            </span>
          </div>
        </div>

        {/* Date range presets + Chart View Granularity */}
        <div className="grid gap-3 lg:grid-cols-[1.5fr_0.8fr]">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Date Range
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DATE_PRESETS.map((preset) => {
                const active = filters.preset === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...filters,
                        preset: preset.value,
                        customStartDate:
                          preset.value === "custom"
                            ? filters.customStartDate || range.startDate
                            : filters.customStartDate,
                        customEndDate:
                          preset.value === "custom"
                            ? filters.customEndDate || range.endDate
                            : filters.customEndDate,
                      })
                    }
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "bg-[#393746] text-white shadow-xs dark:bg-primary dark:text-primary-foreground"
                        : "bg-muted/70 text-foreground hover:bg-pastel-pink/70",
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <Layers className="size-3.5" />
              Graph View
            </p>
            <div className="flex flex-wrap gap-1.5">
              {GRANULARITY_OPTIONS.map((opt) => {
                const active = granularity === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      onChange({ ...filters, granularity: opt.value })
                    }
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "bg-pastel-mint text-[#1F4A3A] ring-1 ring-[#80C9AA]"
                        : "bg-muted/70 text-foreground hover:bg-pastel-mint/50",
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {filters.preset === "custom" ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-pastel-cream/70 p-3 dark:bg-muted/40">
            <label className="flex items-center gap-2 text-xs font-medium text-foreground">
              <span>From</span>
              <Input
                type="date"
                value={filters.customStartDate || range.startDate}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    preset: "custom",
                    customStartDate: e.target.value,
                  })
                }
                className="h-8 w-auto rounded-xl bg-background text-xs"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-foreground">
              <span>To</span>
              <Input
                type="date"
                value={filters.customEndDate || range.endDate}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    preset: "custom",
                    customEndDate: e.target.value,
                  })
                }
                className="h-8 w-auto rounded-xl bg-background text-xs"
              />
            </label>
          </div>
        ) : null}

        {/* Profile scope & Analytics category */}
        <div className="grid gap-3 lg:grid-cols-[0.9fr_1.6fr]">
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <Users className="size-3.5" />
              Partner / Profile Filter
            </p>
            <div className="flex flex-wrap gap-1.5">
              {profileOptions.map((opt) => {
                const active = filters.profileScope === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      onChange({ ...filters, profileScope: opt.value })
                    }
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "bg-pastel-pink text-[#5C2941] ring-1 ring-[#E2A5C0]"
                        : "bg-muted/70 text-foreground hover:bg-pastel-lavender/60",
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <LayoutGrid className="size-3.5" />
              Analytics Category
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ANALYTICS_CATEGORIES.map((cat) => {
                const active = filters.reportCategory === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() =>
                      onChange({ ...filters, reportCategory: cat.value })
                    }
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "bg-pastel-blue text-[#224568] ring-1 ring-[#9EC4EC]"
                        : "bg-muted/70 text-foreground hover:bg-pastel-blue/50",
                    )}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {filters.reportCategory === "study" ||
        filters.reportCategory === "overview" ? (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Study Activity Filter
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(["All", ...FOCUS_ACTIVITY_TYPES] as const).map((act) => {
                const active = (filters.activityTypeFilter ?? "All") === act;
                return (
                  <button
                    key={act}
                    type="button"
                    onClick={() =>
                      onChange({ ...filters, activityTypeFilter: act })
                    }
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      active
                        ? "bg-pastel-peach text-[#5C3A21] ring-1 ring-[#F0C8AE]"
                        : "bg-muted/70 text-foreground hover:bg-pastel-peach/45",
                    )}
                  >
                    {act}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
