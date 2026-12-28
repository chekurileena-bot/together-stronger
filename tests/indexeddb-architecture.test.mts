import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import Dexie from "dexie";
import { exportDatabaseBackup } from "../src/lib/database/backup/export.ts";
import {
  applyBackupImport,
  inspectBackupImport,
} from "../src/lib/database/backup/import.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { CURRENT_DB_VERSION } from "../src/lib/database/migrations.ts";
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
import { STORE_SCHEMAS_V1 } from "../src/lib/database/schema.ts";
import { validatePhotoFile } from "../src/lib/database/storage/image-service.ts";
import {
  clearAllDatabaseRecords,
  getStorageManagerReport,
  requestPersistentStorage,
  resetAllLocalData,
} from "../src/lib/database/storage/storage-manager.ts";
import { resetLocalSettings } from "../src/lib/storage/local-storage.ts";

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

const EXPECTED_STORES = [
  "profiles",
  "habits",
  "habitLogs",
  "tasks",
  "assignments",
  "goals",
  "goalProgress",
  "bibleReadingPlans",
  "bibleReadings",
  "bibleNotes",
  "savedVerses",
  "bibleTranslations",
  "bibleChapters",
  "bibleVerseAnnotations",
  "prayerRequests",
  "prayerUpdates",
  "prayerLogs",
  "prayerJournalEntries",
  "focusSessions",
  "healthLogs",
  "stepLogs",
  "waterLogs",
  "sleepLogs",
  "earnings",
  "expenses",
  "meals",
  "mealPhotos",
  "screenTimeLogs",
  "memories",
  "memoryPhotos",
  "journalEntries",
  "journalPhotos",
  "gratitudeEntries",
  "dailyQuotes",
  "achievements",
  "notifications",
  "calendarEvents",
];

