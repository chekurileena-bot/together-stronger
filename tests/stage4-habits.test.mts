import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import Dexie from "dexie";
import {
  buildHabitHeatmapDays,
  calculateHabitStreaks,
  computeHabitRates,
  formatHabitFrequencyLabel,
  isHabitRelevantToProfile,
  isHabitScheduledOnDate,
} from "../src/features/habits/logic.ts";
import { exportDatabaseBackup } from "../src/lib/database/backup/export.ts";
import {
  applyBackupImport,
  inspectBackupImport,
} from "../src/lib/database/backup/import.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { CURRENT_DB_VERSION } from "../src/lib/database/migrations.ts";
import { createHabitsRepository } from "../src/lib/database/repositories/habits.repository.ts";
import { STORE_SCHEMAS_V3 } from "../src/lib/database/schema.ts";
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

test("habits: CRUD, archive, profile assignment, and shared/private visibility", async () => {
  resetLocalSettings();
  const dbName = `ts-stage4-crud-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  try {
    const repo = createHabitsRepository(() => db);

    const sharedHabit = await repo.habits.create(
      {
        title: "Evening Devotional",
        description: "Pray and read scripture together",
        category: "Spiritual",
        icon: "book-open",
        color: "lavender",
        assignedTo: "both",
        frequency: "daily",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        dailyTarget: 1,
        targetPerWeek: 7,
        startDate: "2026-12-01",
        targetDate: null,
        preferredTime: "20:30",
        reminderTime: "20:15",
        archived: false,
      },
      { profileId: "female", visibility: "shared" },
    );

    const privateMaleHabit = await repo.habits.create(
      {
        title: "Morning Pushups",
        category: "Health",
        icon: "dumbbell",
        color: "blue",
        assignedTo: "male",
        frequency: "weekdays",
        weekdays: [1, 3, 5],
        dailyTarget: 1,
        targetPerWeek: 3,
        startDate: "2026-12-01",
        archived: false,
      },
      { profileId: "male", visibility: "private" },
    );

    assert.equal((await repo.habits.list("female")).length, 1);
    assert.equal((await repo.habits.list("male")).length, 2);
    assert.equal(isHabitRelevantToProfile(privateMaleHabit, "female"), false);
    assert.equal(isHabitRelevantToProfile(sharedHabit, "male"), true);

    const edited = await repo.habits.update(
      sharedHabit.id,
      { title: "Evening Devotional & Prayer" },
      "male",
    );
    assert.equal(edited.title, "Evening Devotional & Prayer");

    const archived = await repo.setHabitArchived(sharedHabit.id, true, "male");
    assert.equal(archived.archived, true);

    await repo.habits.update(sharedHabit.id, { archived: false }, "male");
    await repo.toggleHabitLog(sharedHabit.id, "2026-12-24", {
      profileId: "female",
    });
    assert.equal(await db.habitLogs.count(), 1);

    await repo.deleteHabitWithLogs(sharedHabit.id);
    assert.equal(await db.habits.get(sharedHabit.id), undefined);
    assert.equal(await db.habitLogs.count(), 0);
  } finally {
    db.close();
    await db.delete();
  }
});

test("habits: daily, weekday, custom, and weekly scheduling plus duplicate log prevention", async () => {
  const dbName = `ts-stage4-schedule-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  try {
    const repo = createHabitsRepository(() => db);

    // 2026-12-21 is Mon (1), 22 Tue (2), 23 Wed (3), 24 Thu (4), 25 Fri (5)
    const weekdayHabit = await repo.habits.create({
      title: "Gym Session",
      category: "Health",
      icon: "dumbbell",
      color: "mint",
      assignedTo: "both",
      frequency: "weekdays",
      weekdays: [1, 3, 5], // Mon, Wed, Fri
      dailyTarget: 1,
      targetPerWeek: 3,
      startDate: "2026-12-21",
      targetDate: "2026-12-31",
      archived: false,
    });

    assert.equal(isHabitScheduledOnDate(weekdayHabit, "2026-12-20"), false); // before startDate
    assert.equal(isHabitScheduledOnDate(weekdayHabit, "2026-12-21"), true); // Mon
    assert.equal(isHabitScheduledOnDate(weekdayHabit, "2026-12-22"), false); // Tue
    assert.equal(isHabitScheduledOnDate(weekdayHabit, "2026-12-23"), true); // Wed
    assert.equal(isHabitScheduledOnDate(weekdayHabit, "2026-12-25"), true); // Fri
    assert.equal(formatHabitFrequencyLabel(weekdayHabit), "Mon, Wed, Fri");

    const customHabit = await repo.habits.create({
      title: "Deep Clean Study Desk",
      category: "Productivity",
      icon: "sparkles",
      color: "lavender",
      assignedTo: "both",
      frequency: "custom",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      customIntervalDays: 3,
      dailyTarget: 1,
      targetPerWeek: 2,
      startDate: "2026-12-20",
      archived: false,
    });

    assert.equal(isHabitScheduledOnDate(customHabit, "2026-12-20"), true);
    assert.equal(isHabitScheduledOnDate(customHabit, "2026-12-21"), false);
    assert.equal(isHabitScheduledOnDate(customHabit, "2026-12-23"), true);

    // Duplicate prevention: calling setHabitCompletion twice on same date keeps 1 row
    await repo.setHabitCompletion(weekdayHabit.id, "2026-12-21", true, {
      profileId: "female",
      notes: "First note",
    });
    await repo.setHabitCompletion(weekdayHabit.id, "2026-12-21", true, {
      profileId: "female",
      notes: "Updated note",
    });

    const femaleLogs = await db.habitLogs
      .where("habitId")
      .equals(weekdayHabit.id)
      .toArray();
    assert.equal(femaleLogs.length, 1);
    assert.equal(femaleLogs[0].notes, "Updated note");

    // Partner profile can log the same date independently without collision
    await repo.setHabitCompletion(weekdayHabit.id, "2026-12-21", true, {
      profileId: "male",
    });
    assert.equal(
      await db.habitLogs.where("habitId").equals(weekdayHabit.id).count(),
      2,
    );

    // Toggle reopens (removes) only active profile's log
    const toggled = await repo.toggleHabitLog(weekdayHabit.id, "2026-12-21", {
      profileId: "female",
    });
    assert.equal(toggled.completed, false);
    assert.equal(
      await db.habitLogs.where("habitId").equals(weekdayHabit.id).count(),
      1,
    );
  } finally {
    db.close();
    await db.delete();
  }
});

