import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import {
  exportBackupPayload,
  parseAndValidateBackupFile,
  restoreBackupPayload,
} from "../src/lib/storage/backup.ts";
import {
  clearAllLocalDatabaseData,
  createEntityRepository,
  createLocalDbInstance,
  getStorageUsageInfo,
  resetApplicationStorage,
} from "../src/lib/storage/database.ts";
import {
  deleteOwnedPhoto,
  savePhotoToIndexedDb,
  validateImageFile,
} from "../src/lib/storage/images.ts";
import {
  getActiveProfileId,
  getLocalSettings,
  resetLocalSettings,
  setActiveLocalProfile,
  updateLocalProfileName,
} from "../src/lib/storage/local-storage.ts";
import type {
  AchievementRecord,
  AssignmentRecord,
  BibleNoteRecord,
  BibleReadingRecord,
  EarningRecord,
  ExpenseRecord,
  FavoriteQuoteRecord,
  GratitudeEntryRecord,
  HabitCompletionRecord,
  HabitRecord,
  JournalEntryRecord,
  MealRecord,
  MemoryRecord,
  MonthlyGoalRecord,
  PrayerRequestRecord,
  ScreenTimeLogRecord,
  StepLogRecord,
  StudySessionRecord,
  TaskRecord,
  WaterLogRecord,
} from "../src/lib/storage/storage-types.ts";

// Lightweight in-memory localStorage polyfill for Node test execution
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
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

installMemoryLocalStorage();

test("two local profiles switch cleanly and persist in localStorage", () => {
  resetLocalSettings();
  assert.equal(getActiveProfileId(), "female");

  updateLocalProfileName("female", "Hannah");
  updateLocalProfileName("male", "David");
  setActiveLocalProfile("male");

  const reloaded = getLocalSettings();
  assert.equal(reloaded.activeProfileId, "male");
  assert.equal(reloaded.profiles.female.displayName, "Hannah");
  assert.equal(reloaded.profiles.male.displayName, "David");
});

test("persistence: adding a task, completing a habit, saving a Bible note, and adding a prayer survive DB reopen", async () => {
  resetLocalSettings();
  const dbName = `ts-test-core-${Date.now()}`;
  const db1 = createLocalDbInstance(dbName);

  try {
    setActiveLocalProfile("female");
    const tasksRepo = createEntityRepository<TaskRecord>(
      (d) => d.tasks,
      () => db1,
    );
    const habitsRepo = createEntityRepository<HabitRecord>(
      (d) => d.habits,
      () => db1,
    );
    const completionsRepo = createEntityRepository<HabitCompletionRecord>(
      (d) => d.habitCompletions,
      () => db1,
    );
    const bibleNotesRepo = createEntityRepository<BibleNoteRecord>(
      (d) => d.bibleNotes,
      () => db1,
    );
    const prayersRepo = createEntityRepository<PrayerRequestRecord>(
      (d) => d.prayerRequests,
      () => db1,
    );

    const task = await tasksRepo.create({
      title: "Review weekly groceries",
      dueDate: "2026-12-25",
      priority: "medium",
      completed: false,
      completedAt: null,
      assignedTo: "both",
    });

    setActiveLocalProfile("male");
    const habit = await habitsRepo.create({
      title: "Evening Scripture Reading",
      category: "Faith",
      frequency: "daily",
      targetPerWeek: 7,
      archived: false,
    });

    await completionsRepo.create({
      habitId: habit.id,
      completedDate: "2026-12-24",
    });

    const note = await bibleNotesRepo.create({
      passage: "Ecclesiastes 4:9-12",
      title: "Two are better than one",
      content: "Encouragement for supporting each other daily.",
      tags: ["unity", "encouragement"],
    });

    const prayer = await prayersRepo.create({
      title: "Peace and focus for upcoming exams",
      details: "Praying for clarity and calm rest.",
      answered: false,
      answeredAt: null,
    });

    await prayersRepo.update(
      prayer.id,
      {
        answered: true,
        answeredAt: "2026-12-24T20:00:00.000Z",
        answeredNote: "Felt calm and prepared.",
      },
      "female",
    );

    // Simulate closing and reopening the browser by closing db1 and opening db2
    db1.close();
    const db2 = createLocalDbInstance(dbName);
    try {
      const persistedTask = await db2.tasks.get(task.id);
      const persistedHabit = await db2.habits.get(habit.id);
      const persistedCompletions = await db2.habitCompletions
        .where("habitId")
        .equals(habit.id)
        .toArray();
      const persistedNote = await db2.bibleNotes.get(note.id);
      const persistedPrayer = await db2.prayerRequests.get(prayer.id);

      assert.equal(persistedTask?.title, "Review weekly groceries");
      assert.equal(persistedTask?.createdBy, "female");
      assert.equal(persistedHabit?.title, "Evening Scripture Reading");
      assert.equal(persistedHabit?.createdBy, "male");
      assert.equal(persistedCompletions.length, 1);
      assert.equal(persistedNote?.passage, "Ecclesiastes 4:9-12");
      assert.equal(persistedPrayer?.answered, true);
      assert.equal(persistedPrayer?.createdBy, "male");
      assert.equal(persistedPrayer?.updatedBy, "female");
    } finally {
      db2.close();
    }
  } finally {
    await db1.delete();
  }
});