test("IndexedDB initialization and schema include all 37 stores and seed default profiles", async () => {
  const dbName = `ts-idb-init-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  try {
    await db.open();
    assert.equal(db.verno, CURRENT_DB_VERSION);

    const tableNames = db.tables.map((t) => t.name).sort();
    assert.deepEqual(tableNames, [...EXPECTED_STORES].sort());

    const profilesRepo = createProfilesRepository(() => db);
    const profiles = await profilesRepo.listProfiles();
    assert.equal(profiles.length, 2);
    assert.ok(profiles.some((p) => p.id === "female"));
    assert.ok(profiles.some((p) => p.id === "male"));
  } finally {
    db.close();
    await db.delete();
  }
});

test("database migrations upgrade cleanly from v1 to v2 preserving existing records", async () => {
  const dbName = `ts-idb-migrate-${Date.now()}`;
  const v1Db = new Dexie(dbName);
  v1Db.version(1).stores(STORE_SCHEMAS_V1);

  try {
    await v1Db.open();
    await v1Db.table("tasks").add({
      id: "pre-upgrade-task",
      title: "Migrate safely",
      category: "System",
      date: "2026-12-24",
      dueDate: null,
      priority: "high",
      completed: false,
      completedAt: null,
      assignedTo: "both",
      createdAt: "2026-12-24T00:00:00.000Z",
      updatedAt: "2026-12-24T00:00:00.000Z",
      createdBy: "female",
      updatedBy: "female",
      visibility: "shared",
      syncStatus: "local",
    });
    v1Db.close();

    const upgradedDb = createDatabaseInstance(dbName);
    try {
      await upgradedDb.open();
      assert.equal(upgradedDb.verno, CURRENT_DB_VERSION);
      const preserved = await upgradedDb.tasks.get("pre-upgrade-task");
      assert.equal(preserved?.title, "Migrate safely");
      assert.equal(preserved?.recurrence, "none");
      assert.deepEqual(preserved?.tags, []);
      const seededProfiles = await upgradedDb.profiles.toArray();
      assert.equal(seededProfiles.length, 2);
    } finally {
      upgradedDb.close();
    }
  } finally {
    await Dexie.delete(dbName);
  }
});

test("repositories support create, edit, search, filters, transactions, and atomic deletion", async () => {
  resetLocalSettings();
  const dbName = `ts-idb-crud-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  try {
    const tasksRepo = createTasksRepository(() => db);
    const habitsRepo = createHabitsRepository(() => db);
    const goalsRepo = createGoalsRepository(() => db);
    const prayersRepo = createPrayersRepository(() => db);
    const bibleRepo = createBibleRepository(() => db);
    const sessionsRepo = createSessionsRepository(() => db);

    const task = await tasksRepo.tasks.create(
      {
        title: "Plan study schedule",
        category: "Study",
        tags: ["study"],
        date: "2026-12-24",
        dueDate: "2026-12-26",
        priority: "high",
        completed: false,
        completedAt: null,
        assignedTo: "both",
        recurrence: "none",
      },
      { profileId: "female", visibility: "shared" },
    );

    const toggled = await tasksRepo.toggleTaskComplete(task.id, "male");
    assert.equal(toggled.task.completed, true);
    assert.equal(toggled.task.updatedBy, "male");

    const searched = await tasksRepo.tasks.search("study", "male");
    assert.equal(searched.length, 1);
    const byCategory = await tasksRepo.tasks.filterByCategory("Study", "male");
    assert.equal(byCategory.length, 1);
    const byDate = await tasksRepo.tasks.filterByDate("2026-12-24", "male");
    assert.equal(byDate.length, 1);

    // Habit + transactional log + atomic cascade delete
    const habit = await habitsRepo.habits.create({
      title: "Morning Hydration",
      category: "Health",
      icon: "droplets",
      color: "blue",
      assignedTo: "both",
      frequency: "daily",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      dailyTarget: 1,
      targetPerWeek: 7,
      startDate: "2026-12-24",
      archived: false,
    });
    await habitsRepo.toggleHabitLog(habit.id, "2026-12-24", {
      profileId: "female",
    });
    assert.equal(await db.habitLogs.count(), 1);
    await habitsRepo.deleteHabitWithLogs(habit.id);
    assert.equal(await db.habits.count(), 0);
    assert.equal(await db.habitLogs.count(), 0);

    // Goal + transactional progress recalculation
    const goal = await goalsRepo.goals.create({
      title: "Save $1000",
      category: "Financial",
      assignedTo: "both",
      month: "2026-12",
      startDate: "2026-12-01",
      targetDate: "2026-12-31",
      trackingMode: "numeric",
      unit: "USD",
      targetValue: 1000,
      currentValue: 0,
      progressPercent: 0,
      completed: false,
      milestones: [],
    });
    const progressed = await goalsRepo.recordGoalProgress(
      goal.id,
      500,
      "2026-12-24",
      "Halfway!",
      "male",
    );
    assert.equal(progressed.goal.progressPercent, 50);
    await goalsRepo.deleteGoalWithProgress(goal.id);
    assert.equal(await db.goals.count(), 0);

    // Prayer + transactional update
    const prayer = await prayersRepo.prayerRequests.create({
      title: "Family health",
      category: "Family",
      details: "Praying for strength.",
      answered: false,
      answeredAt: null,
    });
    const prayerRes = await prayersRepo.addPrayerUpdate(
      prayer.id,
      "Answered with peace!",
      true,
      "2026-12-24",
      "female",
    );
    assert.equal(prayerRes.prayer.answered, true);
    await prayersRepo.deletePrayerWithUpdates(prayer.id);
    assert.equal(await db.prayerUpdates.count(), 0);

    // Bible & session stores
    await bibleRepo.savedVerses.create({
      reference: "Proverbs 3:5-6",
      text: "Trust in the Lord with all your heart.",
      translation: "NIV",
      category: "Trust",
    });
    await sessionsRepo.focusSessions.create({
      sessionType: "bible_reading",
      category: "Faith",
      subject: "Gospel of John",
      date: "2026-12-24",
      startedAt: "2026-12-24T07:00:00.000Z",
      durationMinutes: 25,
    });
    assert.equal(await db.savedVerses.count(), 1);
    assert.equal(await db.focusSessions.count(), 1);
  } finally {
    db.close();
    await db.delete();
  }
});

