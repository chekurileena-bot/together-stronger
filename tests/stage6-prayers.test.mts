import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import Dexie from "dexie";
import {
  computeDailyPrayerStats,
  filterPrayerJournalEntries,
  filterPrayerRequests,
  parsePrayerTags,
  PRAYER_CATEGORIES,
  resolvePrayerPriority,
  resolvePrayerStatus,
} from "../src/features/prayers/logic.ts";
import { exportDatabaseBackup } from "../src/lib/database/backup/export.ts";
import {
  applyBackupImport,
  inspectBackupImport,
} from "../src/lib/database/backup/import.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { CURRENT_DB_VERSION } from "../src/lib/database/migrations.ts";
import { createPrayersRepository } from "../src/lib/database/repositories/prayers.repository.ts";
import { STORE_SCHEMAS_V6 } from "../src/lib/database/schema.ts";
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

test("Prayer requests support CRUD, updates, answering with testimony, reopening, archiving, filters, and atomic deletion", async () => {
  const dbName = `ts-stage6-prayers-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const repo = createPrayersRepository(() => db);

  try {
    await db.open();
    assert.ok(PRAYER_CATEGORIES.includes("Spiritual Growth"));

    const p1 = await repo.prayerRequests.create(
      {
        title: "Peace and focus for finals",
        details: "Praying for clarity and calm.",
        category: "Studies",
        priority: "high",
        status: "active",
        answered: false,
        answeredAt: null,
        createdDate: "2026-12-20",
        targetDate: "2026-12-28",
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    const p2Private = await repo.prayerRequests.create(
      {
        title: "Personal heart check",
        details: "Private request.",
        category: "Spiritual Growth",
        priority: "medium",
        status: "active",
        answered: false,
        answeredAt: null,
        createdDate: "2026-12-24",
        targetDate: null,
        assignedTo: "male",
      },
      { profileId: "male", visibility: "private" },
    );

    // Visibility check
    assert.equal((await repo.prayerRequests.list("female")).length, 1);
    assert.equal((await repo.prayerRequests.list("male")).length, 2);

    // Edit request
    const updated = await repo.prayerRequests.update(
      p1.id,
      { priority: "medium", details: "Updated prayer details." },
      "male",
    );
    assert.equal(resolvePrayerPriority(updated), "medium");

    // Add prayer update note
    const updRes = await repo.addPrayerUpdate(
      p1.id,
      "Had a peaceful study session today.",
      false,
      "2026-12-22",
      "female",
    );
    assert.equal(updRes.prayer.answered, false);
    assert.equal(resolvePrayerStatus(updRes.prayer), "active");

    // Mark answered with testimony
    const ansRes = await repo.addPrayerUpdate(
      p1.id,
      "Completed exams calmly.",
      true,
      "2026-12-25",
      "female",
      "God gave clear peace throughout every paper.",
    );
    assert.equal(ansRes.prayer.answered, true);
    assert.equal(resolvePrayerStatus(ansRes.prayer), "answered");
    assert.equal(ansRes.prayer.answeredAt, "2026-12-25");
    assert.equal(
      ansRes.prayer.testimony,
      "God gave clear peace throughout every paper.",
    );

    // Reopen answered prayer
    const reopened = await repo.reopenPrayer(
      p1.id,
      "Continuing to pray for final results.",
      "2026-12-26",
      "male",
    );
    assert.equal(reopened.prayer.answered, false);
    assert.equal(resolvePrayerStatus(reopened.prayer), "active");
    assert.equal(reopened.prayer.answeredAt, null);
    assert.equal((await repo.prayerUpdates.list("male")).length, 3);

    // Archive and search/filter
    await repo.prayerRequests.update(
      p2Private.id,
      { status: "archived" },
      "male",
    );

    const maleAll = await repo.prayerRequests.list("male");
    const activeStudies = filterPrayerRequests(maleAll, {
      query: "results".length ? "finals" : "",
      category: "Studies",
      status: "active",
      priority: "medium",
      date: "2026-12-20",
      profileFilter: "both",
    });
    assert.equal(activeStudies.length, 1);

    const archivedOnly = filterPrayerRequests(maleAll, {
      query: "",
      category: "all",
      status: "archived",
      priority: "all",
      date: "",
      profileFilter: "all",
    });
    assert.equal(archivedOnly.length, 1);
    assert.equal(archivedOnly[0].id, p2Private.id);

    // Delete prayer cascades updates
    await repo.deletePrayerWithUpdates(p1.id);
    assert.equal((await repo.prayerUpdates.list("male")).length, 0);
    assert.equal((await repo.prayerRequests.list("male")).length, 1);
  } finally {
    db.close();
    await db.delete();
  }
});

test("Daily prayer tracker prevents duplicates, supports corrections/reopening, and computes weekly/monthly rates & streaks", async () => {
  const dbName = `ts-stage6-tracker-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const repo = createPrayersRepository(() => db);

  try {
    await db.open();

    // Log 4 consecutive days and confirm duplicate call on same date updates rather than duplicating
    await repo.setDailyPrayerLog("2026-12-23", true, {
      profileId: "female",
      durationMinutes: 15,
      notes: "Morning prayer",
    });
    await repo.setDailyPrayerLog("2026-12-23", true, {
      profileId: "female",
      durationMinutes: 20,
      notes: "Corrected duration",
    });
    assert.equal(await db.prayerLogs.count(), 1);

    await repo.setDailyPrayerLog("2026-12-24", true, {
      profileId: "female",
      durationMinutes: 10,
    });
    await repo.setDailyPrayerLog("2026-12-25", true, {
      profileId: "female",
      durationMinutes: 15,
    });
    await repo.setDailyPrayerLog("2026-12-26", true, {
      profileId: "female",
      durationMinutes: 20,
    });

    // Separate historical streak (12-10 .. 12-11)
    await repo.setDailyPrayerLog("2026-12-10", true, { profileId: "female" });
    await repo.setDailyPrayerLog("2026-12-11", true, { profileId: "female" });

    // Male profile log does not pollute female stats
    await repo.setDailyPrayerLog("2026-12-26", true, {
      profileId: "male",
      durationMinutes: 25,
    });

    const allLogs = await repo.prayerLogs.list("female");
    const stats = computeDailyPrayerStats(
      allLogs,
      "2026-12-26",
      "female",
      "daily",
    );
    assert.equal(stats.completedOnSelectedDate, true);
    assert.equal(stats.currentStreak, 4);
    assert.equal(stats.longestStreak, 4);
    assert.equal(stats.weeklyCompleted, 4);
    assert.equal(stats.weeklyPercent, Math.round((4 / 7) * 100));
    assert.equal(stats.monthlyCompleted, 6);
    assert.equal(stats.monthlyTotal, 26);
    assert.equal(stats.totalMinutes, 85);

    // Reopen 2026-12-26 -> completedToday turns false, streak falls back to 3 (ending yesterday)
    await repo.setDailyPrayerLog("2026-12-26", false, { profileId: "female" });
    const afterReopen = await repo.prayerLogs.list("female");
    const reopenStats = computeDailyPrayerStats(
      afterReopen,
      "2026-12-26",
      "female",
      "daily",
    );
    assert.equal(reopenStats.completedOnSelectedDate, false);
    assert.equal(reopenStats.currentStreak, 3);
  } finally {
    db.close();
    await db.delete();
  }
});

