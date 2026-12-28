import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { SIDEBAR_SECTIONS } from "../src/config/navigation.ts";
import {
  calculateHabitStreak,
  computeDailyProgressMetrics,
  computeProfileSummary,
  computeWeeklyHabitChart,
  getTrailingDates,
  matchesSearch,
  shiftIsoDate,
} from "../src/features/dashboard/metrics.ts";
import type {
  BibleReadingRecord,
  FocusSessionRecord,
  HabitLogRecord,
  HabitRecord,
  ProfileRecord,
  StepLogRecord,
  TaskRecord,
  WaterLogRecord,
} from "../src/lib/database/schema.ts";

const ROOT = process.cwd();

test("navigation config includes all 7 sidebar sections and every route has an App Router page", () => {
  assert.deepEqual(
    SIDEBAR_SECTIONS.map((s) => s.label),
    [
      "HOME",
      "DAILY PLANNER",
      "FAITH",
      "PRODUCTIVITY",
      "WELLNESS",
      "PERSONAL",
      "MORE",
    ],
  );

  const allItems = SIDEBAR_SECTIONS.flatMap((s) => s.items);
  assert.equal(allItems.length, 24);

  for (const item of allItems) {
    const pagePath =
      item.href === "/"
        ? path.join(ROOT, "src", "app", "page.tsx")
        : path.join(ROOT, "src", "app", item.href.slice(1), "page.tsx");
    assert.ok(
      fs.existsSync(pagePath),
      `Missing App Router page for ${item.href} at ${pagePath}`,
    );
  }
});

