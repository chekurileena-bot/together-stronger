"use client";

import { useState, useSyncExternalStore } from "react";
import { AlertCircle } from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { LoadingState } from "@/components/shared/loading-state";
import { LocalStorageNotice } from "@/features/workspace/components/local-storage-notice";
import { profilesRepository } from "@/lib/database/repositories/profiles.repository";
import type { ProfileId } from "@/lib/database/schema";
import { setActiveLocalProfile } from "@/lib/storage/local-storage";
import { getLocalDateIso } from "../metrics";
import { useDashboardData } from "../use-dashboard-data";
import { AssignmentDeadlineCard } from "./assignment-deadline-card";
import { BiblePromiseCard } from "./bible-promise-card";
import { BibleReadingDashboardCard } from "./bible-reading-card";
import { CalendarAchievementsDashboardCard } from "./calendar-achievements-dashboard-card";
import { DailyProgressCard } from "./daily-progress-card";
import { DashboardAnalyticsOverview } from "./dashboard-analytics-overview";
import { GoalCard } from "./goal-card";
import { HabitCard } from "./habit-card";
import { MealsMemoriesDashboardCard } from "./meals-memories-dashboard-card";
import { MemoryCard } from "./memory-card";
import { MotivationCard } from "./motivation-card";
import { PrayerCard } from "./prayer-card";
import { ProductivityDashboardCard } from "./productivity-dashboard-card";
import { ProfileCard } from "./profile-card";
import { QuickAddTaskDialog } from "./quick-add-task-dialog";
import { RecentBibleNotesCard } from "./recent-bible-notes-card";
import { RecentSavedVersesCard } from "./recent-saved-verses-card";
import { TaskCard } from "./task-card";
import { WeeklyChart } from "./weekly-chart";
import { WelcomeSection } from "./welcome-section";
import { WellnessDashboardCard } from "./wellness-dashboard-card";

const emptySubscribe = () => () => {};