test("Prayer Journal supports CRUD, prayer linking, tags, search/filtering, v6->v7 migration, and backup/restore", async () => {
  const dbName = `ts-stage6-migrate-${Date.now()}`;
  const restoreDbName = `ts-stage6-restore-${Date.now()}`;

  // Seed a v6 database with a legacy prayer and an offline WEB chapter to prove preservation
  const v6Db = new Dexie(dbName);
  v6Db.version(6).stores(STORE_SCHEMAS_V6);
  await v6Db.open();
  await v6Db.table("prayerRequests").add({
    id: "v6-prayer-1",
    title: "Pre-v7 Shared Prayer",
    category: "Family",
    details: "Existing prayer before Stage 6.",
    answered: true,
    answeredAt: "2026-12-15",
    createdAt: "2026-12-10T08:00:00.000Z",
    updatedAt: "2026-12-15T08:00:00.000Z",
    createdBy: "female",
    updatedBy: "female",
    visibility: "shared",
    syncStatus: "local",
  });
  await v6Db.table("bibleChapters").add({
    id: "WEB:Genesis:1",
    translationCode: "WEB",
    book: "Genesis",
    bookOrder: 1,
    testament: "old",
    chapter: 1,
    verses: [{ verse: 1, text: "In the beginning, God created the heavens and the earth." }],
    sourceLabel: "World English Bible",
    createdAt: "2026-12-25T00:00:00.000Z",
    updatedAt: "2026-12-25T00:00:00.000Z",
    createdBy: "female",
    updatedBy: "female",
    visibility: "shared",
    syncStatus: "local",
  });
  v6Db.close();

  const db = createDatabaseInstance(dbName);
  const restoreDb = createDatabaseInstance(restoreDbName);

  try {
    await db.open();
    assert.equal(db.verno, CURRENT_DB_VERSION);

    const migratedPrayer = await db.prayerRequests.get("v6-prayer-1");
    assert.equal(migratedPrayer?.status, "answered");
    assert.equal(migratedPrayer?.priority, "medium");
    assert.equal(migratedPrayer?.assignedTo, "both");
    assert.ok(await db.bibleChapters.get("WEB:Genesis:1"));

    const repo = createPrayersRepository(() => db);
    const activePrayer = await repo.prayerRequests.create(
      {
        title: "Guidance for next season",
        details: "Seeking wisdom together.",
        category: "Guidance",
        priority: "high",
        status: "active",
        answered: false,
        answeredAt: null,
        createdDate: "2026-12-26",
        targetDate: null,
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    const tags = parsePrayerTags("gratitude, trust, gratitude, morning");
    assert.deepEqual(tags, ["gratitude", "trust", "morning"]);

    const j1 = await repo.prayerJournalEntries.create(
      {
        date: "2026-12-26",
        entryType: "gratitude",
        title: "Thankful for open doors",
        content: "Grateful for steady provision and guidance.",
        category: "Gratitude",
        tags,
        linkedPrayerId: activePrayer.id,
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    const j2Private = await repo.prayerJournalEntries.create(
      {
        date: "2026-12-25",
        entryType: "spiritual_reflection",
        title: "Quiet morning reflection",
        content: "Private note.",
        category: "Spiritual Growth",
        tags: ["quiet"],
        linkedPrayerId: null,
        assignedTo: "male",
      },
      { profileId: "male", visibility: "private" },
    );

    // Profile visibility
    assert.equal((await repo.prayerJournalEntries.list("female")).length, 1);
    assert.equal((await repo.prayerJournalEntries.list("male")).length, 2);

    // Search & filters
    const filteredJournal = filterPrayerJournalEntries(
      await repo.prayerJournalEntries.list("male"),
      {
        query: "provision",
        entryType: "gratitude",
        category: "Gratitude",
        date: "2026-12-26",
        profileFilter: "both",
        linkedPrayerId: activePrayer.id,
      },
    );
    assert.equal(filteredJournal.length, 1);
    assert.equal(filteredJournal[0].id, j1.id);

    // Edit journal entry
    const editedJ1 = await repo.prayerJournalEntries.update(
      j1.id,
      { title: "Grateful Today" },
      "male",
    );
    assert.equal(editedJ1.title, "Grateful Today");

    // Log daily prayer tracker entry
    await repo.setDailyPrayerLog("2026-12-26", true, {
      profileId: "female",
      durationMinutes: 15,
      notes: "Prayed together",
    });

    // Export and restore backup
    resetLocalSettings();
    const backup = await exportDatabaseBackup({ includePhotos: false }, db);
    await restoreDb.open();
    const inspected = await inspectBackupImport(
      JSON.stringify(backup),
      restoreDb,
    );
    assert.equal(inspected.valid, true);
    if (inspected.valid) {
      await applyBackupImport(inspected.payload, "replace_all", restoreDb);
    }

    assert.ok(await restoreDb.prayerRequests.get("v6-prayer-1"));
    assert.ok(await restoreDb.prayerRequests.get(activePrayer.id));
    assert.equal((await restoreDb.prayerJournalEntries.toArray()).length, 2);
    assert.equal((await restoreDb.prayerLogs.toArray()).length, 1);
    assert.ok(await restoreDb.bibleChapters.get("WEB:Genesis:1"));

    // Deleting prayer cleanly unlinks journal entry rather than deleting it
    const restoreRepo = createPrayersRepository(() => restoreDb);
    await restoreRepo.deletePrayerWithUpdates(activePrayer.id);
    const unlinkedJournal = await restoreDb.prayerJournalEntries.get(j1.id);
    assert.equal(unlinkedJournal?.linkedPrayerId, null);

    // Delete journal entry cleanly
    await restoreRepo.prayerJournalEntries.delete(j2Private.id);
    assert.equal((await restoreDb.prayerJournalEntries.toArray()).length, 1);
  } finally {
    db.close();
    restoreDb.close();
    await db.delete();
    await restoreDb.delete();
  }
});
