"use client";

import { useState, useSyncExternalStore } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  Search,
  Trophy,
} from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getLocalDateIso, shiftIsoDate } from "@/features/dashboard/metrics";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { habitsRepository } from "@/lib/database/repositories/habits.repository";
import type {
  HabitFrequency,
  HabitLogRecord,
  HabitRecord,
  ProfileId,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import {
  calculateHabitStreaks,
  HABIT_CATEGORIES,
  isHabitRelevantToProfile,
  isHabitScheduledOnDate,
} from "../logic";
import { HabitFormDialog } from "./habit-form-dialog";
import { HabitTrackerCard } from "./habit-tracker-card";

const emptySubscribe = () => () => {};

export function HabitsWorkspace() {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;

  const clientToday = useSyncExternalStore(
    emptySubscribe,
    () => getLocalDateIso(),
    () => "",
  );
  const effectiveToday = clientToday || "2026-12-24";

  const [dateOverride, setDateOverride] = useState<string | null>(null);
  const selectedDate = dateOverride ?? effectiveToday;

  const [viewTab, setViewTab] = useState<"active" | "archived">("active");
  const [scheduledOnly, setScheduledOnly] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [frequencyFilter, setFrequencyFilter] = useState<
    "all" | HabitFrequency
  >("all");
  const [profileFilter, setProfileFilter] = useState<"all" | ProfileId | "both">(
    "all",
  );
  const [sortBy, setSortBy] = useState<"streak" | "name" | "recent">("streak");
  const [searchQuery, setSearchQuery] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitRecord | null>(null);

  const { data: habitsData, isLoading: habitsLoading } = useLiveQuery<
    HabitRecord[]
  >(() => habitsRepository.habits.list(activeProfileId), [activeProfileId], []);

  const { data: logsData } = useLiveQuery<HabitLogRecord[]>(
    () => habitsRepository.habitLogs.list(activeProfileId),
    [activeProfileId],
    [],
  );

  // Daily progress computed from scheduled active habits for active profile on selectedDate
  const scheduledForSelected = habitsData.filter(
    (h) =>
      !h.archived &&
      isHabitRelevantToProfile(h, activeProfileId) &&
      isHabitScheduledOnDate(h, selectedDate),
  );

  const completedOnSelectedCount = scheduledForSelected.filter((habit) =>
    logsData.some(
      (log) =>
        log.habitId === habit.id &&
        log.completed &&
        log.date.slice(0, 10) === selectedDate &&
        log.createdBy === activeProfileId,
    ),
  ).length;

  const dailyPercent =
    scheduledForSelected.length > 0
      ? Math.round(
          (completedOnSelectedCount / scheduledForSelected.length) * 100,
        )
      : 0;

  const bestStreak = habitsData
    .filter((h) => !h.archived)
    .reduce((max, h) => {
      const s = calculateHabitStreaks(
        h,
        logsData,
        effectiveToday,
        activeProfileId,
      ).currentStreak;
      return Math.max(max, s);
    }, 0);

  const filteredHabits = habitsData
    .filter((habit) => {
      if (viewTab === "active" && habit.archived) return false;
      if (viewTab === "archived" && !habit.archived) return false;

      if (
        viewTab === "active" &&
        scheduledOnly &&
        !isHabitScheduledOnDate(habit, selectedDate)
      ) {
        return false;
      }

      if (
        categoryFilter !== "all" &&
        habit.category.toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }

      if (frequencyFilter !== "all" && habit.frequency !== frequencyFilter) {
        return false;
      }

      if (profileFilter !== "all" && habit.assignedTo !== profileFilter) {
        return false;
      }

      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const hay = `${habit.title} ${habit.description ?? ""} ${habit.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    })
    .sort((a, b) => {
      if (sortBy === "name") {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === "streak") {
        const sa = calculateHabitStreaks(
          a,
          logsData,
          effectiveToday,
          activeProfileId,
        ).currentStreak;
        const sb = calculateHabitStreaks(
          b,
          logsData,
          effectiveToday,
          activeProfileId,
        ).currentStreak;
        if (sb !== sa) return sb - sa;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  async function handleToggleCompletion(habitId: string, note?: string) {
    await habitsRepository.toggleHabitLog(habitId, selectedDate, {
      profileId: activeProfileId,
      notes: note,
    });
  }

  async function handleSaveCompletionNote(habitId: string, note: string) {
    await habitsRepository.setHabitCompletion(habitId, selectedDate, true, {
      profileId: activeProfileId,
      notes: note,
    });
  }

  async function handleToggleArchive(habit: HabitRecord) {
    await habitsRepository.setHabitArchived(
      habit.id,
      !habit.archived,
      activeProfileId,
    );
  }

  async function handleDelete(habitId: string) {
    await habitsRepository.deleteHabitWithLogs(habitId);
  }

  return (
    <PlannerShell
      selectedDate={selectedDate}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      className="gap-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-pastel-peach text-[#543824] shadow-[var(--shadow-soft)]">
            <Flame className="size-5" />
          </span>
          <div>
            <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
              Habit Tracker
            </h1>
            <p className="text-sm text-muted-foreground">
              Daily &amp; weekday schedules, duplicate-safe completion logs,
              streaks, and consistency heatmaps.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Habit date navigation"
            className="inline-flex items-center rounded-2xl border border-border/80 bg-white/85 p-1 shadow-xs dark:bg-card"
          >
            <button
              type="button"
              onClick={() => setDateOverride(shiftIsoDate(selectedDate, -1))}
              aria-label="Previous day"
              className="inline-flex size-8 items-center justify-center rounded-xl hover:bg-pastel-cream"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setDateOverride(effectiveToday)}
              className="px-2.5 text-xs font-semibold"
            >
              {selectedDate === effectiveToday ? "Today" : selectedDate}
            </button>
            <button
              type="button"
              onClick={() => setDateOverride(shiftIsoDate(selectedDate, 1))}
              aria-label="Next day"
              className="inline-flex size-8 items-center justify-center rounded-xl hover:bg-pastel-cream"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          <Button
            type="button"
            onClick={() => {
              setEditingHabit(null);
              setDialogOpen(true);
            }}
            className="h-10 rounded-2xl bg-primary px-4 text-primary-foreground shadow-[var(--shadow-soft)] hover:bg-primary/90"
          >
            <Plus className="mr-1.5 size-4" />
            Add Habit
          </Button>
        </div>
      </header>

      {/* Daily Progress & Streak Summary */}
      <section className="grid gap-3 sm:grid-cols-3">
        <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/90">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">
              Scheduled progress ({selectedDate})
            </p>
            <p className="mt-1 font-mono text-xl font-semibold text-foreground">
              {completedOnSelectedCount}/{scheduledForSelected.length} (
              {dailyPercent}%)
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border/60">
              <div
                className="h-full rounded-full bg-[#DF9464] transition-all duration-500"
                style={{ width: `${dailyPercent}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/90">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Trophy className="size-3.5 text-[#C96B4B]" />
              Best active streak
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold text-foreground">
              {bestStreak}
            </p>
            <p className="text-[11px] text-muted-foreground">
              For {settings.profiles[activeProfileId].displayName}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/90">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Active vs Archived</p>
            <div className="mt-2 flex items-center gap-2">
              <Badge className="rounded-full bg-pastel-mint text-[#244A3A]">
                {habitsData.filter((h) => !h.archived).length} active
              </Badge>
              <Badge variant="outline" className="rounded-full">
                {habitsData.filter((h) => h.archived).length} archived
              </Badge>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Tabs & Filters */}
      <section className="space-y-3 rounded-3xl border border-border/70 bg-white/80 p-4 shadow-[var(--shadow-soft)] dark:bg-card/90">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setViewTab("active")}
              className={cn(
                "rounded-2xl px-3.5 py-2 text-xs font-semibold transition-all",
                viewTab === "active"
                  ? "bg-pastel-peach text-[#543824] shadow-xs"
                  : "bg-pastel-cream/70 text-muted-foreground dark:bg-muted/25",
              )}
            >
              Active Habits
            </button>
            <button
              type="button"
              onClick={() => setViewTab("archived")}
              className={cn(
                "rounded-2xl px-3.5 py-2 text-xs font-semibold transition-all",
                viewTab === "archived"
                  ? "bg-pastel-lavender text-[#3B3054] shadow-xs"
                  : "bg-pastel-cream/70 text-muted-foreground dark:bg-muted/25",
              )}
            >
              Archived
            </button>
          </div>

          {viewTab === "active" ? (
            <label className="flex items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={scheduledOnly}
                onChange={(e) => setScheduledOnly(e.target.checked)}
                className="size-4 rounded border-border accent-primary"
              />
              Scheduled for {selectedDate} only
            </label>
          ) : null}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search habits..."
              className="h-9 rounded-xl bg-white/90 pl-8 text-xs dark:bg-card"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
          >
            <option value="all">Category: All</option>
            {HABIT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by frequency"
            value={frequencyFilter}
            onChange={(e) =>
              setFrequencyFilter(e.target.value as "all" | HabitFrequency)
            }
            className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
          >
            <option value="all">Frequency: All</option>
            <option value="daily">Daily</option>
            <option value="weekdays">Selected Weekdays</option>
            <option value="weekly">Weekly Goal</option>
            <option value="custom">Custom Interval</option>
          </select>

          <select
            aria-label="Filter by profile"
            value={profileFilter}
            onChange={(e) =>
              setProfileFilter(e.target.value as "all" | ProfileId | "both")
            }
            className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
          >
            <option value="all">Assigned: Everyone</option>
            <option value="both">Both</option>
            <option value="female">
              {settings.profiles.female.displayName}
            </option>
            <option value="male">{settings.profiles.male.displayName}</option>
          </select>

          <select
            aria-label="Sort habits"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "streak" | "name" | "recent")
            }
            className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
          >
            <option value="streak">Sort: Highest Streak</option>
            <option value="name">Sort: Name (A–Z)</option>
            <option value="recent">Sort: Recently Updated</option>
          </select>
        </div>
      </section>

      {habitsLoading ? (
        <LoadingState variant="list" />
      ) : filteredHabits.length === 0 ? (
        <EmptyState
          icon={<Flame className="size-5" />}
          accentClassName="bg-pastel-peach text-[#543824]"
          title={
            viewTab === "archived"
              ? "No archived habits"
              : scheduledOnly
                ? `No habits scheduled for ${selectedDate}`
                : "No habits created yet"
          }
          description="Create a habit with daily, selected weekday, weekly, or custom scheduling—or uncheck the date filter to view all active habits."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                onClick={() => {
                  setEditingHabit(null);
                  setDialogOpen(true);
                }}
                className="rounded-2xl bg-primary text-primary-foreground"
              >
                <Plus className="mr-1.5 size-4" />
                Add Habit
              </Button>
              {scheduledOnly && viewTab === "active" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setScheduledOnly(false)}
                  className="rounded-2xl"
                >
                  Show all active habits
                </Button>
              ) : null}
            </div>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredHabits.map((habit) => (
            <HabitTrackerCard
              key={habit.id}
              habit={habit}
              allLogs={logsData}
              selectedDate={selectedDate}
              todayIso={effectiveToday}
              activeProfileId={activeProfileId}
              femaleName={settings.profiles.female.displayName}
              maleName={settings.profiles.male.displayName}
              onToggleCompletion={(id, note) =>
                void handleToggleCompletion(id, note)
              }
              onSaveCompletionNote={(id, note) =>
                void handleSaveCompletionNote(id, note)
              }
              onEdit={(item) => {
                setEditingHabit(item);
                setDialogOpen(true);
              }}
              onToggleArchive={(item) => void handleToggleArchive(item)}
              onDelete={(id) => void handleDelete(id)}
            />
          ))}
        </div>
      )}

      {dialogOpen ? (
        <HabitFormDialog
          key={editingHabit?.id ?? "new"}
          open={dialogOpen}
          editingHabit={editingHabit}
          onClose={() => {
            setDialogOpen(false);
            setEditingHabit(null);
          }}
        />
      ) : null}
    </PlannerShell>
  );
}