export function DashboardView() {
  const clientTodayIso = useSyncExternalStore(
    emptySubscribe,
    () => getLocalDateIso(),
    () => "",
  );
  const [dateOverride, setDateOverride] = useState<string | null>(null);
  const selectedDate = dateOverride ?? clientTodayIso;
  const [searchQuery, setSearchQuery] = useState("");
  const [addTaskOpen, setAddTaskOpen] = useState(false);

  const { data, isLoading, error } = useDashboardData(
    selectedDate,
    searchQuery,
  );

  async function handleSelectProfile(profileId: ProfileId) {
    setActiveLocalProfile(profileId);
    await profilesRepository.switchActiveProfile(profileId);
  }

  return (
    <PlannerShell
      selectedDate={selectedDate}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      className="gap-6"
    >
      <WelcomeSection
        activeProfileName={data.activeProfileName}
        selectedDate={selectedDate}
        onChangeDate={setDateOverride}
        onOpenAddTask={() => setAddTaskOpen(true)}
      />

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-destructive/25 bg-pastel-pink/75 p-4 text-sm text-[#6B2532]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <LoadingState variant="card" />
            <LoadingState variant="card" />
          </div>
          <LoadingState variant="card" />
          <div className="grid gap-6 lg:grid-cols-2">
            <LoadingState variant="list" />
            <LoadingState variant="chart" />
          </div>
        </div>
      ) : (
        <>
          {/* B. Profile Cards */}
          <section
            aria-label="Partner profiles"
            className="grid gap-4 md:grid-cols-2"
          >
            <ProfileCard
              summary={data.profiles.female}
              isActive={data.activeProfileId === "female"}
              onSelectProfile={(id) => void handleSelectProfile(id)}
            />
            <ProfileCard
              summary={data.profiles.male}
              isActive={data.activeProfileId === "male"}
              onSelectProfile={(id) => void handleSelectProfile(id)}
            />
          </section>

          {/* C. Daily Progress */}
          <DailyProgressCard metrics={data.dailyProgress} />

          {/* D & E. Today's To-Do List + Habit Overview */}
          <section
            aria-label="Tasks and habits"
            className="grid gap-6 lg:grid-cols-2"
          >
            <TaskCard
              tasks={data.todayTasks}
              activeProfileId={data.activeProfileId}
              onOpenAddTask={() => setAddTaskOpen(true)}
            />
            <HabitCard
              habits={data.habitOverviews}
              selectedDate={selectedDate}
              activeProfileId={data.activeProfileId}
            />
          </section>

          {/* F & Assignments & Weekly Analytics */}
          <section
            aria-label="Goals, assignments, and analytics"
            className="grid gap-6 lg:grid-cols-2"
          >
            <GoalCard goals={data.monthlyGoals} />
            <AssignmentDeadlineCard
              assignments={data.upcomingAssignments}
              todayIso={selectedDate || getLocalDateIso()}
            />
          </section>

          <WeeklyChart
            data={data.weeklyChart}
            femaleName={data.profiles.female.profile.displayName}
            maleName={data.profiles.male.profile.displayName}
          />

          {/* Compact Analytics Overview with mini graphs & View All Analytics link */}
          <DashboardAnalyticsOverview analytics={data.analyticsOverview} />

          {/* Stage 11 Calendar Overview & Achievement Highlights */}
          <CalendarAchievementsDashboardCard
            summary={data.calendarAchievements}
          />

          {/* Stage 8 Wellness Overview */}
          <WellnessDashboardCard wellness={data.wellness} />

          {/* Stage 9 Meals & Memories Snapshot */}
          <MealsMemoriesDashboardCard data={data.mealsMemories} />

          {/* Stage 10 Productivity & Focus Timer Overview */}
          <ProductivityDashboardCard
            activeSession={data.productivityFocus.activeSession}
            recentSessions={data.productivityFocus.recentSessions}
            goalProgress={data.productivityFocus.goalProgress}
            activeProfileId={data.activeProfileId}
          />

          {/* G & H. Bible Promise + Daily Motivation */}
          <section
            aria-label="Faith and motivation"
            className="grid gap-6 lg:grid-cols-2"
          >
            <BiblePromiseCard
              latestVerse={data.biblePromise.latestVerse}
              isAutomaticPromise={data.biblePromise.isAutomaticPromise}
              latestNote={data.biblePromise.latestNote}
              readingsCount={data.biblePromise.readingsCount}
              readingMinutesSelectedDate={
                data.biblePromise.readingMinutesSelectedDate
              }
              activeProfileId={data.activeProfileId}
            />
            <MotivationCard
              quote={data.dailyQuote}
              activeProfileId={data.activeProfileId}
            />
          </section>

          {/* Faith & Scripture: Today's Bible Reading, Saved Verses, Recent Notes */}
          <section
            aria-label="Bible reading, saved verses, and study notes"
            className="grid gap-6 lg:grid-cols-3"
          >
            <BibleReadingDashboardCard
              todayReadings={data.biblePromise.todayReadings}
              stats={data.biblePromise.readingStats}
              activeProfileId={data.activeProfileId}
            />
            <RecentSavedVersesCard verses={data.biblePromise.recentVerses} />
            <RecentBibleNotesCard notes={data.biblePromise.recentNotes} />
          </section>

          {/* J & K. Recent Memories + Prayer Requests */}
          <section
            aria-label="Memories and prayers"
            className="grid gap-6 lg:grid-cols-2"
          >
            <MemoryCard memories={data.recentMemories} />
            <PrayerCard
              recent={data.prayers.recent}
              recentlyAnswered={data.prayers.recentlyAnswered}
              recentJournal={data.prayers.recentJournal}
              pendingCount={data.prayers.pendingCount}
              answeredCount={data.prayers.answeredCount}
              trackerStats={data.prayers.trackerStats}
              selectedDate={selectedDate}
              activeProfileId={data.activeProfileId}
            />
          </section>
        </>
      )}

      <LocalStorageNotice />

      <QuickAddTaskDialog
        open={addTaskOpen}
        defaultDate={selectedDate}
        onClose={() => setAddTaskOpen(false)}
      />
    </PlannerShell>
  );
}