test("photo storage: validates file types/sizes, stores compressed blob, and enforces owner-only deletion", async () => {
  const dbName = `ts-test-photos-${Date.now()}`;
  const db = createLocalDbInstance(dbName);

  try {
    assert.equal(
      validateImageFile({
        name: "script.pdf",
        type: "application/pdf",
        size: 1024,
      }).valid,
      false,
    );
    assert.equal(
      validateImageFile({
        name: "huge.jpg",
        type: "image/jpeg",
        size: 20 * 1024 * 1024,
      }).valid,
      false,
    );
    assert.equal(
      validateImageFile({
        name: "dinner.webp",
        type: "image/webp",
        size: 256_000,
      }).valid,
      true,
    );

    const fakeBytes = new Uint8Array([1, 2, 3, 4, 5, 6]);
    const saved = await savePhotoToIndexedDb({
      entityType: "meal",
      entityId: "meal-1",
      fileName: "pasta.webp",
      compressed: {
        blob: new Blob([fakeBytes], { type: "image/webp" }),
        mimeType: "image/webp",
        width: 800,
        height: 600,
        originalBytes: 24000,
        compressedBytes: fakeBytes.byteLength,
      },
      profileId: "female",
      db,
    });

    // Male profile cannot delete photo uploaded by female profile
    await assert.rejects(
      () => deleteOwnedPhoto(saved.id, "male", db),
      /Only the female partner profile/,
    );

    // Female profile can delete her own uploaded photo
    await deleteOwnedPhoto(saved.id, "female", db);
    const remaining = await db.photos.count();
    assert.equal(remaining, 0);
  } finally {
    db.close();
    await db.delete();
  }
});

