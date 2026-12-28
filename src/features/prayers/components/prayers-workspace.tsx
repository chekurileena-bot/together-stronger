"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Archive,
  ArchiveRestore,
  BookHeart,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  HeartHandshake,
  Link2,
  Lock,
  MessageSquarePlus,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Tag,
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
import { prayersRepository } from "@/lib/database/repositories/prayers.repository";
import type {
  PrayerJournalEntryRecord,
  PrayerJournalType,
  PrayerLogRecord,
  PrayerPriority,
  PrayerRequestRecord,
  PrayerStatus,
  PrayerUpdateRecord,
  ProfileId,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import {
  computeDailyPrayerStats,
  filterPrayerJournalEntries,
  filterPrayerRequests,
  getPrayerLocalDateIso,
  isPrayerRelevantToProfile,
  PRAYER_CATEGORIES,
  PRAYER_JOURNAL_TYPES,
  PRAYER_PRIORITIES,
  resolvePrayerDate,
  resolvePrayerPriority,
  resolvePrayerStatus,
} from "../logic";
import { AnswerPrayerDialog } from "./answer-prayer-dialog";
import { DailyPrayerTrackerCard } from "./daily-prayer-tracker-card";
import { PrayerJournalDialog } from "./prayer-journal-dialog";
import { PrayerRequestDialog } from "./prayer-request-dialog";

const emptySubscribe = () => () => {};

type PrayersTab = "requests" | "answered" | "journal";

const PRIORITY_BADGE_STYLES: Record<PrayerPriority, string> = {
  high: "bg-pastel-pink text-[#6B2532]",
  medium: "bg-pastel-peach text-[#6B3B1E]",
  low: "bg-pastel-blue text-[#1F3A5F]",
};

const JOURNAL_TYPE_BADGE: Record<PrayerJournalType, string> = {
  prayer_reflection: "bg-pastel-lavender text-[#3B3054]",
  gratitude: "bg-pastel-mint text-[#1D4E3B]",
  spiritual_reflection: "bg-pastel-cream text-foreground",
};

export function PrayersWorkspace() {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;
  const activeProfileName =
    activeProfileId === "female"
      ? settings.profiles.female.displayName
      : settings.profiles.male.displayName;

  const clientToday = useSyncExternalStore(
    emptySubscribe,
    () => getPrayerLocalDateIso(),
    () => "",
  );
  const effectiveToday = clientToday || "2026-12-26";

  const [dateOverride, setDateOverride] = useState<string | null>(null);
  const trackerDate = dateOverride ?? effectiveToday;

  const [activeTab, setActiveTab] = useState<PrayersTab>("requests");
  const [searchQuery, setSearchQuery] = useState("");

  // Prayer Request filters
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | PrayerStatus>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | PrayerPriority>(
    "all",
  );
  const [dateFilter, setDateFilter] = useState("");
  const [profileFilter, setProfileFilter] = useState<
    "all" | ProfileId | "both"
  >("all");

  // Prayer Journal filters
  const [journalTypeFilter, setJournalTypeFilter] = useState<
    "all" | PrayerJournalType
  >("all");
  const [journalCategoryFilter, setJournalCategoryFilter] = useState("all");
  const [journalDateFilter, setJournalDateFilter] = useState("");
  const [journalProfileFilter, setJournalProfileFilter] = useState<
    "all" | ProfileId | "both"
  >("all");
  const [journalPrayerFilter, setJournalPrayerFilter] = useState("all");

  // Dialog & inline states
  const [prayerDialogOpen, setPrayerDialogOpen] = useState(false);
  const [editingPrayer, setEditingPrayer] =
    useState<PrayerRequestRecord | null>(null);
  const [answeringPrayer, setAnsweringPrayer] =
    useState<PrayerRequestRecord | null>(null);

  const [journalDialogOpen, setJournalDialogOpen] = useState(false);
  const [editingJournal, setEditingJournal] =
    useState<PrayerJournalEntryRecord | null>(null);

  const [expandedPrayerIds, setExpandedPrayerIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [updateDrafts, setUpdateDrafts] = useState<Record<string, string>>({});
  const [confirmDeletePrayerId, setConfirmDeletePrayerId] = useState<
    string | null
  >(null);
  const [confirmDeleteJournalId, setConfirmDeleteJournalId] = useState<
    string | null
  >(null);

  const { data: prayersData, isLoading: prayersLoading } = useLiveQuery<
    PrayerRequestRecord[]
  >(
    () => prayersRepository.prayerRequests.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const { data: updatesData } = useLiveQuery<PrayerUpdateRecord[]>(
    () => prayersRepository.prayerUpdates.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const { data: logsData } = useLiveQuery<PrayerLogRecord[]>(
    () => prayersRepository.prayerLogs.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const { data: journalData, isLoading: journalLoading } = useLiveQuery<
    PrayerJournalEntryRecord[]
  >(
    () => prayersRepository.prayerJournalEntries.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const relevantPrayers = prayersData.filter((p) =>
    isPrayerRelevantToProfile(p, activeProfileId),
  );
  const prayersById = new Map(prayersData.map((p) => [p.id, p]));

  const updatesByPrayerId = new Map<string, PrayerUpdateRecord[]>();
  for (const upd of updatesData) {
    const arr = updatesByPrayerId.get(upd.prayerRequestId) ?? [];
    arr.push(upd);
    updatesByPrayerId.set(upd.prayerRequestId, arr);
  }
  for (const arr of updatesByPrayerId.values()) {
    arr.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }

  const activeCount = relevantPrayers.filter(
    (p) => resolvePrayerStatus(p) === "active",
  ).length;
  const answeredPrayers = relevantPrayers
    .filter((p) => resolvePrayerStatus(p) === "answered")
    .sort((a, b) => (b.answeredAt ?? "").localeCompare(a.answeredAt ?? ""));
  const archivedCount = relevantPrayers.filter(
    (p) => resolvePrayerStatus(p) === "archived",
  ).length;

  const trackerStats = computeDailyPrayerStats(
    logsData,
    trackerDate,
    activeProfileId,
    "daily",
  );

  const filteredRequests = filterPrayerRequests(relevantPrayers, {
    query: searchQuery,
    category: categoryFilter,
    status: statusFilter,
    priority: priorityFilter,
    date: dateFilter,
    profileFilter,
  });

  const filteredAnswered = filterPrayerRequests(answeredPrayers, {
    query: searchQuery,
    category: categoryFilter,
    status: "answered",
    priority: "all",
    date: dateFilter,
    profileFilter,
  });

  const relevantJournals = journalData.filter((j) =>
    isPrayerRelevantToProfile(j, activeProfileId),
  );
  const filteredJournals = filterPrayerJournalEntries(relevantJournals, {
    query: searchQuery,
    entryType: journalTypeFilter,
    category: journalCategoryFilter,
    date: journalDateFilter,
    profileFilter: journalProfileFilter,
    linkedPrayerId: journalPrayerFilter,
  });

  function renderProfileLabel(assignedTo?: ProfileId | "both") {
    if (assignedTo === "female") return settings.profiles.female.displayName;
    if (assignedTo === "male") return settings.profiles.male.displayName;
    return "Both";
  }

  function toggleExpanded(prayerId: string) {
    setExpandedPrayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(prayerId)) next.delete(prayerId);
      else next.add(prayerId);
      return next;
    });
  }

  async function handleAddUpdate(prayerId: string) {
    const note = (updateDrafts[prayerId] ?? "").trim();
    if (!note) return;
    await prayersRepository.addPrayerUpdate(
      prayerId,
      note,
      false,
      effectiveToday,
      activeProfileId,
    );
    setUpdateDrafts((prev) => ({ ...prev, [prayerId]: "" }));
  }

  async function handleReopenPrayer(prayerId: string) {
    await prayersRepository.reopenPrayer(
      prayerId,
      "Reopened for continued prayer.",
      effectiveToday,
      activeProfileId,
    );
  }

  async function handleToggleArchive(prayer: PrayerRequestRecord) {
    const currentStatus = resolvePrayerStatus(prayer);
    const nextStatus: PrayerStatus =
      currentStatus === "archived"
        ? prayer.answered
          ? "answered"
          : "active"
        : "archived";
    await prayersRepository.prayerRequests.update(
      prayer.id,
      { status: nextStatus },
      activeProfileId,
    );
  }

  async function handleDeletePrayer(prayerId: string) {
    await prayersRepository.deletePrayerWithUpdates(prayerId);
    setConfirmDeletePrayerId(null);
  }

  async function handleDeleteJournal(entryId: string) {
    await prayersRepository.prayerJournalEntries.delete(entryId);
    setConfirmDeleteJournalId(null);
  }

  function renderPrayerCard(prayer: PrayerRequestRecord) {
    const status = resolvePrayerStatus(prayer);
    const priority = resolvePrayerPriority(prayer);
    const createdDate = resolvePrayerDate(prayer);
    const updates = updatesByPrayerId.get(prayer.id) ?? [];
    const isExpanded = expandedPrayerIds.has(prayer.id);
    const isConfirmingDelete = confirmDeletePrayerId === prayer.id;

    return (
      <Card
        key={prayer.id}
        className={cn(
          "rounded-3xl border border-border/70 shadow-[var(--shadow-card)] transition-all",
          status === "answered"
            ? "bg-pastel-mint/35 dark:bg-card"
            : status === "archived"
              ? "bg-muted/35 dark:bg-card/70"
              : "bg-white/90 dark:bg-card",
        )}
      >
        <CardContent className="space-y-3 p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  className={cn(
                    "rounded-full text-[11px] capitalize",
                    status === "answered"
                      ? "bg-pastel-mint text-[#1D4E3B]"
                      : status === "archived"
                        ? "bg-muted text-muted-foreground"
                        : "bg-pastel-lavender text-[#3B3054]",
                  )}
                >
                  {status}
                </Badge>
                <Badge
                  className={cn(
                    "rounded-full text-[11px] capitalize",
                    PRIORITY_BADGE_STYLES[priority],
                  )}
                >
                  {priority} priority
                </Badge>
                <Badge variant="outline" className="rounded-full text-[11px]">
                  {prayer.category}
                </Badge>
                <Badge variant="outline" className="rounded-full text-[11px]">
                  {renderProfileLabel(prayer.assignedTo)}
                </Badge>
                {prayer.visibility === "private" ? (
                  <Badge
                    variant="outline"
                    className="rounded-full bg-pastel-pink/70 text-[11px] text-[#6B2532]"
                  >
                    <Lock className="mr-1 size-3" />
                    Private
                  </Badge>
                ) : null}
              </div>

              <h3 className="font-heading text-lg font-semibold text-foreground">
                {prayer.title}
              </h3>

              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-3.5" />
                  Created: {createdDate}
                </span>
                {prayer.targetDate ? (
                  <span>Target: {prayer.targetDate}</span>
                ) : null}
                {status === "answered" && prayer.answeredAt ? (
                  <span className="font-medium text-[#1D4E3B]">
                    Answered: {prayer.answeredAt.slice(0, 10)}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              {status === "active" ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setAnsweringPrayer(prayer)}
                  className="rounded-xl bg-pastel-mint text-xs font-semibold text-[#1D4E3B] hover:bg-pastel-mint/90"
                >
                  <CheckCircle2 className="mr-1 size-3.5" />
                  Mark Answered
                </Button>
              ) : null}

              {status === "answered" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleReopenPrayer(prayer.id)}
                  className="rounded-xl text-xs"
                >
                  <RotateCcw className="mr-1 size-3.5" />
                  Reopen
                </Button>
              ) : null}

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleToggleArchive(prayer)}
                aria-label={
                  status === "archived"
                    ? `Restore ${prayer.title}`
                    : `Archive ${prayer.title}`
                }
                className="rounded-xl text-xs"
              >
                {status === "archived" ? (
                  <ArchiveRestore className="size-3.5" />
                ) : (
                  <Archive className="size-3.5" />
                )}
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditingPrayer(prayer);
                  setPrayerDialogOpen(true);
                }}
                aria-label={`Edit ${prayer.title}`}
                className="rounded-xl text-xs"
              >
                <Pencil className="size-3.5" />
              </Button>

              {isConfirmingDelete ? (
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => void handleDeletePrayer(prayer.id)}
                    className="rounded-xl text-xs"
                  >
                    Confirm
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmDeletePrayerId(null)}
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
                  onClick={() => setConfirmDeletePrayerId(prayer.id)}
                  aria-label={`Delete ${prayer.title}`}
                  className="rounded-xl text-xs text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </div>
          </div>

          {prayer.details ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              {prayer.details}
            </p>
          ) : null}

          {status === "answered" && prayer.testimony ? (
            <div className="rounded-2xl border border-primary/20 bg-pastel-mint/55 p-3.5 text-xs text-[#1D4E3B]">
              <p className="flex items-center gap-1.5 font-semibold">
                <Sparkles className="size-3.5" />
                Personal Testimony
              </p>
              <p className="mt-1 leading-relaxed">{prayer.testimony}</p>
            </div>
          ) : null}

          {/* Collapsible update history & add update box */}
          <div className="border-t border-border/50 pt-2.5">
            <button
              type="button"
              onClick={() => toggleExpanded(prayer.id)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground hover:underline"
            >
              <MessageSquarePlus className="size-3.5" />
              Prayer Updates ({updates.length})
              {isExpanded ? (
                <ChevronUp className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
            </button>

            {isExpanded ? (
              <div className="mt-3 space-y-2.5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleAddUpdate(prayer.id);
                  }}
                  className="flex flex-col gap-2 sm:flex-row"
                >
                  <Input
                    value={updateDrafts[prayer.id] ?? ""}
                    onChange={(e) =>
                      setUpdateDrafts((prev) => ({
                        ...prev,
                        [prayer.id]: e.target.value,
                      }))
                    }
                    placeholder="Add a prayer progress update or encouragement..."
                    className="h-9 flex-1 rounded-xl bg-white/90 text-xs dark:bg-background"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    className="rounded-xl text-xs"
                  >
                    Add Update
                  </Button>
                </form>

                {updates.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No prayer updates recorded yet.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {updates.map((u) => (
                      <li
                        key={u.id}
                        className="rounded-2xl bg-pastel-cream/75 px-3 py-2 text-xs dark:bg-background/60"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span>{u.date}</span>
                          {u.marksAnswered ? (
                            <Badge className="rounded-full bg-pastel-mint text-[10px] text-[#1D4E3B]">
                              Marked Answered
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-foreground">{u.note}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <PlannerShell
      selectedDate={trackerDate}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      className="gap-6"
    >
      {/* Header */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border/70 bg-gradient-to-br from-pastel-lavender/60 via-white/90 to-pastel-pink/45 p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
            Faith · Prayer &amp; Answered Prayers
          </Badge>
          <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
            Prayer Requests, Tracker &amp; Journal
          </h1>
          <p className="text-sm text-muted-foreground">
            Lift up shared requests, stay consistent daily, celebrate answered
            testimonies, and keep spiritual reflections together.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setEditingJournal(null);
              setJournalDialogOpen(true);
            }}
            className="rounded-2xl bg-white/85 dark:bg-card"
          >
            <BookHeart className="mr-1.5 size-4" />
            New Prayer Journal
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEditingPrayer(null);
              setPrayerDialogOpen(true);
            }}
            className="rounded-2xl bg-pastel-lavender text-[#3B3054] hover:bg-pastel-lavender/90"
          >
            <Plus className="mr-1.5 size-4" />
            New Prayer Request
          </Button>
        </div>
      </section>

      {/* Summary KPI strip */}
      <section
        aria-label="Prayer summary metrics"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        <Card className="rounded-3xl border-border/70 bg-pastel-lavender/55 shadow-[var(--shadow-card)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Active Prayers</p>
            <p className="mt-1 font-heading text-2xl font-semibold text-foreground">
              {activeCount}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/70 bg-pastel-mint/60 shadow-[var(--shadow-card)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Answered Prayers</p>
            <p className="mt-1 font-heading text-2xl font-semibold text-foreground">
              {answeredPrayers.length}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/70 bg-pastel-cream/80 shadow-[var(--shadow-card)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Archived</p>
            <p className="mt-1 font-heading text-2xl font-semibold text-foreground">
              {archivedCount}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/70 bg-pastel-pink/55 shadow-[var(--shadow-card)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Prayer Streak</p>
            <p className="mt-1 flex items-center gap-1.5 font-heading text-2xl font-semibold text-foreground">
              <Flame className="size-5 text-[#9A3A50]" />
              {trackerStats.currentStreak}d
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/70 bg-pastel-blue/55 shadow-[var(--shadow-card)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Journal Entries</p>
            <p className="mt-1 font-heading text-2xl font-semibold text-foreground">
              {relevantJournals.length}
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Daily Prayer Tracker */}
      <DailyPrayerTrackerCard
        selectedDate={trackerDate}
        todayIso={effectiveToday}
        activeProfileId={activeProfileId}
        activeProfileName={activeProfileName}
        stats={trackerStats}
        onChangeDate={setDateOverride}
      />

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            {
              id: "requests",
              label: `Prayer Requests (${relevantPrayers.length})`,
            },
            {
              id: "answered",
              label: `Answered Prayers (${answeredPrayers.length})`,
            },
            {
              id: "journal",
              label: `Prayer Journal (${relevantJournals.length})`,
            },
          ] as Array<{ id: PrayersTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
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

      {activeTab === "journal" ? (
        <section className="space-y-4">
          {/* Journal Filters */}
          <Card className="rounded-3xl border-border/70 bg-white/85 shadow-[var(--shadow-card)] dark:bg-card">
            <CardContent className="flex flex-wrap items-center gap-2 p-4">
              <select
                aria-label="Filter journal by type"
                value={journalTypeFilter}
                onChange={(e) =>
                  setJournalTypeFilter(
                    e.target.value as "all" | PrayerJournalType,
                  )
                }
                className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
              >
                <option value="all">All journal types</option>
                {PRAYER_JOURNAL_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter journal by category"
                value={journalCategoryFilter}
                onChange={(e) => setJournalCategoryFilter(e.target.value)}
                className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
              >
                <option value="all">All categories</option>
                {PRAYER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <Input
                type="date"
                aria-label="Filter journal by date"
                value={journalDateFilter}
                onChange={(e) => setJournalDateFilter(e.target.value)}
                className="h-9 w-36 rounded-xl bg-white/90 text-xs dark:bg-background"
              />
              {journalDateFilter ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setJournalDateFilter("")}
                  className="rounded-xl text-xs"
                >
                  Clear date
                </Button>
              ) : null}

              <select
                aria-label="Filter journal by profile"
                value={journalProfileFilter}
                onChange={(e) =>
                  setJournalProfileFilter(
                    e.target.value as "all" | ProfileId | "both",
                  )
                }
                className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
              >
                <option value="all">All profiles</option>
                <option value="both">Both</option>
                <option value="female">
                  {settings.profiles.female.displayName}
                </option>
                <option value="male">
                  {settings.profiles.male.displayName}
                </option>
              </select>

              <select
                aria-label="Filter journal by linked prayer"
                value={journalPrayerFilter}
                onChange={(e) => setJournalPrayerFilter(e.target.value)}
                className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
              >
                <option value="all">All linked prayers</option>
                {relevantPrayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    Linked: {p.title}
                  </option>
                ))}
              </select>
            </CardContent>
          </Card>

          {journalLoading ? (
            <LoadingState variant="list" />
          ) : filteredJournals.length === 0 ? (
            <EmptyState
              icon={<BookHeart className="size-5" />}
              accentClassName="bg-pastel-pink text-[#6B2532]"
              title="No prayer journal entries yet"
              description="Write daily prayer reflections, gratitude entries, or spiritual thoughts linked to your prayer requests."
              action={
                <Button
                  type="button"
                  onClick={() => {
                    setEditingJournal(null);
                    setJournalDialogOpen(true);
                  }}
                  className="rounded-2xl bg-pastel-pink text-[#6B2532]"
                >
                  <Plus className="mr-1.5 size-4" />
                  Write Prayer Journal Entry
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredJournals.map((entry) => {
                const linkedPrayer = entry.linkedPrayerId
                  ? prayersById.get(entry.linkedPrayerId)
                  : undefined;
                const typeLabel =
                  PRAYER_JOURNAL_TYPES.find((t) => t.value === entry.entryType)
                    ?.label ?? entry.entryType;
                const isConfirming = confirmDeleteJournalId === entry.id;

                return (
                  <Card
                    key={entry.id}
                    className="rounded-3xl border border-border/70 bg-white/90 shadow-[var(--shadow-card)] dark:bg-card"
                  >
                    <CardContent className="flex h-full flex-col justify-between gap-3 p-5">
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              className={cn(
                                "rounded-full text-[11px]",
                                JOURNAL_TYPE_BADGE[entry.entryType],
                              )}
                            >
                              {typeLabel}
                            </Badge>
                            <Badge
                              variant="outline"
                              className="rounded-full text-[11px]"
                            >
                              {entry.category}
                            </Badge>
                            {entry.visibility === "private" ? (
                              <Badge
                                variant="outline"
                                className="rounded-full bg-pastel-pink/70 text-[11px] text-[#6B2532]"
                              >
                                <Lock className="mr-1 size-3" />
                                Private
                              </Badge>
                            ) : null}
                          </div>

                          <span className="text-[11px] text-muted-foreground">
                            {entry.date}
                          </span>
                        </div>

                        <h3 className="font-heading text-lg font-semibold text-foreground">
                          {entry.title}
                        </h3>

                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                          {entry.content}
                        </p>

                        {linkedPrayer ? (
                          <div className="flex items-center gap-1.5 rounded-2xl bg-pastel-lavender/40 px-3 py-2 text-xs text-[#3B3054]">
                            <Link2 className="size-3.5 shrink-0" />
                            <span className="truncate">
                              Prayer: {linkedPrayer.title}
                            </span>
                          </div>
                        ) : null}

                        {entry.tags.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Tag className="size-3 text-muted-foreground" />
                            {entry.tags.map((tag) => (
                              <Badge
                                key={tag}
                                variant="outline"
                                className="rounded-full bg-pastel-cream/70 text-[10px]"
                              >
                                #{tag}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-3">
                        <Badge
                          variant="outline"
                          className="rounded-full text-[11px]"
                        >
                          {renderProfileLabel(entry.assignedTo)}
                        </Badge>

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingJournal(entry);
                              setJournalDialogOpen(true);
                            }}
                            aria-label={`Edit ${entry.title}`}
                            className="rounded-xl px-2 text-xs text-muted-foreground"
                          >
                            <Pencil className="size-3.5" />
                          </Button>

                          {isConfirming ? (
                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                onClick={() =>
                                  void handleDeleteJournal(entry.id)
                                }
                                className="rounded-xl text-xs"
                              >
                                Confirm
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setConfirmDeleteJournalId(null)}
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
                              onClick={() =>
                                setConfirmDeleteJournalId(entry.id)
                              }
                              aria-label={`Delete ${entry.title}`}
                              className="rounded-xl px-2 text-xs text-muted-foreground hover:text-destructive"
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
          )}
        </section>
      ) : (
        <section className="space-y-4">
          {/* Request / Answered Filter Bar */}
          <Card className="rounded-3xl border-border/70 bg-white/85 shadow-[var(--shadow-card)] dark:bg-card">
            <CardContent className="flex flex-wrap items-center gap-2 p-4">
              <select
                aria-label="Filter prayers by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
              >
                <option value="all">All categories</option>
                {PRAYER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              {activeTab === "requests" ? (
                <>
                  <select
                    aria-label="Filter prayers by status"
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as "all" | PrayerStatus)
                    }
                    className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
                  >
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="answered">Answered</option>
                    <option value="archived">Archived</option>
                  </select>

                  <select
                    aria-label="Filter prayers by priority"
                    value={priorityFilter}
                    onChange={(e) =>
                      setPriorityFilter(
                        e.target.value as "all" | PrayerPriority,
                      )
                    }
                    className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
                  >
                    <option value="all">All priorities</option>
                    {PRAYER_PRIORITIES.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </>
              ) : null}

              <Input
                type="date"
                aria-label="Filter prayers by date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="h-9 w-36 rounded-xl bg-white/90 text-xs dark:bg-background"
              />
              {dateFilter ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setDateFilter("")}
                  className="rounded-xl text-xs"
                >
                  Clear date
                </Button>
              ) : null}

              <select
                aria-label="Filter prayers by profile"
                value={profileFilter}
                onChange={(e) =>
                  setProfileFilter(
                    e.target.value as "all" | ProfileId | "both",
                  )
                }
                className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
              >
                <option value="all">All profiles</option>
                <option value="both">Both</option>
                <option value="female">
                  {settings.profiles.female.displayName}
                </option>
                <option value="male">
                  {settings.profiles.male.displayName}
                </option>
              </select>
            </CardContent>
          </Card>

          {activeTab === "answered" && answeredPrayers.length > 0 ? (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#1D4E3B]">
                <Sparkles className="size-3.5" />
                Recently Answered Prayers
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {answeredPrayers.slice(0, 3).map((ap) => (
                  <div
                    key={ap.id}
                    className="rounded-2xl border border-primary/20 bg-pastel-mint/55 p-3.5 text-xs"
                  >
                    <p className="font-semibold text-[#1D4E3B]">{ap.title}</p>
                    <p className="mt-1 text-[11px] text-[#1D4E3B]/80">
                      Answered {ap.answeredAt?.slice(0, 10) ?? ""}
                    </p>
                    {ap.testimony ? (
                      <p className="mt-1.5 line-clamp-2 text-[#1D4E3B]/90">
                        &ldquo;{ap.testimony}&rdquo;
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {prayersLoading ? (
            <LoadingState variant="list" />
          ) : (activeTab === "requests" ? filteredRequests : filteredAnswered)
              .length === 0 ? (
            <EmptyState
              icon={<HeartHandshake className="size-5" />}
              accentClassName="bg-pastel-lavender text-[#3B3054]"
              title={
                activeTab === "answered"
                  ? "No answered prayers match your filters yet"
                  : "No prayer requests match your filters"
              }
              description={
                activeTab === "answered"
                  ? "When prayers are answered, record a testimony here so you can celebrate God's faithfulness together."
                  : "Add a shared or personal prayer request to begin praying together."
              }
              action={
                <Button
                  type="button"
                  onClick={() => {
                    setEditingPrayer(null);
                    setPrayerDialogOpen(true);
                  }}
                  className="rounded-2xl bg-pastel-lavender text-[#3B3054]"
                >
                  <Plus className="mr-1.5 size-4" />
                  Add Prayer Request
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {(activeTab === "requests"
                ? filteredRequests
                : filteredAnswered
              ).map(renderPrayerCard)}
            </div>
          )}
        </section>
      )}

      {prayerDialogOpen ? (
        <PrayerRequestDialog
          key={editingPrayer?.id ?? `new-prayer-${effectiveToday}`}
          open={prayerDialogOpen}
          defaultDate={effectiveToday}
          editingPrayer={editingPrayer}
          onClose={() => {
            setPrayerDialogOpen(false);
            setEditingPrayer(null);
          }}
        />
      ) : null}

      <AnswerPrayerDialog
        key={answeringPrayer?.id ?? "answer-dialog"}
        prayer={answeringPrayer}
        defaultDate={effectiveToday}
        onClose={() => setAnsweringPrayer(null)}
      />

      {journalDialogOpen ? (
        <PrayerJournalDialog
          key={editingJournal?.id ?? `new-pj-${effectiveToday}`}
          open={journalDialogOpen}
          defaultDate={effectiveToday}
          prayers={relevantPrayers}
          editingEntry={editingJournal}
          onClose={() => {
            setJournalDialogOpen(false);
            setEditingJournal(null);
          }}
        />
      ) : null}
    </PlannerShell>
  );
}
