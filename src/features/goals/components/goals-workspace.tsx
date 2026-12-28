"use client";

import { useState, useSyncExternalStore } from "react";
import { Plus, Target } from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getLocalDateIso } from "@/features/dashboard/metrics";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { goalsRepository } from "@/lib/database/repositories/goals.repository";
import { tasksRepository } from "@/lib/database/repositories/tasks.repository";
import type {
  AchievementRecord,
  GoalRecord,
  ProfileId,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import { GOAL_CATEGORIES } from "../logic";
import { GoalFormDialog } from "./goal-form-dialog";
import { GoalItemCard } from "./goal-item-card";
import { GoalProgressDialog } from "./goal-progress-dialog";
import { MonthlyGoalReview } from "./monthly-goal-review";

const emptySubscribe = () => () => {};

export function GoalsWorkspace() {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;

  const todayIso = useSyncExternalStore(
    emptySubscribe,
    () => getLocalDateIso(),
    () => "",
  );
  const currentMonth = (todayIso || "2026-12-01").slice(0, 7);

  const [tab, setTab] = useState<"active" | "review">("active");
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const activeMonth = selectedMonth ?? currentMonth;
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [profileFilter, setProfileFilter] = useState<"all" | ProfileId | "both">(
    "all",
  );
  const [searchQuery, setSearchQuery] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalRecord | null>(null);
  const [progressGoal, setProgressGoal] = useState<GoalRecord | null>(null);

  const { data: goals, isLoading } = useLiveQuery<GoalRecord[]>(
    () => goalsRepository.goals.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const { data: achievements } = useLiveQuery<AchievementRecord[]>(
    () => tasksRepository.achievements.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const filteredGoals = goals.filter((goal) => {
    if (activeMonth && goal.month !== activeMonth) return false;
    if (
      categoryFilter !== "all" &&
      goal.category.toLowerCase() !== categoryFilter.toLowerCase()
    ) {
      return false;
    }
    if (profileFilter !== "all" && goal.assignedTo !== profileFilter) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const hay = `${goal.title} ${goal.description ?? ""} ${goal.category} ${goal.unit}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  async function handleDelete(goalId: string) {
    await goalsRepository.deleteGoalWithProgress(goalId);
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
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-pastel-mint text-[#244A3A] shadow-[var(--shadow-soft)]">
            <Target className="size-5" />
          </span>
          <div>
            <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
              Monthly Goals
            </h1>
            <p className="text-sm text-muted-foreground">
              Shared &amp; individual monthly targets with numeric/percentage
              tracking, milestones, history, and reviews.
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => {
            setEditingGoal(null);
            setFormOpen(true);
          }}
          className="h-10 rounded-2xl bg-primary px-4 text-primary-foreground shadow-[var(--shadow-soft)] hover:bg-primary/90"
        >
          <Plus className="mr-1.5 size-4" />
          Create Goal
        </Button>
      </header>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border/70 bg-white/80 p-4 shadow-[var(--shadow-soft)] dark:bg-card/90">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab("active")}
            className={cn(
              "rounded-2xl px-4 py-2 text-xs font-semibold transition-all",
              tab === "active"
                ? "bg-pastel-mint text-[#244A3A] shadow-xs"
                : "bg-pastel-cream/70 text-muted-foreground dark:bg-muted/25",
            )}
          >
            Goals &amp; Progress
          </button>
          <button
            type="button"
            onClick={() => setTab("review")}
            className={cn(
              "rounded-2xl px-4 py-2 text-xs font-semibold transition-all",
              tab === "review"
                ? "bg-pastel-lavender text-[#3B3054] shadow-xs"
                : "bg-pastel-cream/70 text-muted-foreground dark:bg-muted/25",
            )}
          >
            Monthly Review
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="month"
            aria-label="Filter by month"
            value={activeMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-9 w-40 rounded-xl bg-white/90 text-xs dark:bg-card"
          />

          {tab === "active" ? (
            <>
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
              >
                <option value="all">Category: All</option>
                {GOAL_CATEGORIES.map((cat) => (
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
                className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
              >
                <option value="all">Assigned: Everyone</option>
                <option value="both">Both</option>
                <option value="female">
                  {settings.profiles.female.displayName}
                </option>
                <option value="male">
                  {settings.profiles.male.displayName}
                </option>
              </select>
            </>
          ) : null}
        </div>
      </section>

      {isLoading ? (
        <LoadingState variant="list" />
      ) : tab === "review" ? (
        <MonthlyGoalReview
          monthIso={activeMonth}
          goals={goals}
          achievements={achievements}
          activeProfileId={activeProfileId}
        />
      ) : filteredGoals.length === 0 ? (
        <EmptyState
          icon={<Target className="size-5" />}
          accentClassName="bg-pastel-mint text-[#244A3A]"
          title={`No goals set for ${activeMonth}`}
          description="Create a monthly goal (e.g., Read 4 Bible chapters daily, Save ₹3,000, or Complete 20 assignments)."
          action={
            <Button
              type="button"
              onClick={() => {
                setEditingGoal(null);
                setFormOpen(true);
              }}
              className="rounded-2xl bg-primary text-primary-foreground"
            >
              <Plus className="mr-1.5 size-4" />
              Create Monthly Goal
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredGoals.map((goal) => (
            <GoalItemCard
              key={goal.id}
              goal={goal}
              femaleName={settings.profiles.female.displayName}
              maleName={settings.profiles.male.displayName}
              onUpdateProgress={(item) => setProgressGoal(item)}
              onEdit={(item) => {
                setEditingGoal(item);
                setFormOpen(true);
              }}
              onDelete={(id) => void handleDelete(id)}
            />
          ))}
        </div>
      )}

      {formOpen ? (
        <GoalFormDialog
          key={editingGoal?.id ?? "new"}
          open={formOpen}
          editingGoal={editingGoal}
          defaultMonth={activeMonth}
          onClose={() => {
            setFormOpen(false);
            setEditingGoal(null);
          }}
        />
      ) : null}

      {progressGoal ? (
        <GoalProgressDialog
          key={progressGoal.id}
          goal={progressGoal}
          onClose={() => setProgressGoal(null)}
        />
      ) : null}
    </PlannerShell>
  );
}