test("profile separation and shared record visibility work cleanly", async () => {
  const dbName = `ts-idb-visibility-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  try {
    const journalRepo = createJournalRepository(() => db);
    const memoriesRepo = createMemoriesRepository(() => db);

    await journalRepo.journalEntries.create(
      {
        date: "2026-12-24",
        category: "Personal",
        title: "Private reflection",
        content: "Only for female profile.",
      },
      { profileId: "female", visibility: "private" },
    );

    await memoriesRepo.memories.create(
      {
        date: "2026-12-24",
        category: "Milestone",
        title: "Shared dinner walk",
        story: "Visible to both profiles.",
      },
      { profileId: "female", visibility: "shared" },
    );

    const femaleJournals = await journalRepo.journalEntries.list("female");
    const maleJournals = await journalRepo.journalEntries.list("male");
    assert.equal(femaleJournals.length, 1);
    assert.equal(maleJournals.length, 0);

    const maleSharedMemories = await memoriesRepo.memories.list("male");
    assert.equal(maleSharedMemories.length, 1);
  } finally {
    db.close();
    await db.delete();
  }
});

test("image Blob storage supports meal, memory, and journal photos with validation and owner deletion", async () => {
  const dbName = `ts-idb-photos-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  try {
    assert.equal(
      validatePhotoFile({
        name: "bad.exe",
        type: "application/octet-stream",
        size: 100,
      }).valid,
      false,
    );
    assert.equal(
      validatePhotoFile({
        name: "large.png",
        type: "image/png",
        size: 16 * 1024 * 1024,
      }).valid,
      false,
    );

    const mealsRepo = createMealsRepository(() => db);
    const memoriesRepo = createMemoriesRepository(() => db);
    const journalRepo = createJournalRepository(() => db);

    const sampleCompressed = {
      blob: new Blob([new Uint8Array([1, 2, 3, 4])], { type: "image/webp" }),
      mimeType: "image/webp",
      width: 800,
      height: 600,
      originalBytes: 12000,
      compressedBytes: 4,
    };

    const mealRes = await mealsRepo.createMealWithPhoto(
      {
        date: "2026-12-24",
        mealType: "dinner",
        category: "Homemade",
        title: "Roast chicken",
      },
      { fileName: "dinner.webp", compressed: sampleCompressed },
      { profileId: "female", visibility: "shared" },
    );

    const memoryRes = await memoriesRepo.createMemoryWithPhoto(
      {
        date: "2026-12-24",
        category: "Date",
        title: "Sunset coffee",
        story: "Great conversation.",
      },
      { fileName: "coffee.webp", compressed: sampleCompressed },
      { profileId: "male", visibility: "shared" },
    );

    const journalRes = await journalRepo.createEntryWithAttachment(
      {
        date: "2026-12-24",
        category: "Faith",
        title: "Notes",
        content: "Sketch attached.",
      },
      { fileName: "sketch.webp", compressed: sampleCompressed },
      { profileId: "female", visibility: "private" },
    );

    assert.equal((await mealsRepo.listPhotosForMeal(mealRes.meal.id)).length, 1);
    assert.equal(
      (await memoriesRepo.listPhotosForMemory(memoryRes.memory.id)).length,
      1,
    );
    assert.equal(
      (await journalRepo.listAttachments(journalRes.entry.id, "male")).length,
      0,
    );
    assert.equal(
      (await journalRepo.listAttachments(journalRes.entry.id, "female"))
        .length,
      1,
    );

    // Non-owner cannot delete another profile's uploaded photo
    await assert.rejects(
      () => mealsRepo.deleteMealPhoto(mealRes.photo.id, "male"),
      /Only the female profile/,
    );
    await mealsRepo.deleteMealWithPhotos(mealRes.meal.id);
    assert.equal(await db.mealPhotos.count(), 0);
  } finally {
    db.close();
    await db.delete();
  }
});

