import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  computeAnalyticsReport,
  resolveAnalyticsDateRange,
  type AnalyticsDatasetInput,
} from "../src/features/analytics/logic.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { createBibleRepository } from "../src/lib/database/repositories/bible.repository.ts";
import { createGoalsRepository } from "../src/lib/database/repositories/goals.repository.ts";
import { createHabitsRepository } from "../src/lib/database/repositories/habits.repository.ts";
import { createJournalRepository } from "../src/lib/database/repositories/journal.repository.ts";
import { createMealsRepository } from "../src/lib/database/repositories/meals.repository.ts";
import { createMemoriesRepository } from "../src/lib/database/repositories/memories.repository.ts";
import { createPrayersRepository } from "../src/lib/database/repositories/prayers.repository.ts";
import { createProfilesRepository } from "../src/lib/database/repositories/profiles.repository.ts";
import { createSessionsRepository } from "../src/lib/database/repositories/sessions.repository.ts";
import { createTasksRepository } from "../src/lib/database/repositories/tasks.repository.ts";

function createEmptyDataset(): AnalyticsDatasetInput {
  return {
    profiles: [],
    habits: [],
    habitLogs: [],
    tasks: [],
    assignments: [],
    goals: [],
    bibleReadings: [],
    bibleTranslations: [],
    bibleChapters: [],
    bibleVerseAnnotations: [],
    savedVerses: [],
    bibleNotes: [],
    prayerRequests: [],
    prayerUpdates: [],
    prayerLogs: [],
    prayerJournalEntries: [],
    focusSessions: [],
  };
}

test("Analytics empty states return clean zeroes and never invent focus timer metrics", () => {
  const report = computeAnalyticsReport(
    createEmptyDataset(),
    {
      preset: "last_7_days",
      profileScope: "all",
      reportCategory: "overview",
    },
    "2026-12-26",
    "female",
  );

  assert.equal(report.overview.todayProgressPercent, 0);
  assert.equal(report.overview.weeklyProgressPercent, 0);
  assert.equal(report.overview.monthlyProgressPercent, 0);
  assert.equal(report.overview.totalEventsLogged, 0);
  assert.equal(report.habits.totalActive, 0);
  assert.equal(report.habits.rangeCompletionPercent, 0);
  assert.equal(report.productivity.totalTasks, 0);
  assert.equal(report.productivity.focusTimerAvailable, false);
  assert.equal(report.productivity.focusMinutesInRange, 0);
  assert.match(report.productivity.focusNote, /not yet active/i);
  assert.equal(report.bible.booksCompleted, 0);
  assert.equal(report.bible.webAvailableOffline, false);
  assert.equal(report.prayers.totalRequests, 0);
  assert.equal(report.charts.activityDistribution.length, 0);
});

test("Date range presets and custom date normalization resolve accurately", () => {
  const today = "2026-12-26";
  const rToday = resolveAnalyticsDateRange("today", today);
  assert.equal(rToday.startDate, "2026-12-26");
  assert.equal(rToday.endDate, "2026-12-26");
  assert.equal(rToday.dayCount, 1);

  const r7 = resolveAnalyticsDateRange("last_7_days", today);
  assert.equal(r7.startDate, "2026-12-20");
  assert.equal(r7.endDate, "2026-12-26");
  assert.equal(r7.dayCount, 7);

  const r30 = resolveAnalyticsDateRange("last_30_days", today);
  assert.equal(r30.startDate, "2026-11-27");
  assert.equal(r30.endDate, "2026-12-26");
  assert.equal(r30.dayCount, 30);

  const rMonth = resolveAnalyticsDateRange("this_month", today);
  assert.equal(rMonth.startDate, "2026-12-01");
  assert.equal(rMonth.endDate, "2026-12-26");
  assert.equal(rMonth.dayCount, 26);

  const rPrev = resolveAnalyticsDateRange("previous_month", today);
  assert.equal(rPrev.startDate, "2026-11-01");
  assert.equal(rPrev.endDate, "2026-11-30");
  assert.equal(rPrev.dayCount, 30);

  const rCustom = resolveAnalyticsDateRange(
    "custom",
    today,
    "2026-12-24",
    "2026-12-21",
  );
  assert.equal(rCustom.startDate, "2026-12-21");
  assert.equal(rCustom.endDate, "2026-12-24");
  assert.equal(rCustom.dayCount, 4);
});

