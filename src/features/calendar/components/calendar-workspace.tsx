"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Search,
} from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { LoadingState } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { getDatabase } from "@/lib/database/db";
import type {
  CalendarEventRecord,
  ProfileId,
  RecordVisibility,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import {
  CALENDAR_CATEGORIES,
  buildUnifiedCalendarItems,
  filterCalendarItems,
  formatCalendarHeading,
  getCalendarLocalDateIso,
  getMonthGridCells,
  getUpcomingAndOverdueItems,
  getWeekGridDates,
  shiftCalendarDateIso,
  shiftCalendarMonth,
  type CalendarCategory,
  type CalendarItem,
  type CalendarItemSource,
  type CalendarViewMode,
} from "../logic";
import { CalendarDetailsModal } from "./calendar-details-modal";
import { CalendarEventDialog } from "./calendar-event-dialog";
import { CalendarViews, getCategoryPillClasses } from "./calendar-views";

const emptySubscribe = () => () => {};

const EMPTY_CALENDAR_STATE = {
  calendarEvents: [],
  tasks: [],
  assignments: [],
  goals: [],
  habits: [],
  habitLogs: [],
  bibleReadings: [],
  biblePlans: [],
  prayerRequests: [],
  focusSessions: [],
};

export function CalendarWorkspace() {
  const settings = useLocalSettings();
  const todayIso = useSyncExternalStore(
    emptySubscribe,
    () => getCalendarLocalDateIso(),
    () => "2026-01-01",
  );

  const [view, setView] = useState<CalendarViewMode>("month");
  const [anchorOverride, setAnchorOverride] = useState<string | null>(null);
  const [selectedOverride, setSelectedOverride] = useState<string | null>(null);
  const anchorDate = anchorOverride ?? todayIso;
  const selectedDate = selectedOverride ?? todayIso;

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | CalendarCategory
  >("all");
  const [profileFilter, setProfileFilter] = useState<"all" | ProfileId | "both">(
    "all",
  );
  const [visibilityFilter, setVisibilityFilter] = useState<
    "all" | RecordVisibility
  >("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | CalendarItemSource>(
    "all",
  );

  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEventRecord | null>(
    null,
  );
  const [detailsItem, setDetailsItem] = useState<CalendarItem | null>(null);

  const { data: bundle, isLoading } = useLiveQuery(
    async () => {
      const db = getDatabase();
      const [
        calendarEvents,
        tasks,
        assignments,
        goals,
        habits,
        habitLogs,
        bibleReadings,
        biblePlans,
        prayerRequests,
        focusSessions,
      ] = await Promise.all([
        db.calendarEvents.toArray(),
        db.tasks.toArray(),
        db.assignments.toArray(),
        db.goals.toArray(),
        db.habits.toArray(),
        db.habitLogs.toArray(),
        db.bibleReadings.toArray(),
        db.bibleReadingPlans.toArray(),
        db.prayerRequests.toArray(),
        db.focusSessions.toArray(),
      ]);
      return {
        calendarEvents,
        tasks,
        assignments,
        goals,
        habits,
        habitLogs,
        bibleReadings,
        biblePlans,
        prayerRequests,
        focusSessions,
      };
    },
    [],
    EMPTY_CALENDAR_STATE,
  );

  const visibleDates = useMemo(() => {
    if (view === "month") {
      return getMonthGridCells(anchorDate).map((c) => c.dateIso);
    }
    if (view === "week") {
      return getWeekGridDates(anchorDate);
    }
    return [selectedDate];
  }, [view, anchorDate, selectedDate]);

  const filteredItems = useMemo(() => {
    const unified = buildUnifiedCalendarItems(bundle, {
      viewerProfileId: settings.activeProfileId,
      visibleDates,
      todayIso,
    });
    return filterCalendarItems(unified, {
      searchQuery,
      category: categoryFilter,
      profile: profileFilter,
      visibility: visibilityFilter,
      sourceFilter,
    });
  }, [
    bundle,
    settings.activeProfileId,
    visibleDates,
    todayIso,
    searchQuery,
    categoryFilter,
    profileFilter,
    visibilityFilter,
    sourceFilter,
  ]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of filteredItems) {
      const existing = map.get(item.date) ?? [];
      existing.push(item);
      map.set(item.date, existing);
    }
    return map;
  }, [filteredItems]);

  const { overdue, upcoming } = useMemo(
    () =>
      getUpcomingAndOverdueItems(
        bundle,
        settings.activeProfileId,
        todayIso,
      ),
    [bundle, settings.activeProfileId, todayIso],
  );

  const selectedDateItems = itemsByDate.get(selectedDate) ?? [];

  function handlePrev() {
    if (view === "month") {
      const nextAnchor = shiftCalendarMonth(anchorDate, -1);
      setAnchorOverride(nextAnchor);
      setSelectedOverride(nextAnchor);
    } else if (view === "week") {
      const nextAnchor = shiftCalendarDateIso(anchorDate, -7);
      setAnchorOverride(nextAnchor);
      setSelectedOverride(nextAnchor);
    } else {
      const nextDay = shiftCalendarDateIso(selectedDate, -1);
      setAnchorOverride(nextDay);
      setSelectedOverride(nextDay);
    }
  }

  function handleNext() {
    if (view === "month") {
      const nextAnchor = shiftCalendarMonth(anchorDate, 1);
      setAnchorOverride(nextAnchor);
      setSelectedOverride(nextAnchor);
    } else if (view === "week") {
      const nextAnchor = shiftCalendarDateIso(anchorDate, 7);
      setAnchorOverride(nextAnchor);
      setSelectedOverride(nextAnchor);
    } else {
      const nextDay = shiftCalendarDateIso(selectedDate, 1);
      setAnchorOverride(nextDay);
      setSelectedOverride(nextDay);
    }
  }

  function handleToday() {
    setAnchorOverride(todayIso);
    setSelectedOverride(todayIso);
  }

  return (
    <PlannerShell
      selectedDate={selectedDate}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      className="gap-6"
    >
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054] shadow-[var(--shadow-soft)]">
            <CalendarIcon className="size-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
                Shared Calendar
              </h1>
              <Badge className="rounded-full bg-pastel-mint text-[#224737]">
                Unified Local Schedule
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Monthly, Weekly &amp; Daily view combining personal events, tasks,
              assignments, goals, habits, Bible readings, prayers, and focus
              sessions.
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setEventDialogOpen(true);
          }}
        >
          <CalendarPlus className="mr-1.5 size-4" />
          Add Event
        </Button>
      </header>

      {/* Toolbar: View Switcher + Date Nav + Filters */}
      <section
        aria-label="Calendar controls and filters"
        className="space-y-3 rounded-3xl border border-border/80 bg-white/85 p-4 shadow-[var(--shadow-soft)] dark:bg-card/85"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handlePrev}
              aria-label="Previous period"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToday}
            >
              Today
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handleNext}
              aria-label="Next period"
            >
              <ChevronRight className="size-4" />
            </Button>
            <span className="ml-2 font-heading text-base font-semibold text-foreground sm:text-lg">
              {formatCalendarHeading(
                view === "day" ? selectedDate : anchorDate,
                view,
              )}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Calendar view mode"
            className="inline-flex rounded-2xl border border-border bg-pastel-cream/70 p-1 dark:bg-muted/40"
          >
            {(
              [
                { id: "month", label: "Monthly" },
                { id: "week", label: "Weekly" },
                { id: "day", label: "Daily" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={view === opt.id}
                onClick={() => setView(opt.id)}
                className={cn(
                  "rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm",
                  view === opt.id
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events, tasks..."
              aria-label="Search calendar events"
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as "all" | CalendarCategory)
            }
            className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="all">All Categories</option>
            {CALENDAR_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by profile"
            value={profileFilter}
            onChange={(e) =>
              setProfileFilter(e.target.value as "all" | ProfileId | "both")
            }
            className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="all">All Profiles</option>
            <option value="both">Both / Shared</option>
            <option value="female">
              {settings.profiles.female.displayName}
            </option>
            <option value="male">{settings.profiles.male.displayName}</option>
          </select>

          <select
            aria-label="Filter by visibility"
            value={visibilityFilter}
            onChange={(e) =>
              setVisibilityFilter(e.target.value as "all" | RecordVisibility)
            }
            className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="all">Shared &amp; Private</option>
            <option value="shared">Shared Only</option>
            <option value="private">Private Only</option>
          </select>

          <select
            aria-label="Filter by source module"
            value={sourceFilter}
            onChange={(e) =>
              setSourceFilter(e.target.value as "all" | CalendarItemSource)
            }
            className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="all">All Modules</option>
            <option value="personal_event">Personal Events</option>
            <option value="task">Tasks</option>
            <option value="assignment">Assignments</option>
            <option value="goal">Goals</option>
            <option value="goal_milestone">Goal Milestones</option>
            <option value="habit">Habits</option>
            <option value="bible_reading">Bible Readings</option>
            <option value="prayer">Prayers</option>
            <option value="focus_session">Focus Sessions</option>
          </select>
        </div>
      </section>

      {isLoading ? (
        <LoadingState variant="card" />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
          {/* Main Calendar View */}
          <CalendarViews
            view={view}
            anchorDate={anchorDate}
            selectedDate={selectedDate}
            todayIso={todayIso}
            itemsByDate={itemsByDate}
            onSelectDate={(dateIso) => {
              setSelectedOverride(dateIso);
              setAnchorOverride(dateIso);
            }}
            onSelectItem={(item) => setDetailsItem(item)}
          />

          {/* Right Sidebar: Selected Date Agenda + Overdue & Upcoming */}
          <aside className="space-y-4">
            <div className="rounded-3xl border border-border/80 bg-white/85 p-4 shadow-[var(--shadow-soft)] dark:bg-card/85">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-heading text-base font-semibold text-foreground">
                    Agenda for {selectedDate}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {selectedDateItems.length}{" "}
                    {selectedDateItems.length === 1 ? "item" : "items"}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditingEvent(null);
                    setEventDialogOpen(true);
                  }}
                >
                  + Event
                </Button>
              </div>

              {selectedDateItems.length === 0 ? (
                <p className="rounded-2xl bg-pastel-cream/70 p-3 text-xs text-muted-foreground dark:bg-muted/40">
                  No scheduled activities for {selectedDate}.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedDateItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDetailsItem(item)}
                      className={cn(
                        "w-full rounded-2xl border p-2.5 text-left text-xs transition-all hover:opacity-90",
                        getCategoryPillClasses(
                          item.category,
                          item.overdue,
                          item.completed,
                        ),
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold uppercase opacity-80">
                          {item.category}
                        </span>
                        {item.startTime ? (
                          <span className="inline-flex items-center gap-1 opacity-80">
                            <Clock className="size-3" />
                            {item.startTime}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 font-medium">{item.title}</p>
                      <p className="mt-0.5 text-[11px] opacity-80">
                        {item.statusLabel}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Overdue */}
            <div className="rounded-3xl border border-border/80 bg-pastel-pink/55 p-4 shadow-[var(--shadow-soft)] dark:bg-card/85">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="size-4 text-[#6B2532]" />
                  <h2 className="font-heading text-sm font-semibold text-foreground">
                    Overdue Items
                  </h2>
                </div>
                <Badge className="rounded-full bg-white/80 text-xs text-[#6B2532]">
                  {overdue.length}
                </Badge>
              </div>
              {overdue.length === 0 ? (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CheckCircle2 className="size-3.5 text-[#224737]" />
                  All caught up — no overdue tasks or assignments.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {overdue.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDetailsItem(item)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl bg-white/80 px-2.5 py-2 text-left text-xs text-foreground hover:bg-white dark:bg-card"
                    >
                      <span className="truncate font-medium">{item.title}</span>
                      <span className="shrink-0 text-[10px] font-semibold text-[#6B2532]">
                        {item.date}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming */}
            <div className="rounded-3xl border border-border/80 bg-pastel-blue/55 p-4 shadow-[var(--shadow-soft)] dark:bg-card/85">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="font-heading text-sm font-semibold text-foreground">
                  Upcoming Deadlines &amp; Plans
                </h2>
                <Link
                  href="/tasks"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  Tasks <ExternalLink className="size-3" />
                </Link>
              </div>
              {upcoming.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No upcoming items in the next 14 days.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {upcoming.slice(0, 6).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDetailsItem(item)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl bg-white/80 px-2.5 py-2 text-left text-xs text-foreground hover:bg-white dark:bg-card"
                    >
                      <span className="truncate font-medium">{item.title}</span>
                      <span className="shrink-0 text-[10px] font-semibold text-[#263F59]">
                        {item.date}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      <CalendarEventDialog
        open={eventDialogOpen}
        defaultDate={selectedDate}
        editingEvent={editingEvent}
        onClose={() => {
          setEventDialogOpen(false);
          setEditingEvent(null);
        }}
      />

      <CalendarDetailsModal
        item={detailsItem}
        femaleName={settings.profiles.female.displayName}
        maleName={settings.profiles.male.displayName}
        onClose={() => setDetailsItem(null)}
        onEditPersonalEvent={(ev) => {
          setEditingEvent(ev);
          setEventDialogOpen(true);
        }}
      />
    </PlannerShell>
  );
}
