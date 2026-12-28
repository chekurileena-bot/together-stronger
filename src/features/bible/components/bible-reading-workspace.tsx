"use client";

import { useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  BookOpenText,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Lock,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import type {
  BibleReadingPlanRecord,
  BibleReadingRecord,
  ProfileId,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import { getBibleLocalDateIso, shiftBibleDateIso } from "../bible-books";
import {
  computeReadingStats,
  isBibleRecordRelevantToProfile,
  splitReadingsByTimeline,
} from "../reading-logic";
import {
  getBibleContinuationState,
  parseReadingPlanChapters,
} from "../reader-logic";
import { BibleReaderPanel } from "./bible-reader-panel";
import { ReadingPlanDialog } from "./reading-plan-dialog";
import { StandaloneReadingDialog } from "./standalone-reading-dialog";

const emptySubscribe = () => () => {};

type ReadingTab = "reader" | "today" | "upcoming" | "history" | "plans";

export function BibleReadingWorkspace() {
  const searchParams = useSearchParams();
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;

  const clientToday = useSyncExternalStore(
    emptySubscribe,
    () => getBibleLocalDateIso(),
    () => "",
  );
  const effectiveToday = clientToday || "2026-12-24";

  const [dateOverride, setDateOverride] = useState<string | null>(null);
  const selectedDate = dateOverride ?? effectiveToday;

  const paramTab = searchParams.get("tab");
  const paramBook = searchParams.get("book");
  const paramChapter = searchParams.get("chapter");
  const paramVerses = searchParams.get("verses") ?? "";
  const paramReadingId = searchParams.get("readingId");

  const [activeTabOverride, setActiveTabOverride] = useState<ReadingTab | null>(
    null,
  );
  const activeTab: ReadingTab =
    activeTabOverride ?? (paramTab === "reader" ? "reader" : "today");

  const [readerStateOverride, setReaderStateOverride] = useState<{
    profileId: ProfileId;
    book: string;
    chapter: number;
    verses?: string;
    readingId?: string | null;
  } | null>(null);

  const [selectedPlanId, setSelectedPlanId] = useState<string>("all");
  const [profileFilter, setProfileFilter] = useState<
    "all" | ProfileId | "both"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] =
    useState<BibleReadingPlanRecord | null>(null);

  const [readingDialogOpen, setReadingDialogOpen] = useState(false);
  const [editingReading, setEditingReading] =
    useState<BibleReadingRecord | null>(null);

  const [confirmDeletePlanId, setConfirmDeletePlanId] = useState<string | null>(
    null,
  );
  const [confirmDeleteReadingId, setConfirmDeleteReadingId] = useState<
    string | null
  >(null);

  const { data: plansData, isLoading: plansLoading } = useLiveQuery<
    BibleReadingPlanRecord[]
  >(
    () => bibleRepository.bibleReadingPlans.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const { data: readingsData, isLoading: readingsLoading } = useLiveQuery<
    BibleReadingRecord[]
  >(
    () => bibleRepository.bibleReadings.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const plansById = new Map(plansData.map((p) => [p.id, p]));

  const filteredReadings = readingsData.filter((r) => {
    if (!isBibleRecordRelevantToProfile(r, activeProfileId)) return false;
    if (profileFilter !== "all") {
      const assigned = r.assignedTo ?? "both";
      if (assigned !== profileFilter) return false;
    }
    if (selectedPlanId !== "all" && r.planId !== selectedPlanId) {
      return false;
    }
    const clean = searchQuery.trim().toLowerCase();
    if (clean) {
      const text = [r.book, r.chapters, r.verseRange, r.reflection]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!text.includes(clean)) return false;
    }
    return true;
  });

  const stats = computeReadingStats(
    filteredReadings,
    selectedDate,
    selectedPlanId,
  );
  const timeline = splitReadingsByTimeline(filteredReadings, selectedDate);

  const continuation = getBibleContinuationState(readingsData, activeProfileId);
  const matchingOverride =
    readerStateOverride?.profileId === activeProfileId
      ? readerStateOverride
      : null;

  const autoResumeBook =
    continuation.resumeLocation?.book ??
    (continuation.isBibleCompleted ? "Revelation" : "Genesis");
  const autoResumeChapter =
    continuation.resumeLocation?.chapter ??
    (continuation.isBibleCompleted ? 22 : 1);

  const readerBook = matchingOverride?.book ?? paramBook ?? autoResumeBook;
  const readerChapter =
    matchingOverride?.chapter ??
    (paramChapter ? Number(paramChapter) || 1 : autoResumeChapter);
  const readerVerses = matchingOverride?.verses ?? paramVerses;
  const activeReadingId = matchingOverride?.readingId ?? paramReadingId;

  const activePlanReading = activeReadingId
    ? readingsData.find((r) => r.id === activeReadingId) ?? null
    : null;

  function openReadingInReader(reading: BibleReadingRecord) {
    const parsed = parseReadingPlanChapters(reading.chapters);
    setReaderStateOverride({
      profileId: activeProfileId,
      book: reading.book,
      chapter: parsed.startChapter,
      verses: reading.verseRange ?? "",
      readingId: reading.id,
    });
    setActiveTabOverride("reader");
  }

  async function handleToggleComplete(reading: BibleReadingRecord) {
    const nextDone = reading.completed === false;
    await bibleRepository.toggleReadingCompleted(
      reading.id,
      nextDone,
      activeProfileId,
    );
  }

  async function handleTogglePlanStatus(plan: BibleReadingPlanRecord) {
    const nextStatus = plan.status === "paused" ? "active" : "paused";
    await bibleRepository.bibleReadingPlans.update(
      plan.id,
      { status: nextStatus },
      activeProfileId,
    );
  }

  async function handleDeletePlan(planId: string) {
    await bibleRepository.deletePlanWithReadings(planId);
    if (selectedPlanId === planId) {
      setSelectedPlanId("all");
    }
    setConfirmDeletePlanId(null);
  }

  async function handleDeleteReading(readingId: string) {
    await bibleRepository.bibleReadings.delete(readingId);
    setConfirmDeleteReadingId(null);
  }

  function renderProfileLabel(assignedTo?: ProfileId | "both") {
    if (assignedTo === "female") return settings.profiles.female.displayName;
    if (assignedTo === "male") return settings.profiles.male.displayName;
    return "Both";
  }

  function renderReadingRow(reading: BibleReadingRecord) {
    const isDone = reading.completed !== false;
    const plan = reading.planId ? plansById.get(reading.planId) : undefined;
    const isConfirming = confirmDeleteReadingId === reading.id;

    return (
      <Card
        key={reading.id}
        className={cn(
          "rounded-3xl border border-border/70 transition-all shadow-[var(--shadow-card)]",
          isDone
            ? "bg-pastel-mint/45 dark:bg-card"
            : "bg-white/90 dark:bg-card",
        )}
      >
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => void handleToggleComplete(reading)}
              aria-label={
                isDone ? "Reopen Bible reading" : "Mark Bible reading completed"
              }
              className={cn(
                "mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-2xl border transition-colors",
                isDone
                  ? "border-primary/40 bg-pastel-mint text-[#1D4E3B]"
                  : "border-border bg-white text-muted-foreground hover:border-primary hover:text-foreground dark:bg-background",
              )}
            >
              {isDone ? (
                <Check className="size-4" />
              ) : (
                <BookOpen className="size-4" />
              )}
            </button>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={cn(
                    "font-heading text-base font-semibold text-foreground",
                    isDone && "line-through opacity-75",
                  )}
                >
                  {reading.book} {reading.chapters}
                  {reading.verseRange ? `:${reading.verseRange}` : ""}
                </h3>
                {reading.dayNumber ? (
                  <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
                    Day {reading.dayNumber}
                  </Badge>
                ) : null}
                {plan ? (
                  <Badge
                    variant="outline"
                    className="rounded-full border-border bg-pastel-cream/80 text-[11px]"
                  >
                    {plan.title}
                  </Badge>
                ) : null}
                <Badge
                  variant="outline"
                  className="rounded-full border-border bg-white/80 text-[11px]"
                >
                  {renderProfileLabel(reading.assignedTo)}
                </Badge>
                {reading.visibility === "private" ? (
                  <Badge
                    variant="outline"
                    className="rounded-full border-border bg-pastel-pink/70 text-[11px] text-[#6B2532]"
                  >
                    <Lock className="mr-1 size-3" />
                    Private
                  </Badge>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-3.5" />
                  {reading.date}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5" />
                  {reading.durationMinutes > 0
                    ? `${reading.durationMinutes} min`
                    : "Duration not logged"}
                </span>
              </div>

              {reading.reflection ? (
                <p className="rounded-2xl bg-white/75 p-2.5 text-xs leading-relaxed text-foreground/90 dark:bg-background/60">
                  {reading.reflection}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => openReadingInReader(reading)}
              className="rounded-xl bg-pastel-lavender/45 text-xs text-[#3B3054]"
            >
              <BookOpenText className="mr-1 size-3.5" />
              Read
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleToggleComplete(reading)}
              className="rounded-xl text-xs"
            >
              {isDone ? (
                <>
                  <RotateCcw className="mr-1 size-3.5" />
                  Reopen
                </>
              ) : (
                <>
                  <Check className="mr-1 size-3.5" />
                  Complete
                </>
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingReading(reading);
                setReadingDialogOpen(true);
              }}
              aria-label={`Edit ${reading.book} ${reading.chapters}`}
              className="rounded-xl text-xs"
            >
              <Pencil className="size-3.5" />
            </Button>

            {isConfirming ? (
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => void handleDeleteReading(reading.id)}
                  className="rounded-xl text-xs"
                >
                  Confirm
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmDeleteReadingId(null)}
                  className="rounded-xl text-xs"
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setConfirmDeleteReadingId(reading.id)}
                aria-label={`Delete ${reading.book} ${reading.chapters}`}
                className="rounded-xl text-xs text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <PlannerShell
      selectedDate={selectedDate}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      className="gap-6"
    >
      {/* Header */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border/70 bg-gradient-to-br from-pastel-lavender/55 via-white/90 to-pastel-cream/85 p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
            Faith · Bible Reading
          </Badge>
          <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
            Bible Reading Workspace
          </h1>
          <p className="text-sm text-muted-foreground">
            Stay rooted in daily Scripture together with custom plans, reading
            logs, and consistency streaks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setActiveTabOverride("reader")}
            className="rounded-2xl bg-pastel-cream/85 text-foreground"
          >
            <BookOpenText className="mr-1.5 size-4" />
            Bible Reader
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setEditingReading(null);
              setReadingDialogOpen(true);
            }}
            className="rounded-2xl bg-white/85 dark:bg-card"
          >
            <Plus className="mr-1.5 size-4" />
            Log Reading
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEditingPlan(null);
              setPlanDialogOpen(true);
            }}
            className="rounded-2xl bg-pastel-lavender text-[#3B3054] hover:bg-pastel-lavender/90"
          >
            <Plus className="mr-1.5 size-4" />
            New Reading Plan
          </Button>
        </div>
      </section>

      {/* Statistics grid */}
      <section
        aria-label="Bible reading statistics"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
      >
        <Card className="rounded-3xl border-border/70 bg-pastel-mint/55 shadow-[var(--shadow-card)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Completed</p>
            <p className="mt-1 font-heading text-2xl font-semibold text-foreground">
              {stats.totalCompleted}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {stats.totalMinutes} min logged
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/70 bg-pastel-cream/75 shadow-[var(--shadow-card)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Remaining</p>
            <p className="mt-1 font-heading text-2xl font-semibold text-foreground">
              {stats.totalRemaining}
            </p>
            <p className="text-[11px] text-muted-foreground">
              of {stats.totalReadings} scheduled
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/70 bg-pastel-blue/55 shadow-[var(--shadow-card)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Daily Progress</p>
            <p className="mt-1 font-heading text-2xl font-semibold text-foreground">
              {stats.dailyPercent}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              {stats.dailyCompleted}/{stats.dailyTotal} today
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/70 bg-pastel-lavender/55 shadow-[var(--shadow-card)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Weekly Progress</p>
            <p className="mt-1 font-heading text-2xl font-semibold text-foreground">
              {stats.weeklyPercent}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              {stats.weeklyCompleted}/{stats.weeklyTotal} this week
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/70 bg-pastel-peach/55 shadow-[var(--shadow-card)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Overall Plan</p>
            <p className="mt-1 font-heading text-2xl font-semibold text-foreground">
              {stats.overallPercent}%
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/80">
              <div
                className="h-full rounded-full bg-foreground/75 transition-all"
                style={{ width: `${stats.overallPercent}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/70 bg-pastel-pink/55 shadow-[var(--shadow-card)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Reading Streak</p>
            <p className="mt-1 flex items-center gap-1.5 font-heading text-2xl font-semibold text-foreground">
              <Flame className="size-5 text-[#9A3A50]" />
              {stats.currentStreak}d
            </p>
            <p className="text-[11px] text-muted-foreground">
              Consecutive days
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Date navigator & filters */}
      <Card className="rounded-3xl border-border/70 bg-white/85 shadow-[var(--shadow-card)] dark:bg-card">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setDateOverride(shiftBibleDateIso(selectedDate, -1))
              }
              aria-label="Previous day"
              className="rounded-xl"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Input
              type="date"
              aria-label="Select reading date"
              value={selectedDate}
              onChange={(e) => setDateOverride(e.target.value)}
              className="h-9 w-40 rounded-xl bg-white/90 text-xs dark:bg-background"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setDateOverride(effectiveToday)}
              className="rounded-xl text-xs"
            >
              Today
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setDateOverride(shiftBibleDateIso(selectedDate, 1))
              }
              aria-label="Next day"
              className="rounded-xl"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by reading plan"
              value={selectedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
            >
              <option value="all">All reading plans</option>
              {plansData.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.title}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by profile"
              value={profileFilter}
              onChange={(e) =>
                setProfileFilter(e.target.value as "all" | ProfileId | "both")
              }
              className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
            >
              <option value="all">All profiles</option>
              <option value="both">Both</option>
              <option value="female">
                {settings.profiles.female.displayName}
              </option>
              <option value="male">{settings.profiles.male.displayName}</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Navigation tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "reader", label: "Bible Reader" },
            { id: "today", label: `Selected Day (${timeline.today.length})` },
            {
              id: "upcoming",
              label: `Upcoming (${timeline.upcoming.length})`,
            },
            { id: "history", label: `History (${timeline.history.length})` },
            { id: "plans", label: `Reading Plans (${plansData.length})` },
          ] as Array<{ id: ReadingTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTabOverride(tab.id)}
            className={cn(
              "rounded-2xl border px-4 py-2 text-xs font-semibold transition-all",
              activeTab === tab.id
                ? "border-primary bg-pastel-lavender text-[#3B3054] shadow-xs"
                : "border-border bg-white/80 text-muted-foreground hover:text-foreground dark:bg-card",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "reader" ? (
        <BibleReaderPanel
          book={readerBook}
          chapter={readerChapter}
          targetVerseRange={readerVerses}
          activePlanReading={activePlanReading}
          continuation={continuation}
          onNavigateChapter={(nextBook, nextChapter) =>
            setReaderStateOverride({
              profileId: activeProfileId,
              book: nextBook,
              chapter: nextChapter,
              verses: "",
              readingId: activeReadingId,
            })
          }
        />
      ) : plansLoading || readingsLoading ? (
        <LoadingState variant="list" />
      ) : activeTab === "plans" ? (
        plansData.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="size-5" />}
            title="No reading plans yet"
            description="Start a 1-Year Bible plan, New Testament in 90 Days, Psalms & Proverbs, or your own custom schedule."
            action={
              <Button
                type="button"
                onClick={() => {
                  setEditingPlan(null);
                  setPlanDialogOpen(true);
                }}
                className="rounded-2xl bg-pastel-lavender text-[#3B3054]"
              >
                <Plus className="mr-1.5 size-4" />
                Create First Plan
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {plansData.map((plan) => {
              const planReadings = readingsData.filter(
                (r) => r.planId === plan.id,
              );
              const doneCount = planReadings.filter(
                (r) => r.completed !== false,
              ).length;
              const pct =
                planReadings.length > 0
                  ? Math.round((doneCount / planReadings.length) * 100)
                  : 0;
              const isConfirming = confirmDeletePlanId === plan.id;

              return (
                <Card
                  key={plan.id}
                  className="rounded-3xl border-border/70 bg-white/90 shadow-[var(--shadow-card)] dark:bg-card"
                >
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-heading text-lg font-semibold text-foreground">
                            {plan.title}
                          </h3>
                          <Badge
                            className={cn(
                              "rounded-full text-[11px]",
                              plan.status === "completed"
                                ? "bg-pastel-mint text-[#1D4E3B]"
                                : plan.status === "paused"
                                  ? "bg-pastel-peach text-[#6B3B1E]"
                                  : "bg-pastel-lavender text-[#3B3054]",
                            )}
                          >
                            {plan.status}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {plan.description}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {plan.startDate} → {plan.targetDate}
                        </span>
                        <span className="font-mono font-medium text-foreground">
                          {doneCount}/{planReadings.length} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-pastel-cream">
                        <div
                          className="h-full rounded-full bg-pastel-mint transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <Badge variant="outline" className="rounded-full text-[11px]">
                        {renderProfileLabel(plan.assignedTo)}
                      </Badge>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {plan.status !== "completed" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleTogglePlanStatus(plan)}
                            className="rounded-xl text-xs"
                          >
                            {plan.status === "paused" ? (
                              <>
                                <Play className="mr-1 size-3.5" />
                                Resume
                              </>
                            ) : (
                              <>
                                <Pause className="mr-1 size-3.5" />
                                Pause
                              </>
                            )}
                          </Button>
                        ) : null}

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingPlan(plan);
                            setPlanDialogOpen(true);
                          }}
                          className="rounded-xl text-xs"
                        >
                          <Pencil className="mr-1 size-3.5" />
                          Edit
                        </Button>

                        {isConfirming ? (
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() => void handleDeletePlan(plan.id)}
                              className="rounded-xl text-xs"
                            >
                              Confirm Delete
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDeletePlanId(null)}
                              className="rounded-xl text-xs"
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeletePlanId(plan.id)}
                            aria-label={`Delete ${plan.title}`}
                            className="rounded-xl text-xs text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        (() => {
          const rows =
            activeTab === "today"
              ? timeline.today
              : activeTab === "upcoming"
                ? timeline.upcoming.slice(0, 60)
                : timeline.history.slice(0, 60);

          if (rows.length === 0) {
            return (
              <EmptyState
                icon={<BookOpen className="size-5" />}
                title={
                  activeTab === "today"
                    ? `No readings scheduled for ${selectedDate}`
                    : activeTab === "upcoming"
                      ? "No upcoming readings scheduled"
                      : "No reading history yet"
                }
                description="Create a reading plan or log a standalone Bible reading to begin building your shared rhythm."
                action={
                  <Button
                    type="button"
                    onClick={() => {
                      setEditingReading(null);
                      setReadingDialogOpen(true);
                    }}
                    className="rounded-2xl bg-pastel-mint text-[#1D4E3B]"
                  >
                    <Plus className="mr-1.5 size-4" />
                    Log a Reading
                  </Button>
                }
              />
            );
          }

          return <div className="space-y-3">{rows.map(renderReadingRow)}</div>;
        })()
      )}

      {planDialogOpen ? (
        <ReadingPlanDialog
          key={editingPlan?.id ?? "new-plan"}
          open={planDialogOpen}
          editingPlan={editingPlan}
          onClose={() => {
            setPlanDialogOpen(false);
            setEditingPlan(null);
          }}
        />
      ) : null}

      {readingDialogOpen ? (
        <StandaloneReadingDialog
          key={editingReading?.id ?? `new-reading-${selectedDate}`}
          open={readingDialogOpen}
          defaultDate={selectedDate}
          editingReading={editingReading}
          onClose={() => {
            setReadingDialogOpen(false);
            setEditingReading(null);
          }}
        />
      ) : null}
    </PlannerShell>
  );
}