test("habits: frequency-aware streaks, weekly/monthly rates, missed days, and heatmap", async () => {
  const dbName = `ts-stage4-streaks-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  try {
    const repo = createHabitsRepository(() => db);

    // Mon/Wed/Fri habit starting Dec 14 (Mon)
    const mwfHabit = await repo.habits.create({
      title: "Run 5k",
      category: "Health",
      icon: "footprints",
      color: "mint",
      assignedTo: "both",
      frequency: "weekdays",
      weekdays: [1, 3, 5],
      dailyTarget: 1,
      targetPerWeek: 3,
      startDate: "2026-12-14",
      archived: false,
    });

    // Complete Mon 14, Wed 16, Fri 18 (3 consecutive scheduled days -> unscheduled Tue/Thu/Sat/Sun don't break it!)
    // Miss Mon 21 -> streak resets!
    // Complete Wed 23 and Fri 25 -> current streak = 2, longest = 3
    for (const day of [
      "2026-12-14",
      "2026-12-16",
      "2026-12-18",
      "2026-12-23",
      "2026-12-25",
    ]) {
      await repo.setHabitCompletion(mwfHabit.id, day, true, {
        profileId: "female",
      });
    }

    const logs = await repo.habitLogs.list("female");
    const streaks = calculateHabitStreaks(
      mwfHabit,
      logs,
      "2026-12-25",
      "female",
    );
    assert.equal(streaks.currentStreak, 2);
    assert.equal(streaks.longestStreak, 3);
    assert.equal(streaks.totalCompletedDays, 5);
    assert.equal(streaks.unitLabel, "days");

    const rates = computeHabitRates(mwfHabit, logs, "2026-12-25", "female");
    assert.equal(rates.weeklyCompleted, 2); // Wed 23 & Fri 25 out of Mon/Wed/Fri (3)
    assert.equal(rates.weeklyTarget, 3);
    assert.equal(rates.weeklyPercent, 67);
    assert.ok(rates.monthlyPercent > 0);

    const heatmap = buildHabitHeatmapDays(
      mwfHabit,
      logs,
      "2026-12",
      "2026-12-25",
      "female",
    );
    assert.equal(heatmap.length, 31);
    assert.equal(heatmap.find((d) => d.date === "2026-12-21")?.status, "missed");
    assert.equal(
      heatmap.find((d) => d.date === "2026-12-22")?.status,
      "unscheduled",
    );
    assert.equal(
      heatmap.find((d) => d.date === "2026-12-23")?.status,
      "completed",
    );
    assert.equal(
      heatmap.find((d) => d.date === "2026-12-28")?.status,
      "upcoming",
    );

    // Weekly-target habit streak (weeks meeting targetPerWeek)
    const weeklyHabit = await repo.habits.create({
      title: "Date Night Walk",
      category: "Relationship",
      icon: "heart",
      color: "pink",
      assignedTo: "both",
      frequency: "weekly",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      dailyTarget: 1,
      targetPerWeek: 2,
      startDate: "2026-12-06",
      archived: false,
    });
    for (const day of ["2026-12-07", "2026-12-10", "2026-12-14", "2026-12-17"]) {
      await repo.setHabitCompletion(weeklyHabit.id, day, true, {
        profileId: "female",
      });
    }
    const allLogs = await repo.habitLogs.list("female");
    const weeklyStreaks = calculateHabitStreaks(
      weeklyHabit,
      allLogs,
      "2026-12-20",
      "female",
    );
    assert.equal(weeklyStreaks.currentStreak, 2);
    assert.equal(weeklyStreaks.unitLabel, "weeks");
  } finally {
    db.close();
    await db.delete();
  }
});

test("habits: Dexie v3 -> v4 migration, refresh persistence, and backup/restore compatibility", async () => {
  resetLocalSettings();
  const dbName = `ts-stage4-migrate-${Date.now()}`;

  // Seed a v3 database with a legacy HabitRecord lacking Stage 4 fields
  const v3Db = new Dexie(dbName);
  v3Db.version(3).stores(STORE_SCHEMAS_V3);
  await v3Db.open();
  await v3Db.table("habits").add({
    id: "legacy-habit-1",
    title: "Drink 2L Water",
    category: "Health",
    frequency: "daily",
    targetPerWeek: 7,
    archived: false,
    createdAt: "2026-12-10T08:00:00.000Z",
    updatedAt: "2026-12-10T08:00:00.000Z",
    createdBy: "female",
    updatedBy: "female",
    visibility: "shared",
    syncStatus: "local",
  });
  v3Db.close();

  const db1 = createDatabaseInstance(dbName);
  try {
    await db1.open();
    assert.equal(db1.verno, CURRENT_DB_VERSION);
    const migrated = await db1.habits.get("legacy-habit-1");
    assert.equal(migrated?.icon, "flame");
    assert.equal(migrated?.color, "peach");
    assert.equal(migrated?.assignedTo, "both");
    assert.equal(migrated?.startDate, "2026-12-10");

    const repo = createHabitsRepository(() => db1);
    await repo.setHabitCompletion("legacy-habit-1", "2026-12-24", true, {
      profileId: "female",
      notes: "Completed 2L",
    });

    const backup = await exportDatabaseBackup({ includePhotos: false }, db1);
    db1.close();

    // Reopen fresh instance (simulates browser refresh) and test backup restore
    const db2 = createDatabaseInstance(dbName);
    try {
      const persisted = await db2.habits.get("legacy-habit-1");
      assert.equal(persisted?.title, "Drink 2L Water");
      assert.equal(await db2.habitLogs.count(), 1);

      const inspected = await inspectBackupImport(JSON.stringify(backup), db2);
      assert.equal(inspected.valid, true);
      if (!inspected.valid) throw new Error("Expected valid backup");

      await applyBackupImport(inspected.payload, "replace_all", db2);
      assert.equal((await db2.habits.get("legacy-habit-1"))?.startDate, "2026-12-10");
      assert.equal(await db2.habitLogs.count(), 1);
    } finally {
      db2.close();
    }
  } finally {
    await Dexie.delete(dbName);
  }
});