test("Stage 7 aggregates real IndexedDB records across habits, tasks, goals, Bible, prayers, focus sessions, profiles, and visual chart series", async () => {
  const dbName = `ts-stage7-analytics-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  const profilesRepo = createProfilesRepository(() => db);
  const habitsRepo = createHabitsRepository(() => db);
  const tasksRepo = createTasksRepository(() => db);
  const goalsRepo = createGoalsRepository(() => db);
  const bibleRepo = createBibleRepository(() => db);
  const prayersRepo = createPrayersRepository(() => db);
  const sessionsRepo = createSessionsRepository(() => db);

  try {
    await db.open();
    await profilesRepo.ensureDefaultProfiles();

    // Habits: one shared daily habit, one female-only daily habit
    const sharedHabit = await habitsRepo.habits.create(
      {
        title: "Evening Walk",
        description: "Walk together after dinner",
        category: "Health",
        icon: "footprints",
        color: "mint",
        assignedTo: "both",
        frequency: "daily",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        dailyTarget: 1,
        targetPerWeek: 7,
        startDate: "2026-12-20",
        targetDate: null,
        preferredTime: "19:00",
        reminderTime: null,
        archived: false,
      },
      { profileId: "female", visibility: "shared" },
    );

    const femaleHabit = await habitsRepo.habits.create(
      {
        title: "Morning Journaling",
        description: "Private reflection",
        category: "Mindfulness",
        icon: "sparkles",
        color: "pink",
        assignedTo: "female",
        frequency: "daily",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        dailyTarget: 1,
        targetPerWeek: 7,
        startDate: "2026-12-20",
        targetDate: null,
        preferredTime: "07:30",
        reminderTime: null,
        archived: false,
      },
      { profileId: "female", visibility: "private" },
    );

    // Log 3-day streak on sharedHabit (Dec 24, Dec 25, Dec 26)
    await habitsRepo.toggleHabitLog(sharedHabit.id, "2026-12-24", {
      profileId: "male",
      visibility: "shared",
      notes: "Great walk",
    });
    await habitsRepo.toggleHabitLog(sharedHabit.id, "2026-12-25", {
      profileId: "female",
      visibility: "shared",
    });
    await habitsRepo.toggleHabitLog(sharedHabit.id, "2026-12-26", {
      profileId: "female",
      visibility: "shared",
    });
    await habitsRepo.toggleHabitLog(femaleHabit.id, "2026-12-26", {
      profileId: "female",
      visibility: "private",
    });

    // Tasks & Assignments
    await tasksRepo.tasks.create(
      {
        title: "Plan Saturday date",
        category: "Personal",
        tags: ["couple"],
        date: "2026-12-26",
        dueDate: "2026-12-26",
        priority: "medium",
        completed: true,
        completedAt: "2026-12-26T10:00:00.000Z",
        assignedTo: "both",
        recurrence: "none",
      },
      { profileId: "male", visibility: "shared" },
    );
    await tasksRepo.tasks.create(
      {
        title: "Submit lab outline",
        category: "Academic",
        tags: ["study"],
        date: "2026-12-22",
        dueDate: "2026-12-22",
        priority: "high",
        completed: false,
        completedAt: null,
        assignedTo: "male",
        recurrence: "none",
      },
      { profileId: "male", visibility: "shared" },
    );

    await tasksRepo.assignments.create(
      {
        course: "Algorithms",
        title: "Graph Theory Set",
        category: "Academic",
        assignedTo: "male",
        startDate: "2026-12-18",
        dueDate: "2026-12-25",
        priority: "high",
        status: "completed",
      },
      { profileId: "male", visibility: "shared" },
    );

    // Goals
    await goalsRepo.goals.create(
      {
        title: "Walk 50km together",
        category: "Physical",
        assignedTo: "both",
        month: "2026-12",
        startDate: "2026-12-01",
        targetDate: "2026-12-31",
        trackingMode: "numeric",
        unit: "km",
        targetValue: 50,
        currentValue: 40,
        progressPercent: 80,
        completed: false,
        milestones: [],
      },
      { profileId: "female", visibility: "shared" },
    );

    // Bible: Jude has 1 chapter total -> completing Jude 1 marks 1 book complete!
    await bibleRepo.bibleReadings.create(
      {
        date: "2026-12-25",
        book: "Jude",
        chapters: "1",
        durationMinutes: 12,
        completed: true,
        assignedTo: "female",
      },
      { profileId: "female", visibility: "shared" },
    );
    await bibleRepo.bibleReadings.create(
      {
        date: "2026-12-26",
        book: "Psalms",
        chapters: "23-24",
        durationMinutes: 18,
        completed: true,
        assignedTo: "both",
      },
      { profileId: "male", visibility: "shared" },
    );
    await bibleRepo.savedVerses.create(
      {
        reference: "Psalm 23:1",
        translation: "WEB",
        category: "Promise",
        book: "Psalms",
        date: "2026-12-26",
        text: "Yahweh is my shepherd; I shall lack nothing.",
        isPromise: true,
        isFavorite: true,
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );
    await bibleRepo.bibleNotes.create(
      {
        date: "2026-12-26",
        passage: "Psalm 23",
        title: "Peace in provision",
        category: "Personal Reflection",
        content: "Trusting daily guidance.",
        tags: ["peace"],
        book: "Psalms",
        chapter: 23,
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    await bibleRepo.bibleTranslations.create(
      {
        code: "WEB",
        name: "World English Bible",
        language: "English",
        copyrightHolder: "Public Domain",
        licenseStatus: "public_domain",
        offlinePermitted: true,
        providerType: "public_domain_archive",
        importedChaptersCount: 1189,
        isAvailable: true,
      },
      { profileId: "female", visibility: "shared" },
    );
    await bibleRepo.bibleChapters.create(
      {
        translationCode: "WEB",
        book: "Psalms",
        bookOrder: 19,
        testament: "old",
        chapter: 23,
        verses: [{ verse: 1, text: "Yahweh is my shepherd; I shall lack nothing." }],
        sourceLabel: "engwebp",
      },
      { profileId: "female", visibility: "shared" },
    );
    await bibleRepo.bibleVerseAnnotations.create(
      {
        translationCode: "WEB",
        book: "Psalms",
        chapter: 23,
        verse: 1,
        reference: "Psalms 23:1",
        highlightColor: "mint",
        bookmarked: true,
      },
      { profileId: "female", visibility: "shared" },
    );

    // Prayers
    const pr = await prayersRepo.prayerRequests.create(
      {
        title: "Wisdom for new year",
        details: "Seeking clarity together",
        category: "Guidance",
        priority: "high",
        status: "answered",
        answered: true,
        answeredAt: "2026-12-26T09:00:00.000Z",
        testimony: "Door opened peacefully.",
        createdDate: "2026-12-21",
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );
    await prayersRepo.prayerUpdates.create(
      {
        prayerRequestId: pr.id,
        date: "2026-12-26",
        note: "Answered today!",
        marksAnswered: true,
      },
      { profileId: "female", visibility: "shared" },
    );
    await prayersRepo.setDailyPrayerLog("2026-12-25", true, {
      profileId: "female",
      visibility: "shared",
    });
    await prayersRepo.setDailyPrayerLog("2026-12-26", true, {
      profileId: "male",
      visibility: "shared",
    });
    await prayersRepo.prayerJournalEntries.create(
      {
        date: "2026-12-26",
        entryType: "gratitude",
        title: "Thankful evening",
        content: "Grateful for steady peace.",
        category: "Gratitude",
        tags: ["peace"],
        linkedPrayerId: pr.id,
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    // Real focus session
    await sessionsRepo.focusSessions.create(
      {
        date: "2026-12-26",
        sessionType: "study",
        category: "Academic",
        subject: "Algorithms",
        startedAt: "2026-12-26T14:00:00.000Z",
        durationMinutes: 45,
      },
      { profileId: "male", visibility: "shared" },
    );

    // Read back from IndexedDB
    const dataset: AnalyticsDatasetInput = {
      profiles: await db.profiles.toArray(),
      habits: await db.habits.toArray(),
      habitLogs: await db.habitLogs.toArray(),
      tasks: await db.tasks.toArray(),
      assignments: await db.assignments.toArray(),
      goals: await db.goals.toArray(),
      bibleReadings: await db.bibleReadings.toArray(),
      bibleTranslations: await db.bibleTranslations.toArray(),
      bibleChapters: await db.bibleChapters.toArray(),
      bibleVerseAnnotations: await db.bibleVerseAnnotations.toArray(),
      savedVerses: await db.savedVerses.toArray(),
      bibleNotes: await db.bibleNotes.toArray(),
      prayerRequests: await db.prayerRequests.toArray(),
      prayerUpdates: await db.prayerUpdates.toArray(),
      prayerLogs: await db.prayerLogs.toArray(),
      prayerJournalEntries: await db.prayerJournalEntries.toArray(),
      focusSessions: await db.focusSessions.toArray(),
    };

    const femaleAllReport = computeAnalyticsReport(
      dataset,
      {
        preset: "last_7_days",
        profileScope: "all",
        reportCategory: "overview",
      },
      "2026-12-26",
      "female",
    );

    assert.equal(femaleAllReport.habits.totalActive, 2);
    assert.equal(femaleAllReport.habits.scheduledInRange, 14);
    assert.equal(femaleAllReport.habits.completedInRange, 4);
    assert.equal(femaleAllReport.habits.bestCurrentStreak, 3);
    assert.equal(femaleAllReport.habits.heatmapDays.length, 31);

    assert.equal(femaleAllReport.productivity.totalTasks, 2);
    assert.equal(femaleAllReport.productivity.completedTasks, 1);
    assert.equal(femaleAllReport.productivity.overdueTasks, 1);
    assert.equal(femaleAllReport.productivity.completedAssignments, 1);
    assert.equal(femaleAllReport.productivity.averageGoalProgressPercent, 80);
    assert.equal(femaleAllReport.productivity.focusTimerAvailable, true);
    assert.equal(femaleAllReport.productivity.focusMinutesInRange, 45);

    assert.equal(femaleAllReport.bible.totalChaptersRead, 3); // Jude 1 + Psalms 23,24
    assert.equal(femaleAllReport.bible.booksCompleted, 1); // Jude
    assert.equal(femaleAllReport.bible.currentReadingStreak, 2);
    assert.equal(femaleAllReport.bible.savedVersesCount, 1);
    assert.equal(femaleAllReport.bible.favoriteVersesCount, 1);
    assert.equal(femaleAllReport.bible.bibleNotesCount, 1);
    assert.equal(femaleAllReport.bible.webCachedChapters, 1);
    assert.equal(femaleAllReport.bible.webAvailableOffline, false);
    assert.equal(femaleAllReport.bible.webHighlightsCount, 1);
    assert.equal(femaleAllReport.bible.webBookmarksCount, 1);
    assert.equal(femaleAllReport.bible.heatmapDays.length, 31);
    assert.equal(femaleAllReport.bible.readingConsistencyPercent, 29);

    assert.equal(femaleAllReport.study.focusTimerAvailable, true);
    assert.equal(femaleAllReport.study.focusMinutesInRange, 45);
    assert.equal(femaleAllReport.study.readingMinutesInRange, 30);
    assert.equal(femaleAllReport.study.totalStudyMinutesInRange, 75);

    assert.equal(femaleAllReport.wellness.hasAnyRecords, false);
    assert.equal(femaleAllReport.mealsMemories.hasAnyRecords, false);
    assert.equal(femaleAllReport.trends.overall.direction, "increasing");
    assert.equal(femaleAllReport.trends.overall.percentChange, 100);
    assert.equal(femaleAllReport.extremes.highestDay?.date, "2026-12-26");
    assert.equal(femaleAllReport.extremes.highestDay?.total, 7);
    assert.equal(femaleAllReport.extremes.lowestDay?.total, 0);

    assert.equal(femaleAllReport.prayers.totalRequests, 1);
    assert.equal(femaleAllReport.prayers.answeredRequests, 1);
    assert.equal(femaleAllReport.prayers.dailyCheckInsInRange, 2);
    assert.equal(femaleAllReport.prayers.currentStreak, 2);
    assert.equal(femaleAllReport.prayers.journalEntriesCount, 1);

    // Visibility check: Male viewer must NOT see female's private habit
    const maleViewerReport = computeAnalyticsReport(
      dataset,
      {
        preset: "last_7_days",
        profileScope: "all",
        reportCategory: "overview",
      },
      "2026-12-26",
      "male",
    );
    assert.equal(maleViewerReport.habits.totalActive, 1);

    // Male scope filter check: Male tasks = 2 (1 shared "both" + 1 male)
    const maleScopeReport = computeAnalyticsReport(
      dataset,
      {
        preset: "last_7_days",
        profileScope: "male",
        reportCategory: "productivity",
      },
      "2026-12-26",
      "male",
    );
    assert.equal(maleScopeReport.productivity.totalTasks, 2);

    // Profile-wise summary comparison & period comparison bar series
    assert.equal(femaleAllReport.profileSummaries.female.tasksCompleted, 1);
    assert.equal(femaleAllReport.profileSummaries.male.tasksTotal, 2);
    assert.equal(femaleAllReport.profileSummaries.shared.prayerCheckIns, 2);
    assert.equal(femaleAllReport.charts.periodComparison.length, 5);
    assert.equal(femaleAllReport.charts.completionComparison.length, 5);

    // Weekly and Monthly granularity grouping
    const weeklyViewReport = computeAnalyticsReport(
      dataset,
      {
        preset: "last_7_days",
        profileScope: "all",
        reportCategory: "overview",
        granularity: "weekly",
      },
      "2026-12-26",
      "female",
    );
    assert.ok(weeklyViewReport.charts.granularTrend.length >= 1);
    assert.ok(
      weeklyViewReport.charts.granularTrend.some((p) => p.label.startsWith("Wk ")),
    );

    const monthlyViewReport = computeAnalyticsReport(
      dataset,
      {
        preset: "this_month",
        profileScope: "all",
        reportCategory: "overview",
        granularity: "monthly",
      },
      "2026-12-26",
      "female",
    );
    assert.equal(monthlyViewReport.charts.granularTrend.length, 1);
    assert.equal(monthlyViewReport.charts.granularTrend[0].total, 11);

    // Ensure visual-only analytics policy: no CSV/PDF downloadable report generator exists
    const analyticsDir = path.resolve(process.cwd(), "src/features/analytics");
    assert.equal(
      fs.existsSync(path.join(analyticsDir, "export-reports.ts")),
      false,
    );
    for (const rel of [
      "components/analytics-filter-bar.tsx",
      "components/analytics-workspace.tsx",
      "components/analytics-charts.tsx",
      "components/analytics-sections.tsx",
    ]) {
      const content = fs.readFileSync(path.join(analyticsDir, rel), "utf8");
      assert.doesNotMatch(content, /Export CSV|Export PDF|export-reports/);
    }
  } finally {
    db.close();
    await db.delete();
  }
});

test("Increasing and decreasing trend comparisons and read-only Wellness & Meals/Memories aggregations reflect actual records", async () => {
  const dbName = `ts-stage7-trends-wellness-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const sessionsRepo = createSessionsRepository(() => db);
  const mealsRepo = createMealsRepository(() => db);
  const memoriesRepo = createMemoriesRepository(() => db);
  const journalRepo = createJournalRepository(() => db);
  const prayersRepo = createPrayersRepository(() => db);

  try {
    await db.open();

    // Previous 7-day window (2026-12-13..2026-12-19): 3 prayer check-ins
    await prayersRepo.setDailyPrayerLog("2026-12-14", true, {
      profileId: "female",
      visibility: "shared",
    });
    await prayersRepo.setDailyPrayerLog("2026-12-15", true, {
      profileId: "female",
      visibility: "shared",
    });
    await prayersRepo.setDailyPrayerLog("2026-12-16", true, {
      profileId: "female",
      visibility: "shared",
    });

    // Current 7-day window (2026-12-20..2026-12-26): 1 prayer check-in -> decreasing (-67%)
    await prayersRepo.setDailyPrayerLog("2026-12-25", true, {
      profileId: "female",
      visibility: "shared",
    });

    // Actual Wellness logs in current range
    await sessionsRepo.stepLogs.create(
      { date: "2026-12-25", steps: 8400, goalSteps: 8000 },
      { profileId: "female", visibility: "shared" },
    );
    await sessionsRepo.waterLogs.create(
      { date: "2026-12-26", milliliters: 2200, goalMilliliters: 2500 },
      { profileId: "male", visibility: "shared" },
    );
    await sessionsRepo.sleepLogs.create(
      { date: "2026-12-26", hours: 7.5, quality: "good" },
      { profileId: "female", visibility: "shared" },
    );

    // Actual Meals, Memories & Journal logs in current range
    await mealsRepo.meals.create(
      {
        date: "2026-12-26",
        mealType: "breakfast",
        category: "Healthy",
        title: "Oatmeal & Berries",
      },
      { profileId: "female", visibility: "shared" },
    );
    await memoriesRepo.memories.create(
      {
        date: "2026-12-26",
        category: "Couple",
        title: "Evening Hot Cocoa",
        story: "Talked about goals for the new year.",
      },
      { profileId: "male", visibility: "shared" },
    );
    await journalRepo.journalEntries.create(
      {
        date: "2026-12-26",
        category: "Gratitude",
        title: "Calm Saturday",
        content: "Thankful for rest.",
      },
      { profileId: "female", visibility: "shared" },
    );

    const dataset: AnalyticsDatasetInput = {
      profiles: await db.profiles.toArray(),
      habits: [],
      habitLogs: [],
      tasks: [],
      assignments: [],
      goals: [],
      bibleReadings: [],
      bibleTranslations: [],
      bibleChapters: [],
      bibleVerseAnnotations: [],
      savedVerses: [],
      bibleNotes: [],
      prayerRequests: [],
      prayerUpdates: [],
      prayerLogs: await db.prayerLogs.toArray(),
      prayerJournalEntries: [],
      focusSessions: [],
      stepLogs: await db.stepLogs.toArray(),
      waterLogs: await db.waterLogs.toArray(),
      sleepLogs: await db.sleepLogs.toArray(),
      healthLogs: [],
      meals: await db.meals.toArray(),
      memories: await db.memories.toArray(),
      journalEntries: await db.journalEntries.toArray(),
    };

    const report = computeAnalyticsReport(
      dataset,
      {
        preset: "last_7_days",
        profileScope: "all",
        reportCategory: "overview",
        granularity: "daily",
      },
      "2026-12-26",
      "female",
    );

    assert.equal(report.trends.prayers.previous, 3);
    assert.equal(report.trends.prayers.current, 1);
    assert.equal(report.trends.prayers.direction, "decreasing");
    assert.equal(report.trends.prayers.percentChange, -67);

    assert.equal(report.wellness.hasAnyRecords, true);
    assert.equal(report.wellness.totalStepsInRange, 8400);
    assert.equal(report.wellness.totalWaterMlInRange, 2200);
    assert.equal(report.wellness.averageSleepHours, 7.5);
    assert.equal(report.trends.wellness.direction, "increasing");

    assert.equal(report.mealsMemories.hasAnyRecords, true);
    assert.equal(report.mealsMemories.mealsCount, 1);
    assert.equal(report.mealsMemories.memoriesCount, 1);
    assert.equal(report.mealsMemories.journalEntriesCount, 1);
    assert.equal(report.mealsMemories.mealConsistencyPercent, 14);
  } finally {
    db.close();
    await db.delete();
  }
});
