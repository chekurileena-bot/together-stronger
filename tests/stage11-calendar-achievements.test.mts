import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import Dexie from "dexie";
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_DEFINITIONS,
  computeMilestonesAndStreaks,
  evaluateAchievementsForProfile,
  syncAchievementsForProfile,
} from "../src/features/achievements/logic.ts";
import { computeAnalyticsReport } from "../src/features/analytics/logic.ts";
import {
  buildUnifiedCalendarItems,
  filterCalendarItems,
  getMonthGridCells,
  getWeekGridDates,
  shiftCalendarDateIso,
  shiftCalendarMonth,
} from "../src/features/calendar/logic.ts";
import {
  evaluateLocalReminders,
  syncLocalNotifications,
} from "../src/features/notifications/logic.ts";
import { exportDatabaseBackup } from "../src/lib/database/backup/export.ts";
import { applyBackupImport } from "../src/lib/database/backup/import.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { CURRENT_DB_VERSION } from "../src/lib/database/migrations.ts";
import { createGoalsRepository } from "../src/lib/database/repositories/goals.repository.ts";
import { createHabitsRepository } from "../src/lib/database/repositories/habits.repository.ts";
import { createPrayersRepository } from "../src/lib/database/repositories/prayers.repository.ts";
import { createSessionsRepository } from "../src/lib/database/repositories/sessions.repository.ts";
import { createTasksRepository } from "../src/lib/database/repositories/tasks.repository.ts";
import {
  STORE_SCHEMAS_V8,
  type BibleReadingRecord,
} from "../src/lib/database/schema.ts";
import {
  createDefaultNotificationPreferences,
  getLocalSettings,
  updateNotificationPreferences,
} from "../src/lib/storage/local-storage.ts";

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };

  Object.defineProperty(globalThis, "localStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

installMemoryLocalStorage();

test("Stage 11 Calendar builds exact Month/Week/Day views without timezone shifts and integrates all module stores without duplicating records", async () => {
  const monthCells = getMonthGridCells("2026-12-15");
  assert.equal(monthCells.length, 42);
  assert.equal(
    monthCells.filter((c) => c.inCurrentMonth).length,
    31,
  );
  assert.equal(shiftCalendarMonth("2026-01-31", 1), "2026-02-28");
  assert.equal(shiftCalendarDateIso("2026-12-26", 1), "2026-12-27");

  const weekDates = getWeekGridDates("2026-12-26");
  assert.equal(weekDates.length, 7);
  assert.equal(weekDates[0], "2026-12-20");
  assert.equal(weekDates[6], "2026-12-26");

  const dbName = `ts-stage11-cal-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const tasksRepo = createTasksRepository(() => db);
  const goalsRepo = createGoalsRepository(() => db);
  const habitsRepo = createHabitsRepository(() => db);
  const prayersRepo = createPrayersRepository(() => db);

  try {
    await db.open();
    assert.equal(db.verno, CURRENT_DB_VERSION);

    // Personal calendar event CRUD
    const personalEvent = await tasksRepo.calendarEvents.create(
      {
        title: "Anniversary Dinner",
        description: "Evening reservation together",
        date: "2026-12-26",
        startTime: "19:00",
        endTime: "21:00",
        category: "Important",
        assignedTo: "both",
        isImportant: true,
        notes: "Bring camera",
      },
      { profileId: "female", visibility: "shared" },
    );

    const privateMaleEvent = await tasksRepo.calendarEvents.create(
      {
        title: "Private Surprise Gift Prep",
        date: "2026-12-26",
        category: "Personal",
        assignedTo: "male",
      },
      { profileId: "male", visibility: "private" },
    );

    // Linked task, assignment, goal + milestone, habit, reading, prayer
    const task = await tasksRepo.tasks.create(
      {
        title: "Finish Algorithms Review",
        category: "Study",
        tags: [],
        date: "2026-12-26",
        dueDate: "2026-12-26",
        dueTime: "14:00",
        priority: "high",
        completed: false,
        completedAt: null,
        assignedTo: "female",
        recurrence: "none",
      },
      { profileId: "female", visibility: "shared" },
    );

    const overdueTask = await tasksRepo.tasks.create(
      {
        title: "Overdue Errand",
        category: "Personal",
        tags: [],
        date: "2026-12-24",
        dueDate: "2026-12-24",
        priority: "urgent",
        completed: false,
        completedAt: null,
        assignedTo: "both",
        recurrence: "none",
      },
      { profileId: "female", visibility: "shared" },
    );

    await tasksRepo.assignments.create(
      {
        course: "CS201",
        title: "Graph Traversal Lab",
        category: "Academic",
        assignedTo: "female",
        startDate: "2026-12-20",
        dueDate: "2026-12-26",
        priority: "high",
        status: "in_progress",
      },
      { profileId: "female", visibility: "shared" },
    );

    await goalsRepo.goals.create(
      {
        title: "Read 30 Chapters",
        category: "Spiritual",
        assignedTo: "both",
        month: "2026-12",
        startDate: "2026-12-01",
        targetDate: "2026-12-26",
        trackingMode: "numeric",
        unit: "chapters",
        targetValue: 30,
        currentValue: 15,
        progressPercent: 50,
        completed: false,
        milestones: [
          {
            id: "ms-1",
            title: "Halfway",
            targetValue: 15,
            reached: true,
            reachedAt: "2026-12-26T10:00:00.000Z",
          },
        ],
      },
      { profileId: "female", visibility: "shared" },
    );

    await habitsRepo.habits.create(
      {
        title: "Morning Walk",
        category: "Health",
        icon: "footprints",
        color: "mint",
        assignedTo: "both",
        frequency: "daily",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        dailyTarget: 1,
        targetPerWeek: 7,
        startDate: "2026-12-01",
        archived: false,
      },
      { profileId: "female", visibility: "shared" },
    );

    await prayersRepo.prayerRequests.create(
      {
        title: "Exam Wisdom",
        category: "Studies",
        details: "Clarity during finals",
        answered: false,
        answeredAt: null,
        priority: "high",
        status: "active",
        assignedTo: "both",
        createdDate: "2026-12-20",
        targetDate: "2026-12-26",
      },
      { profileId: "female", visibility: "shared" },
    );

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

    const femaleItems = buildUnifiedCalendarItems(
      {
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
      },
      {
        viewerProfileId: "female",
        visibleDates: ["2026-12-24", "2026-12-26"],
        todayIso: "2026-12-26",
      },
    );

    // Male's private event must be hidden from female viewer
    assert.ok(!femaleItems.some((i) => i.sourceRecordId === privateMaleEvent.id));
    assert.ok(femaleItems.some((i) => i.sourceRecordId === personalEvent.id));
    assert.ok(femaleItems.some((i) => i.sourceRecordId === task.id && !i.completed));
    assert.ok(femaleItems.some((i) => i.sourceRecordId === overdueTask.id && i.overdue));
    assert.ok(femaleItems.some((i) => i.source === "assignment"));
    assert.ok(femaleItems.some((i) => i.source === "goal"));
    assert.ok(femaleItems.some((i) => i.source === "goal_milestone"));
    assert.ok(femaleItems.some((i) => i.source === "habit"));
    assert.ok(femaleItems.some((i) => i.source === "prayer"));

    // Updating a task reflects directly in calendar without duplication
    await tasksRepo.tasks.update(
      task.id,
      { completed: true, completedAt: "2026-12-26T15:00:00.000Z" },
      "female",
    );
    const updatedTasks = await db.tasks.toArray();
    const afterUpdate = buildUnifiedCalendarItems(
      {
        calendarEvents,
        tasks: updatedTasks,
        assignments,
        goals,
        habits,
        habitLogs,
        bibleReadings,
        biblePlans,
        prayerRequests,
        focusSessions,
      },
      {
        viewerProfileId: "female",
        visibleDates: ["2026-12-26"],
        todayIso: "2026-12-26",
      },
    );
    const taskMatches = afterUpdate.filter((i) => i.sourceRecordId === task.id);
    assert.equal(taskMatches.length, 1);
    assert.equal(taskMatches[0].completed, true);

    // Search + category filter
    const filteredImportant = filterCalendarItems(afterUpdate, {
      searchQuery: "Anniversary",
      category: "Important",
      profile: "both",
      visibility: "shared",
      sourceFilter: "personal_event",
    });
    assert.equal(filteredImportant.length, 1);

    // Edit & Delete personal event
    await tasksRepo.calendarEvents.update(
      personalEvent.id,
      { title: "Updated Dinner Plan" },
      "female",
    );
    const updatedEv = await db.calendarEvents.get(personalEvent.id);
    assert.equal(updatedEv?.title, "Updated Dinner Plan");
    await tasksRepo.calendarEvents.delete(personalEvent.id);
    assert.equal(await db.calendarEvents.get(personalEvent.id), undefined);
  } finally {
    await db.delete();
  }
});

test("Stage 11 Achievements unlock from real records, prevent duplicates, isolate private profile records, and calculate milestones & streaks", async () => {
  assert.equal(ACHIEVEMENT_CATEGORIES.length, 8);
  assert.ok(ACHIEVEMENT_DEFINITIONS.length >= 24);

  const dbName = `ts-stage11-ach-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const tasksRepo = createTasksRepository(() => db);
  const habitsRepo = createHabitsRepository(() => db);
  const sessionsRepo = createSessionsRepository(() => db);
  const prayersRepo = createPrayersRepository(() => db);

  try {
    await db.open();

    // Female completes 1 task, 1 habit check-in, 1 focus session, 1 Bible reading
    await tasksRepo.tasks.create(
      {
        title: "Female Solo Task",
        category: "Personal",
        tags: [],
        date: "2026-12-26",
        dueDate: "2026-12-26",
        priority: "medium",
        completed: true,
        completedAt: "2026-12-26T09:00:00.000Z",
        assignedTo: "female",
        recurrence: "none",
      },
      { profileId: "female", visibility: "private" },
    );

    const habit = await habitsRepo.habits.create(
      {
        title: "Evening Reading",
        category: "Personal",
        icon: "book-open",
        color: "lavender",
        assignedTo: "both",
        frequency: "daily",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        dailyTarget: 1,
        targetPerWeek: 7,
        startDate: "2026-12-20",
        archived: false,
      },
      { profileId: "female", visibility: "shared" },
    );

    await habitsRepo.toggleHabitLog(habit.id, "2026-12-24", {
      profileId: "female",
      visibility: "shared",
    });
    await habitsRepo.toggleHabitLog(habit.id, "2026-12-25", {
      profileId: "female",
      visibility: "shared",
    });
    await habitsRepo.toggleHabitLog(habit.id, "2026-12-26", {
      profileId: "female",
      visibility: "shared",
    });

    const focus = await sessionsRepo.startFocusSession(
      {
        title: "System Design",
        subject: "Engineering",
        activityType: "Study",
        startedAtIso: "2026-12-26T10:00:00.000Z",
        dateIso: "2026-12-26",
      },
      { profileId: "female", visibility: "private" },
    );
    await sessionsRepo.stopAndSaveFocusSession(
      focus.id,
      "2026-12-26T10:30:00.000Z",
      "female",
    );

    await db.bibleReadings.put({
      id: "br-1",
      date: "2026-12-26",
      book: "Psalms",
      chapters: "23",
      durationMinutes: 15,
      completed: true,
      completedAt: "2026-12-26T07:00:00.000Z",
      assignedTo: "female",
      createdBy: "female",
      updatedBy: "female",
      createdAt: "2026-12-26T07:00:00.000Z",
      updatedAt: "2026-12-26T07:00:00.000Z",
      visibility: "private",
      syncStatus: "local",
    } satisfies BibleReadingRecord);

    await prayersRepo.prayerRequests.create(
      {
        title: "Gratitude for peace",
        category: "Gratitude",
        details: "Thankful",
        answered: true,
        answeredAt: "2026-12-26T11:00:00.000Z",
        status: "answered",
        assignedTo: "both",
        createdDate: "2026-12-26",
      },
      { profileId: "female", visibility: "shared" },
    );

    // First sync unlocks badges for female
    const firstUnlock = await syncAchievementsForProfile(db, "female", "2026-12-26");
    const unlockedCodes = new Set(firstUnlock.map((a) => a.code));
    assert.ok(unlockedCodes.has("habits_first_check"));
    assert.ok(unlockedCodes.has("habits_streak_3"));
    assert.ok(unlockedCodes.has("prod_first_task"));
    assert.ok(unlockedCodes.has("prod_focus_first"));
    assert.ok(unlockedCodes.has("bible_first_reading"));
    assert.ok(unlockedCodes.has("prayer_first_request"));
    assert.ok(unlockedCodes.has("prayer_answered_1"));

    // Running sync a second time inserts ZERO duplicates
    const secondUnlock = await syncAchievementsForProfile(db, "female", "2026-12-26");
    assert.equal(secondUnlock.length, 0);

    // Male sync should NOT receive female's private achievements
    const maleUnlock = await syncAchievementsForProfile(db, "male", "2026-12-26");
    const maleCodes = new Set(maleUnlock.map((a) => a.code));
    assert.ok(!maleCodes.has("prod_first_task"));
    assert.ok(!maleCodes.has("prod_focus_first"));
    assert.ok(!maleCodes.has("bible_first_reading"));
    // Shared answered prayer SHOULD count for male
    assert.ok(maleCodes.has("prayer_answered_1"));

    const allAchievements = await db.achievements.toArray();
    const milestonesSummary = computeMilestonesAndStreaks(
      {
        habits: await db.habits.toArray(),
        habitLogs: await db.habitLogs.toArray(),
        tasks: await db.tasks.toArray(),
        assignments: await db.assignments.toArray(),
        goals: await db.goals.toArray(),
        bibleReadings: await db.bibleReadings.toArray(),
        bibleNotes: await db.bibleNotes.toArray(),
        savedVerses: await db.savedVerses.toArray(),
        prayerRequests: await db.prayerRequests.toArray(),
        prayerLogs: await db.prayerLogs.toArray(),
        prayerJournalEntries: await db.prayerJournalEntries.toArray(),
        focusSessions: await db.focusSessions.toArray(),
        stepLogs: await db.stepLogs.toArray(),
        waterLogs: await db.waterLogs.toArray(),
        sleepLogs: await db.sleepLogs.toArray(),
        memories: await db.memories.toArray(),
        meals: await db.meals.toArray(),
        journalEntries: await db.journalEntries.toArray(),
        gratitudeEntries: await db.gratitudeEntries.toArray(),
        calendarEvents: await db.calendarEvents.toArray(),
        achievements: allAchievements,
      },
      "female",
      "2026-12-26",
    );
    assert.equal(milestonesSummary.bestHabitCurrentStreak, 3);
    assert.ok(milestonesSummary.timeline.length > 0);

    const evaluatedFemale = evaluateAchievementsForProfile(
      {
        habits: await db.habits.toArray(),
        habitLogs: await db.habitLogs.toArray(),
        tasks: await db.tasks.toArray(),
        assignments: await db.assignments.toArray(),
        goals: await db.goals.toArray(),
        bibleReadings: await db.bibleReadings.toArray(),
        bibleNotes: await db.bibleNotes.toArray(),
        savedVerses: await db.savedVerses.toArray(),
        prayerRequests: await db.prayerRequests.toArray(),
        prayerLogs: await db.prayerLogs.toArray(),
        prayerJournalEntries: await db.prayerJournalEntries.toArray(),
        focusSessions: await db.focusSessions.toArray(),
        stepLogs: await db.stepLogs.toArray(),
        waterLogs: await db.waterLogs.toArray(),
        sleepLogs: await db.sleepLogs.toArray(),
        memories: await db.memories.toArray(),
        meals: await db.meals.toArray(),
        journalEntries: await db.journalEntries.toArray(),
        gratitudeEntries: await db.gratitudeEntries.toArray(),
        calendarEvents: await db.calendarEvents.toArray(),
        achievements: allAchievements,
      },
      "female",
      "2026-12-26",
    );
    const prod10 = evaluatedFemale.find(
      (e) => e.definition.code === "prod_tasks_10",
    );
    assert.equal(prod10?.unlocked, false);
    assert.equal(prod10?.progressPercent, 10);
  } finally {
    await db.delete();
  }
});

test("Stage 11 Local Notifications suppress completed tasks, avoid duplicates, respect preferences, and fall back to IndexedDB", async () => {
  const updatedSettings = updateNotificationPreferences({
    tasks: true,
    assignments: true,
    habits: true,
    prayers: false,
    browserNotificationsEnabled: false,
  });
  assert.equal(updatedSettings.notificationPreferences?.prayers, false);
  assert.equal(getLocalSettings().notificationPreferences?.prayers, false);

  const dbName = `ts-stage11-notif-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const tasksRepo = createTasksRepository(() => db);

  try {
    await db.open();

    // Active task due today -> reminds
    await tasksRepo.tasks.create(
      {
        title: "Active Task Reminder",
        category: "Daily",
        tags: [],
        date: "2026-12-26",
        dueDate: "2026-12-26",
        priority: "medium",
        completed: false,
        completedAt: null,
        assignedTo: "female",
        recurrence: "none",
      },
      { profileId: "female", visibility: "shared" },
    );

    // Completed task -> suppressed!
    await tasksRepo.tasks.create(
      {
        title: "Already Finished Task",
        category: "Daily",
        tags: [],
        date: "2026-12-26",
        dueDate: "2026-12-26",
        priority: "medium",
        completed: true,
        completedAt: "2026-12-26T08:00:00.000Z",
        assignedTo: "female",
        recurrence: "none",
      },
      { profileId: "female", visibility: "shared" },
    );

    // Calendar event today -> reminds
    await tasksRepo.calendarEvents.create(
      {
        title: "Evening Study Block",
        date: "2026-12-26",
        startTime: "18:00",
        category: "Study",
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    const prefs =
      updatedSettings.notificationPreferences ??
      createDefaultNotificationPreferences();

    const preview = evaluateLocalReminders({
      todayIso: "2026-12-26",
      currentTimeHHmm: "19:00",
      viewerProfileId: "female",
      preferences: prefs,
      tasks: await db.tasks.toArray(),
      assignments: [],
      habits: [],
      habitLogs: [],
      bibleReadings: [],
      prayerRequests: [],
      prayerLogs: [],
      focusSessions: [],
      calendarEvents: await db.calendarEvents.toArray(),
    });
    assert.ok(preview.some((p) => p.title.includes("Active Task Reminder")));
    assert.ok(!preview.some((p) => p.title.includes("Already Finished Task")));
    assert.ok(preview.some((p) => p.title.includes("Evening Study Block")));

    const firstInsert = await syncLocalNotifications(db, {
      todayIso: "2026-12-26",
      viewerProfileId: "female",
      preferences: prefs,
      ignoreTimeGate: true,
    });
    assert.equal(firstInsert.length, 2);

    // Second sync produces 0 duplicates
    const secondInsert = await syncLocalNotifications(db, {
      todayIso: "2026-12-26",
      viewerProfileId: "female",
      preferences: prefs,
      ignoreTimeGate: true,
    });
    assert.equal(secondInsert.length, 0);
  } finally {
    await db.delete();
  }
});

test("Stage 11 Analytics integration, Dexie v8 -> v9 migration preserving data, and Backup/Restore", async () => {
  const dbName = `ts-stage11-mig-${Date.now()}`;
  const legacyDb = new Dexie(dbName);
  legacyDb.version(8).stores(STORE_SCHEMAS_V8);
  await legacyDb.open();

  await legacyDb.table("calendarEvents").put({
    id: "v8-cal-1",
    date: "2026-12-26",
    category: "Personal",
    title: "Existing v8 Calendar Event",
    createdBy: "female",
    updatedBy: "female",
    createdAt: "2026-12-25T10:00:00.000Z",
    updatedAt: "2026-12-25T10:00:00.000Z",
    visibility: "shared",
    syncStatus: "local",
  });
  await legacyDb.table("bibleChapters").put({
    id: "WEB:Genesis:1",
    translationCode: "WEB",
    book: "Genesis",
    bookOrder: 1,
    testament: "old",
    chapter: 1,
    verses: [{ verse: 1, text: "In the beginning..." }],
    sourceLabel: "World English Bible",
    createdBy: "female",
    updatedBy: "female",
    createdAt: "2026-12-25T10:00:00.000Z",
    updatedAt: "2026-12-25T10:00:00.000Z",
    visibility: "shared",
    syncStatus: "local",
  });
  legacyDb.close();

  const upgradedDb = createDatabaseInstance(dbName);
  const restoredDbName = `ts-stage11-restored-${Date.now()}`;
  const restoredDb = createDatabaseInstance(restoredDbName);

  try {
    await upgradedDb.open();
    assert.equal(upgradedDb.verno, 9);

    const preservedEvent = await upgradedDb.calendarEvents.get("v8-cal-1");
    assert.equal(preservedEvent?.title, "Existing v8 Calendar Event");
    assert.equal(preservedEvent?.assignedTo, "female");

    const preservedWebChapter =
      await upgradedDb.bibleChapters.get("WEB:Genesis:1");
    assert.equal(preservedWebChapter?.translationCode, "WEB");

    const tasksRepo = createTasksRepository(() => upgradedDb);
    await tasksRepo.tasks.create(
      {
        title: "Analytics Check Task",
        category: "Work",
        tags: [],
        date: "2026-12-26",
        dueDate: "2026-12-26",
        priority: "medium",
        completed: true,
        completedAt: "2026-12-26T12:00:00.000Z",
        assignedTo: "both",
        recurrence: "none",
      },
      { profileId: "female", visibility: "shared" },
    );
    await syncAchievementsForProfile(upgradedDb, "female", "2026-12-26");

    const report = computeAnalyticsReport(
      {
        profiles: await upgradedDb.profiles.toArray(),
        habits: await upgradedDb.habits.toArray(),
        habitLogs: await upgradedDb.habitLogs.toArray(),
        tasks: await upgradedDb.tasks.toArray(),
        assignments: await upgradedDb.assignments.toArray(),
        goals: await upgradedDb.goals.toArray(),
        bibleReadings: await upgradedDb.bibleReadings.toArray(),
        bibleTranslations: await upgradedDb.bibleTranslations.toArray(),
        bibleChapters: await upgradedDb.bibleChapters.toArray(),
        bibleVerseAnnotations: await upgradedDb.bibleVerseAnnotations.toArray(),
        savedVerses: await upgradedDb.savedVerses.toArray(),
        bibleNotes: await upgradedDb.bibleNotes.toArray(),
        prayerRequests: await upgradedDb.prayerRequests.toArray(),
        prayerUpdates: await upgradedDb.prayerUpdates.toArray(),
        prayerLogs: await upgradedDb.prayerLogs.toArray(),
        prayerJournalEntries: await upgradedDb.prayerJournalEntries.toArray(),
        focusSessions: await upgradedDb.focusSessions.toArray(),
        calendarEvents: await upgradedDb.calendarEvents.toArray(),
        achievements: await upgradedDb.achievements.toArray(),
      },
      {
        preset: "last_7_days",
        profileScope: "all",
        reportCategory: "calendar_achievements",
        granularity: "daily",
      },
      "2026-12-26",
      "female",
    );

    assert.ok(report.calendarAchievements.totalScheduledEvents >= 2);
    assert.ok(report.calendarAchievements.unlockedAchievementsCount >= 1);
    assert.ok(report.calendarAchievements.monthlyEventDistribution.length >= 1);

    // Backup export + restore preserves calendar events, achievements & WEB chapters
    const exported = await exportDatabaseBackup({ includePhotos: false }, upgradedDb);
    await restoredDb.open();
    await applyBackupImport(exported, "replace_all", restoredDb);

    assert.equal(
      (await restoredDb.calendarEvents.get("v8-cal-1"))?.title,
      "Existing v8 Calendar Event",
    );
    assert.equal(
      (await restoredDb.bibleChapters.get("WEB:Genesis:1"))?.book,
      "Genesis",
    );
    assert.ok((await restoredDb.achievements.count()) >= 1);
  } finally {
    await upgradedDb.delete();
    await restoredDb.delete();
  }
});