test("backup and restore: exports all 20 record tables + photos, validates JSON, and restores after reset", async () => {
  resetLocalSettings();
  updateLocalProfileName("female", "Grace");
  updateLocalProfileName("male", "Noah");

  const dbName = `ts-test-backup-${Date.now()}`;
  const db = createLocalDbInstance(dbName);

  try {
    const add = <T extends { id: string }>(
      select: (d: typeof db) => { add: (row: T) => Promise<unknown> },
      row: Omit<
        T,
        "id" | "createdBy" | "updatedBy" | "createdAt" | "updatedAt" | "syncStatus"
      >,
    ) =>
      createEntityRepository(select as never, () => db).create(row as never);

    await add<HabitRecord>((d) => d.habits, {
      title: "Morning walk",
      category: "Health",
      frequency: "daily",
      targetPerWeek: 7,
      archived: false,
    });
    await add<HabitCompletionRecord>((d) => d.habitCompletions, {
      habitId: "h1",
      completedDate: "2026-12-24",
    });
    await add<TaskRecord>((d) => d.tasks, {
      title: "Pack lunch",
      dueDate: "2026-12-24",
      priority: "low",
      completed: true,
      completedAt: "2026-12-24T08:00:00.000Z",
      assignedTo: "female",
    });
    await add<AssignmentRecord>((d) => d.assignments, {
      course: "CS 301",
      title: "Database Essay",
      dueDate: "2026-12-30",
      status: "in_progress",
    });
    await add<MonthlyGoalRecord>((d) => d.monthlyGoals, {
      month: "2026-12",
      title: "Finish Psalms",
      category: "Faith",
      progressPercent: 80,
      completed: false,
    });
    await add<BibleReadingRecord>((d) => d.bibleReadings, {
      date: "2026-12-24",
      book: "Psalms",
      chapters: "23-24",
      durationMinutes: 20,
    });
    await add<BibleNoteRecord>((d) => d.bibleNotes, {
      passage: "Psalm 23:1",
      title: "Shepherd",
      content: "The Lord is my shepherd.",
      tags: ["trust"],
    });
    await add<PrayerRequestRecord>((d) => d.prayerRequests, {
      title: "Wisdom",
      details: "Praying for guidance.",
      answered: false,
      answeredAt: null,
    });
    await add<StudySessionRecord>((d) => d.studySessions, {
      subject: "Algorithms",
      durationMinutes: 45,
      startedAt: "2026-12-24T10:00:00.000Z",
    });
    await add<StepLogRecord>((d) => d.stepLogs, {
      date: "2026-12-24",
      steps: 8500,
      goalSteps: 10000,
    });
    await add<WaterLogRecord>((d) => d.waterLogs, {
      date: "2026-12-24",
      milliliters: 2000,
      goalMilliliters: 2500,
    });
    await add<ScreenTimeLogRecord>((d) => d.screenTimeLogs, {
      date: "2026-12-24",
      minutes: 95,
      category: "Social",
    });
    await add<EarningRecord>((d) => d.earnings, {
      date: "2026-12-24",
      source: "Tutoring",
      amount: 120,
    });
    await add<ExpenseRecord>((d) => d.expenses, {
      date: "2026-12-24",
      category: "Groceries",
      description: "Fruit & vegetables",
      amount: 42.5,
    });
    await add<MealRecord>((d) => d.meals, {
      date: "2026-12-24",
      mealType: "lunch",
      title: "Quinoa bowl",
    });
    await add<MemoryRecord>((d) => d.memories, {
      date: "2026-12-24",
      title: "Evening tea",
      story: "Talked about 2027 goals.",
    });
    await add<JournalEntryRecord>((d) => d.journalEntries, {
      date: "2026-12-24",
      title: "Grateful heart",
      content: "Peaceful day together.",
      mood: "calm",
    });
    await add<GratitudeEntryRecord>((d) => d.gratitudeEntries, {
      date: "2026-12-24",
      items: ["Health", "Family"],
    });
    await add<FavoriteQuoteRecord>((d) => d.favoriteQuotes, {
      quote: "Little by little, a little becomes a lot.",
      author: "Tanzanian Proverb",
    });
    await add<AchievementRecord>((d) => d.achievements, {
      code: "STREAK_7",
      title: "7-Day Streak",
      description: "Completed habits 7 days in a row.",
      unlockedAt: "2026-12-24T12:00:00.000Z",
    });

    await savePhotoToIndexedDb({
      entityType: "memory",
      entityId: "mem-1",
      fileName: "tea.webp",
      compressed: {
        blob: new Blob([new Uint8Array([9, 8, 7, 6])], { type: "image/webp" }),
        mimeType: "image/webp",
        width: 640,
        height: 480,
        originalBytes: 10000,
        compressedBytes: 4,
      },
      profileId: "female",
      db,
    });

    const usageBefore = await getStorageUsageInfo(db);
    assert.equal(usageBefore.totalRecords, 21);
    assert.equal(usageBefore.photoCount, 1);

    const exported = await exportBackupPayload(db);
    const jsonText = JSON.stringify(exported);

    // Reject malformed backup files
    const badResult = await parseAndValidateBackupFile('{"hello":"world"}');
    assert.equal(badResult.valid, false);

    // Validate exported backup
    const goodResult = await parseAndValidateBackupFile(jsonText);
    assert.equal(goodResult.valid, true);
    if (!goodResult.valid) throw new Error("Expected valid backup");
    assert.equal(goodResult.summary.totalRecords, 20);
    assert.equal(goodResult.summary.photoCount, 1);

    // Reset everything, confirm empty, then restore
    await resetApplicationStorage(db);
    assert.equal((await getStorageUsageInfo(db)).totalRecords, 0);
    assert.equal(getLocalSettings().profiles.female.displayName, "Female Partner");

    await restoreBackupPayload(goodResult.payload, db);
    const usageAfter = await getStorageUsageInfo(db);
    assert.equal(usageAfter.totalRecords, 21);
    assert.equal(usageAfter.photoCount, 1);
    assert.equal(getLocalSettings().profiles.female.displayName, "Grace");

    await clearAllLocalDatabaseData(db);
    assert.equal((await getStorageUsageInfo(db)).totalRecords, 0);
  } finally {
    db.close();
    await db.delete();
  }
});