test("required Stage 2 reusable UI components exist", () => {
  const expectedFiles = [
    "src/components/layout/app-sidebar.tsx",
    "src/components/layout/top-navbar.tsx",
    "src/components/layout/mobile-navigation.tsx",
    "src/components/shared/section-header.tsx",
    "src/components/shared/empty-state.tsx",
    "src/components/shared/loading-state.tsx",
    "src/features/dashboard/components/welcome-section.tsx",
    "src/features/dashboard/components/profile-card.tsx",
    "src/features/dashboard/components/daily-progress-card.tsx",
    "src/features/dashboard/components/habit-card.tsx",
    "src/features/dashboard/components/task-card.tsx",
    "src/features/dashboard/components/goal-card.tsx",
    "src/features/dashboard/components/bible-promise-card.tsx",
    "src/features/dashboard/components/motivation-card.tsx",
    "src/features/dashboard/components/prayer-card.tsx",
    "src/features/dashboard/components/memory-card.tsx",
    "src/features/dashboard/components/weekly-chart.tsx",
  ];

  for (const rel of expectedFiles) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing component: ${rel}`);
  }
});

test("dashboard metrics calculate streaks, profile summaries, daily progress, and weekly chart accurately", () => {
  const baseMeta = (by: "male" | "female") => ({
    createdAt: "2026-12-24T08:00:00.000Z",
    updatedAt: "2026-12-24T08:00:00.000Z",
    createdBy: by,
    updatedBy: by,
    visibility: "shared" as const,
    syncStatus: "local" as const,
  });

  const femaleProfile: ProfileRecord = {
    id: "female",
    displayName: "Grace",
    gender: "female",
    accentColor: "pink",
    createdAt: "",
    updatedAt: "",
  };

  const habits: HabitRecord[] = [
    {
      id: "h1",
      title: "Morning Prayer",
      category: "Faith",
      icon: "heart",
      color: "pink",
      assignedTo: "both",
      frequency: "daily",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      dailyTarget: 1,
      targetPerWeek: 7,
      startDate: "2026-12-20",
      archived: false,
      ...baseMeta("female"),
    },
    {
      id: "h2",
      title: "Walk 30 mins",
      category: "Wellness",
      icon: "footprints",
      color: "mint",
      assignedTo: "both",
      frequency: "daily",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      dailyTarget: 1,
      targetPerWeek: 7,
      startDate: "2026-12-20",
      archived: false,
      ...baseMeta("male"),
    },
  ];

  const habitLogs: HabitLogRecord[] = [
    {
      id: "hl1",
      habitId: "h1",
      date: "2026-12-22",
      completed: true,
      ...baseMeta("female"),
    },
    {
      id: "hl2",
      habitId: "h1",
      date: "2026-12-23",
      completed: true,
      ...baseMeta("female"),
    },
    {
      id: "hl3",
      habitId: "h1",
      date: "2026-12-24",
      completed: true,
      ...baseMeta("female"),
    },
    {
      id: "hl4",
      habitId: "h2",
      date: "2026-12-24",
      completed: true,
      ...baseMeta("male"),
    },
  ];

  const tasks: TaskRecord[] = [
    {
      id: "t1",
      title: "Read John 3",
      category: "Faith",
      tags: ["reading"],
      date: "2026-12-24",
      dueDate: "2026-12-24",
      priority: "high",
      completed: true,
      completedAt: "2026-12-24T09:00:00.000Z",
      assignedTo: "both",
      recurrence: "none",
      ...baseMeta("female"),
    },
    {
      id: "t2",
      title: "Grocery run",
      category: "Home",
      tags: [],
      date: "2026-12-24",
      dueDate: "2026-12-24",
      priority: "medium",
      completed: false,
      completedAt: null,
      assignedTo: "female",
      recurrence: "none",
      ...baseMeta("female"),
    },
  ];

  const bibleReadings: BibleReadingRecord[] = [
    {
      id: "br1",
      date: "2026-12-24",
      book: "John",
      chapters: "3",
      durationMinutes: 15,
      ...baseMeta("female"),
    },
  ];

  const focusSessions: FocusSessionRecord[] = [
    {
      id: "fs1",
      sessionType: "study",
      category: "Academic",
      subject: "Biology",
      date: "2026-12-24",
      startedAt: "2026-12-24T10:00:00.000Z",
      durationMinutes: 45,
      ...baseMeta("female"),
    },
  ];

  const stepLogs: StepLogRecord[] = [
    {
      id: "st1",
      date: "2026-12-24",
      steps: 6500,
      goalSteps: 10000,
      ...baseMeta("female"),
    },
  ];

  const waterLogs: WaterLogRecord[] = [
    {
      id: "wt1",
      date: "2026-12-24",
      milliliters: 1500,
      goalMilliliters: 2500,
      ...baseMeta("female"),
    },
  ];

  assert.equal(shiftIsoDate("2026-12-24", -1), "2026-12-23");
  assert.equal(getTrailingDates("2026-12-24", 7).length, 7);
  assert.equal(
    calculateHabitStreak(habitLogs, "2026-12-24", { profileId: "female" }),
    3,
  );

  const femaleSummary = computeProfileSummary({
    profile: femaleProfile,
    habits,
    habitLogs,
    tasks,
    selectedDate: "2026-12-24",
  });
  assert.equal(femaleSummary.habitsCompletedToday, 1);
  assert.equal(femaleSummary.totalActiveHabits, 2);
  assert.equal(femaleSummary.tasksCompletedToday, 1);
  assert.equal(femaleSummary.totalTasksToday, 2);
  assert.equal(femaleSummary.currentStreak, 3);
  assert.equal(femaleSummary.dailyCompletionPercent, 50);

  const daily = computeDailyProgressMetrics({
    habits,
    habitLogs,
    tasks,
    bibleReadings,
    focusSessions,
    stepLogs,
    waterLogs,
    selectedDate: "2026-12-24",
    activeProfileId: "female",
  });
  assert.equal(daily.habits.completed, 1);
  assert.equal(daily.tasks.completed, 1);
  assert.equal(daily.bibleReading.minutes, 15);
  assert.equal(daily.studyTime.minutes, 45);
  assert.equal(daily.steps.steps, 6500);
  assert.equal(daily.water.milliliters, 1500);

  const weekly = computeWeeklyHabitChart(habitLogs, "2026-12-24");
  assert.equal(weekly.length, 7);
  const todayBar = weekly[6];
  assert.equal(todayBar.female, 1);
  assert.equal(todayBar.male, 1);
  assert.equal(todayBar.total, 2);

  assert.equal(matchesSearch(["Read John 3", "Faith"], "john"), true);
  assert.equal(matchesSearch(["Read John 3", "Faith"], "groceries"), false);
});
