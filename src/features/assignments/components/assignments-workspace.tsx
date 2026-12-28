"use client";

import { useState, useSyncExternalStore } from "react";
import { GraduationCap, Plus, Search } from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getLocalDateIso } from "@/features/dashboard/metrics";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { tasksRepository } from "@/lib/database/repositories/tasks.repository";
import type {
  AssignmentRecord,
  AssignmentStatus,
  ProfileId,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import {
  filterAssignments,
  getAssignmentEffectiveStatus,
  listUniqueSubjects,
  type AssignmentViewTab,
} from "../logic";
import { AssignmentCalendarView } from "./assignment-calendar-view";
import { AssignmentFormDialog } from "./assignment-form-dialog";
import { AssignmentItemCard } from "./assignment-item-card";

const emptySubscribe = () => () => {};

const TABS: { key: AssignmentViewTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "upcoming", label: "Upcoming Deadlines" },
  { key: "overdue", label: "Overdue" },
  { key: "completed", label: "Completed" },
  { key: "submitted", label: "Submitted" },
  { key: "calendar", label: "Calendar View" },
];

export function AssignmentsWorkspace() {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;

  const todayIso = useSyncExternalStore(
    emptySubscribe,
    () => getLocalDateIso(),
    () => "",
  );
  const effectiveToday = todayIso || "2026-01-01";

  const [tab, setTab] = useState<AssignmentViewTab>("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [profileFilter, setProfileFilter] = useState<"all" | ProfileId | "both">(
    "all",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AssignmentRecord | null>(null);

  const { data: assignments, isLoading } = useLiveQuery<AssignmentRecord[]>(
    () => tasksRepository.assignments.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const subjects = listUniqueSubjects(assignments);
  const visible = filterAssignments(assignments, {
    tab,
    subjectFilter,
    profileFilter,
    searchQuery,
    todayIso: effectiveToday,
  });

  const overdueCount = assignments.filter(
    (a) => getAssignmentEffectiveStatus(a, effectiveToday) === "overdue",
  ).length;
  const upcomingCount = assignments.filter((a) => {
    const eff = getAssignmentEffectiveStatus(a, effectiveToday);
    return eff === "not_started" || eff === "in_progress";
  }).length;
  const completedCount = assignments.filter(
    (a) => a.status === "completed",
  ).length;
  const submittedCount = assignments.filter(
    (a) => a.status === "submitted",
  ).length;

  async function handleStatusChange(id: string, nextStatus: AssignmentStatus) {
    await tasksRepository.updateAssignmentStatus(id, nextStatus, {
      profileId: activeProfileId,
    });
  }

  async function handleDelete(id: string) {
    await tasksRepository.assignments.delete(id);
  }

  return (
    <PlannerShell
      selectedDate={todayIso || undefined}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      className="gap-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-pastel-blue text-[#263F59] shadow-[var(--shadow-soft)]">
            <GraduationCap className="size-5" />
          </span>
          <div>
            <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
              Academic Assignments
            </h1>
            <p className="text-sm text-muted-foreground">
              Track coursework deadlines, countdowns, attachments, and
              submission status separately from completion.
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
          className="h-10 rounded-2xl bg-primary px-4 text-primary-foreground shadow-[var(--shadow-soft)] hover:bg-primary/90"
        >
          <Plus className="mr-1.5 size-4" />
          Add Assignment
        </Button>
      </header>

      {/* Assignment Dashboard Summary */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/90">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Upcoming deadlines</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#263F59]">
              {upcomingCount}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/90">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Overdue</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#6B1D2F]">
              {overdueCount}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/90">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Completed (unsubmitted)</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#3B3054]">
              {completedCount}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/90">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Submitted</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#244A3A]">
              {submittedCount}
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Tabs + Filters */}
      <section className="space-y-3 rounded-3xl border border-border/70 bg-white/80 p-4 shadow-[var(--shadow-soft)] dark:bg-card/90">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "rounded-2xl px-3.5 py-2 text-xs font-semibold transition-all",
                tab === item.key
                  ? "bg-pastel-blue text-[#263F59] shadow-xs"
                  : "bg-pastel-cream/70 text-muted-foreground hover:text-foreground dark:bg-muted/25",
              )}
            >
              {item.label}
              {item.key === "overdue" && overdueCount > 0
                ? ` (${overdueCount})`
                : ""}
            </button>
          ))}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subject, title, notes..."
              className="h-9 rounded-xl bg-white/90 pl-8 text-xs dark:bg-card"
            />
          </div>

          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
          >
            <option value="all">Subject: All</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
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
            <option value="female">
              {settings.profiles.female.displayName}
            </option>
            <option value="male">{settings.profiles.male.displayName}</option>
            <option value="both">Both</option>
          </select>
        </div>
      </section>

      {isLoading ? (
        <LoadingState variant="list" />
      ) : tab === "calendar" ? (
        <AssignmentCalendarView
          assignments={visible}
          todayIso={effectiveToday}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="size-5" />}
          accentClassName="bg-pastel-blue text-[#263F59]"
          title="No assignments found"
          description="Add an academic assignment to track its countdown, attachments, completion, and submission date."
          action={
            <Button
              type="button"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
              className="rounded-2xl bg-primary text-primary-foreground"
            >
              <Plus className="mr-1.5 size-4" />
              Add Assignment
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <AssignmentItemCard
              key={item.id}
              assignment={item}
              todayIso={effectiveToday}
              femaleName={settings.profiles.female.displayName}
              maleName={settings.profiles.male.displayName}
              onChangeStatus={(id, nextStatus) =>
                void handleStatusChange(id, nextStatus)
              }
              onEdit={(record) => {
                setEditing(record);
                setDialogOpen(true);
              }}
              onDelete={(id) => void handleDelete(id)}
            />
          ))}
        </div>
      )}

      {dialogOpen ? (
        <AssignmentFormDialog
          key={editing?.id ?? "new"}
          open={dialogOpen}
          editingAssignment={editing}
          onClose={() => {
            setDialogOpen(false);
            setEditing(null);
          }}
        />
      ) : null}
    </PlannerShell>
  );
}