test("refresh persistence & offline behaviour work without network or backend", async () => {
  const root = process.cwd();
  const swContent = fs.readFileSync(path.join(root, "public", "sw.js"), "utf8");
  assert.match(swContent, /\/offline/);
  assert.match(swContent, /url\.pathname\.startsWith\("\/api\/"\)/);
  assert.ok(
    fs.existsSync(path.join(root, "src", "app", "offline", "page.tsx")),
  );

  // Simulate complete offline mode by forcing globalThis.fetch to reject
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (() =>
    Promise.reject(new Error("Offline"))) as typeof fetch;

  const dbName = `ts-idb-offline-${Date.now()}`;
  const db1 = createDatabaseInstance(dbName);
  try {
    const tasksRepo1 = createTasksRepository(() => db1);
    const created = await tasksRepo1.tasks.create(
      {
        title: "Offline persisted task",
        category: "Daily",
        tags: [],
        date: "2026-12-24",
        dueDate: null,
        priority: "medium",
        completed: false,
        completedAt: null,
        assignedTo: "both",
        recurrence: "none",
      },
      { profileId: "male" },
    );
    db1.close();

    // Reopen fresh instance (simulates browser refresh / restart offline)
    const db2 = createDatabaseInstance(dbName);
    try {
      const reloaded = await db2.tasks.get(created.id);
      assert.equal(reloaded?.title, "Offline persisted task");
      assert.equal(reloaded?.createdBy, "male");
    } finally {
      db2.close();
    }
  } finally {
    globalThis.fetch = originalFetch;
    await Dexie.delete(dbName);
  }
});

test("backup export/import supports optional photos, duplicate detection, merge, and replace", async () => {
  resetLocalSettings();
  const dbName = `ts-idb-backup-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  try {
    const tasksRepo = createTasksRepository(() => db);
    const mealsRepo = createMealsRepository(() => db);

    const t1 = await tasksRepo.tasks.create({
      title: "Task One",
      category: "Home",
      tags: [],
      date: "2026-12-24",
      dueDate: null,
      priority: "low",
      completed: false,
      completedAt: null,
      assignedTo: "both",
      recurrence: "none",
    });

    await mealsRepo.createMealWithPhoto(
      {
        date: "2026-12-24",
        mealType: "lunch",
        category: "Healthy",
        title: "Salad",
      },
      {
        fileName: "salad.webp",
        compressed: {
          blob: new Blob([new Uint8Array([5, 6, 7])], { type: "image/webp" }),
          mimeType: "image/webp",
          width: 400,
          height: 300,
          originalBytes: 5000,
          compressedBytes: 3,
        },
      },
    );

    const dataOnlyBackup = await exportDatabaseBackup(
      { includePhotos: false },
      db,
    );
    assert.equal(dataOnlyBackup.photosIncluded, false);
    assert.equal(dataOnlyBackup.photos.mealPhotos.length, 0);

    const fullBackup = await exportDatabaseBackup({ includePhotos: true }, db);
    assert.equal(fullBackup.photosIncluded, true);
    assert.equal(fullBackup.photos.mealPhotos.length, 1);

    // Duplicate detection against existing DB
    const inspection = await inspectBackupImport(JSON.stringify(fullBackup), db);
    assert.equal(inspection.valid, true);
    if (!inspection.valid) throw new Error("Expected valid backup");
    assert.ok(inspection.summary.duplicates.duplicateRecords >= 4);
    assert.equal(inspection.summary.duplicates.duplicatePhotos, 1);

    // Merge mode skips duplicates and preserves new local edits
    const t2 = await tasksRepo.tasks.create({
      title: "Task Two",
      category: "Home",
      tags: [],
      date: "2026-12-24",
      dueDate: null,
      priority: "medium",
      completed: false,
      completedAt: null,
      assignedTo: "female",
      recurrence: "none",
    });

    const mergeResult = await applyBackupImport(
      inspection.payload,
      "merge_skip_duplicates",
      db,
    );
    assert.equal(mergeResult.importedRecords, 0);
    assert.equal(mergeResult.importedPhotos, 0);
    assert.ok(await db.tasks.get(t1.id));
    assert.ok(await db.tasks.get(t2.id));

    // Replace mode clears current DB and restores backup cleanly
    const replaceResult = await applyBackupImport(
      inspection.payload,
      "replace_all",
      db,
    );
    assert.ok(replaceResult.importedRecords >= 4);
    assert.equal(replaceResult.importedPhotos, 1);
    assert.equal(await db.tasks.get(t2.id), undefined);
    assert.ok(await db.tasks.get(t1.id));

    // Storage manager report & persist fallback
    const report = await getStorageManagerReport(db);
    assert.equal(report.images.mealPhotoCount, 1);
    const persistRes = await requestPersistentStorage();
    assert.equal(typeof persistRes.message, "string");

    await clearAllDatabaseRecords(db);
    assert.equal(await db.tasks.count(), 0);
    await resetAllLocalData(db);
  } finally {
    db.close();
    await db.delete();
  }
});
