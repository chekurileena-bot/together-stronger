import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import Dexie from "dexie";
import {
  formatBibleReference,
  parseBibleReference,
  shiftBibleDateIso,
} from "../src/features/bible/bible-books.ts";
import {
  filterBibleNotes,
  getRecentBibleNotes,
  parseNoteTags,
} from "../src/features/bible/notes-logic.ts";
import {
  buildVerseShareText,
  filterSavedVerses,
  getDailyPromiseForDate,
} from "../src/features/bible/promise-logic.ts";
import {
  computeReadingStats,
  generatePlanSchedule,
  READING_PLAN_TEMPLATES,
  splitReadingsByTimeline,
} from "../src/features/bible/reading-logic.ts";
import { exportDatabaseBackup } from "../src/lib/database/backup/export.ts";
import {
  applyBackupImport,
  inspectBackupImport,
} from "../src/lib/database/backup/import.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { CURRENT_DB_VERSION } from "../src/lib/database/migrations.ts";
import { createBibleRepository } from "../src/lib/database/repositories/bible.repository.ts";
import { STORE_SCHEMAS_V4 } from "../src/lib/database/schema.ts";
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

test("Bible reading plans support templates, CRUD, pause/resume, completion, reopening, streaks, and timeline navigation", async () => {
  const dbName = `ts-stage5-reading-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const repo = createBibleRepository(() => db);

  try {
    // Verify all 4 templates produce valid schedules without invented scripture quotes
    for (const tpl of READING_PLAN_TEMPLATES) {
      const target = shiftBibleDateIso("2026-12-01", tpl.defaultDays - 1);
      const schedule = generatePlanSchedule({
        templateKey: tpl.key,
        startDate: "2026-12-01",
        targetDate: target,
        booksIncluded: tpl.books,
        assignedTo: "both",
      });
      assert.ok(schedule.length > 0, `Template ${tpl.key} generated entries`);
      assert.equal(schedule[0].completed, false);
    }

    // Create a custom 3-day plan across James (5 chapters)
    const customSchedule = generatePlanSchedule({
      templateKey: "custom",
      startDate: "2026-12-22",
      targetDate: "2026-12-24",
      booksIncluded: ["James"],
      assignedTo: "both",
    });
    assert.equal(customSchedule.length, 3);

    const created = await repo.createPlanWithReadings(
      {
        templateKey: "custom",
        title: "James Together",
        description: "Three-day study of James",
        status: "active",
        startDate: "2026-12-22",
        targetDate: "2026-12-24",
        assignedTo: "both",
        booksIncluded: ["James"],
        chaptersPerDay: 2,
      },
      customSchedule,
      { profileId: "female", visibility: "shared" },
    );

    assert.equal(created.plan.totalReadings, 3);
    assert.equal((await repo.bibleReadingPlans.list("male")).length, 1);

    // Pause & resume plan
    const paused = await repo.bibleReadingPlans.update(
      created.plan.id,
      { status: "paused" },
      "male",
    );
    assert.equal(paused.status, "paused");
    const resumed = await repo.bibleReadingPlans.update(
      created.plan.id,
      { status: "active" },
      "male",
    );
    assert.equal(resumed.status, "active");

    // Complete all 3 readings chronologically and verify reading streak & plan auto-completion
    for (const r of created.readings) {
      await repo.toggleReadingCompleted(r.id, true, "female", {
        durationMinutes: 15,
        reflection: "Encouraging wisdom.",
      });
    }

    const planAfterDone = await repo.bibleReadingPlans.getById(created.plan.id);
    assert.equal(planAfterDone?.status, "completed");

    const allReadingsDone = await repo.bibleReadings.list("female");
    const statsDone = computeReadingStats(allReadingsDone, "2026-12-24");
    assert.equal(statsDone.totalCompleted, 3);
    assert.equal(statsDone.totalRemaining, 0);
    assert.equal(statsDone.overallPercent, 100);
    assert.equal(statsDone.currentStreak, 3);
    assert.equal(statsDone.totalMinutes, 45);

    // Reopen one reading -> plan reverts to active and streak updates
    const reopened = await repo.toggleReadingCompleted(
      created.readings[2].id,
      false,
      "female",
    );
    assert.equal(reopened.completed, false);
    assert.equal(reopened.completedAt, null);

    const planReopened = await repo.bibleReadingPlans.getById(created.plan.id);
    assert.equal(planReopened?.status, "active");

    const afterReopenList = await repo.bibleReadings.list("female");
    const statsReopened = computeReadingStats(afterReopenList, "2026-12-24");
    assert.equal(statsReopened.totalCompleted, 2);
    assert.equal(statsReopened.totalRemaining, 1);
    assert.equal(statsReopened.dailyCompleted, 0);
    assert.equal(statsReopened.currentStreak, 2);

    // Date navigation & timeline split on 2026-12-23
    const timeline = splitReadingsByTimeline(afterReopenList, "2026-12-23");
    assert.equal(timeline.today.length, 1);
    assert.equal(timeline.upcoming.length, 1);
    assert.ok(timeline.history.length >= 2);

    // Delete plan cascades its scheduled readings cleanly
    await repo.deletePlanWithReadings(created.plan.id);
    assert.equal(await db.bibleReadingPlans.count(), 0);
    assert.equal(await db.bibleReadings.count(), 0);
  } finally {
    db.close();
    await db.delete();
  }
});

test("Daily Bible Promise supports CRUD, favourites, search/filtering, date history, and sharing text", async () => {
  const dbName = `ts-stage5-promise-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const repo = createBibleRepository(() => db);

  try {
    const v1 = await repo.savedVerses.create(
      {
        reference: "Psalms 23:1",
        text: "Personal verse entry 1 for testing.",
        translation: "Personal",
        category: "Peace",
        book: "Psalms",
        date: "2026-12-24",
        isPromise: true,
        isFavorite: true,
        notes: "Morning reflection on trust.",
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    const v2 = await repo.savedVerses.create(
      {
        reference: "Romans 8:28",
        text: "Personal verse entry 2 for testing.",
        translation: "Personal",
        category: "Hope",
        book: "Romans",
        date: "2026-12-23",
        isPromise: true,
        isFavorite: false,
        notes: "Shared reminder.",
        assignedTo: "male",
      },
      { profileId: "male", visibility: "shared" },
    );

    const v3Private = await repo.savedVerses.create(
      {
        reference: "Proverbs 3:5",
        text: "Private verse reflection.",
        translation: "Personal",
        category: "Wisdom",
        book: "Proverbs",
        date: "2026-12-24",
        isPromise: false,
        isFavorite: true,
        assignedTo: "female",
      },
      { profileId: "female", visibility: "private" },
    );

    // Visibility check: male cannot see female's private verse
    const maleList = await repo.savedVerses.list("male");
    assert.equal(maleList.length, 2);
    assert.ok(!maleList.some((v) => v.id === v3Private.id));

    // Female sees all 3
    const femaleList = await repo.savedVerses.list("female");
    assert.equal(femaleList.length, 3);

    // Date-based daily promise lookup
    const todayPromise = getDailyPromiseForDate(maleList, "2026-12-24");
    assert.equal(todayPromise?.id, v1.id);
    const yesterdayPromise = getDailyPromiseForDate(maleList, "2026-12-23");
    assert.equal(yesterdayPromise?.id, v2.id);

    // Edit & toggle favourite
    const updatedV2 = await repo.savedVerses.update(
      v2.id,
      { isFavorite: true, notes: "Updated peace reflection" },
      "male",
    );
    assert.equal(updatedV2.isFavorite, true);

    // Search & filters
    const byBook = filterSavedVerses(femaleList, {
      query: "",
      book: "Psalms",
      date: "",
      favoritesOnly: false,
      promisesOnly: false,
      profileFilter: "all",
    });
    assert.equal(byBook.length, 1);
    assert.equal(byBook[0].id, v1.id);

    const bySearch = filterSavedVerses(femaleList, {
      query: "morning reflection",
      book: "all",
      date: "2026-12-24",
      favoritesOnly: true,
      promisesOnly: true,
      profileFilter: "both",
    });
    assert.equal(bySearch.length, 1);

    // Share text output
    const shareText = buildVerseShareText(v1);
    assert.ok(shareText.includes("Psalms 23:1"));
    assert.ok(shareText.includes("Morning reflection on trust."));

    // Delete verse
    await repo.deleteVerseAndUnlinkNotes(v2.id);
    assert.equal((await repo.savedVerses.list("male")).length, 1);
  } finally {
    db.close();
    await db.delete();
  }
});

test("Bible Notes support CRUD, reference linking, categories, tags, search/filtering, and saved verse linking", async () => {
  const dbName = `ts-stage5-notes-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const repo = createBibleRepository(() => db);

  try {
    const parsed = parseBibleReference("1 Corinthians 13:4-7");
    assert.equal(parsed.book, "1 Corinthians");
    assert.equal(parsed.chapter, 13);
    assert.equal(parsed.startVerse, 4);
    assert.equal(parsed.endVerse, 7);
    assert.equal(
      formatBibleReference(
        parsed.book,
        parsed.chapter,
        parsed.startVerse,
        parsed.endVerse,
      ),
      "1 Corinthians 13:4-7",
    );

    const verse = await repo.savedVerses.create(
      {
        reference: "John 15:5",
        text: "Sample study verse text.",
        translation: "Personal",
        category: "Faith",
        book: "John",
        date: "2026-12-24",
        isPromise: false,
        isFavorite: true,
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    const tags = parseNoteTags("abiding, grace, abiding, discipleship ");
    assert.deepEqual(tags, ["abiding", "grace", "discipleship"]);

    const note1 = await repo.bibleNotes.create(
      {
        date: "2026-12-24",
        passage: "John 15:1-8",
        title: "Abiding in the Vine",
        category: "Bible Study",
        content: "Key lesson on staying rooted daily.",
        tags,
        book: "John",
        chapter: 15,
        startVerse: 1,
        endVerse: 8,
        linkedVerseId: verse.id,
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    const note2 = await repo.bibleNotes.create(
      {
        date: "2026-12-20",
        passage: "Psalms 121:1-2",
        title: "Sunday Sermon Takeaways",
        category: "Sermon Notes",
        content: "Looking up with steady hope.",
        tags: ["hope", "sermon"],
        book: "Psalms",
        chapter: 121,
        startVerse: 1,
        endVerse: 2,
        linkedVerseId: null,
        assignedTo: "male",
      },
      { profileId: "male", visibility: "private" },
    );

    // Profile visibility check
    const femaleNotes = await repo.bibleNotes.list("female");
    assert.equal(femaleNotes.length, 1);
    const maleNotes = await repo.bibleNotes.list("male");
    assert.equal(maleNotes.length, 2);

    // Search & filter by category, tag, book, linkedVerseId
    const filtered = filterBibleNotes(maleNotes, {
      query: "abiding",
      category: "Bible Study",
      date: "2026-12-24",
      profileFilter: "both",
      linkedVerseId: verse.id,
    });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].id, note1.id);

    // Recent notes ordering
    const recent = getRecentBibleNotes(maleNotes, 5);
    assert.equal(recent.length, 2);

    // Edit note
    const edited = await repo.bibleNotes.update(
      note1.id,
      { category: "Lessons Learned", title: "Abiding Daily" },
      "male",
    );
    assert.equal(edited.category, "Lessons Learned");

    // Deleting linked verse unlinks notes cleanly instead of leaving stale link
    await repo.deleteVerseAndUnlinkNotes(verse.id);
    const unlinkedNote = await repo.bibleNotes.getById(note1.id);
    assert.equal(unlinkedNote?.linkedVerseId, null);

    // Delete note
    await repo.bibleNotes.delete(note2.id);
    assert.equal((await repo.bibleNotes.list("male")).length, 1);
  } finally {
    db.close();
    await db.delete();
  }
});

test("Stage 5 handles v4-to-v5 migration, persistence across reload, and full backup export/restore", async () => {
  const dbName = `ts-stage5-migrate-backup-${Date.now()}`;
  const restoreDbName = `ts-stage5-restore-${Date.now()}`;

  // Step 1: Seed a v4 database and verify v5 upgrade preserves and enriches records
  const v4Db = new Dexie(dbName);
  v4Db.version(4).stores(STORE_SCHEMAS_V4);
  await v4Db.open();
  await v4Db.table("bibleReadings").add({
    id: "legacy-reading-1",
    date: "2026-12-18",
    book: "Luke",
    chapters: "2",
    durationMinutes: 20,
    reflection: "Legacy v4 entry",
    createdAt: "2026-12-18T08:00:00.000Z",
    updatedAt: "2026-12-18T08:00:00.000Z",
    createdBy: "female",
    updatedBy: "female",
    visibility: "shared",
    syncStatus: "local",
  });
  await v4Db.table("savedVerses").add({
    id: "legacy-verse-1",
    reference: "Proverbs 3:5-6",
    text: "Legacy verse text.",
    translation: "Personal",
    category: "Wisdom",
    createdAt: "2026-12-18T08:00:00.000Z",
    updatedAt: "2026-12-18T08:00:00.000Z",
    createdBy: "male",
    updatedBy: "male",
    visibility: "shared",
    syncStatus: "local",
  });
  v4Db.close();

  const db = createDatabaseInstance(dbName);
  const restoreDb = createDatabaseInstance(restoreDbName);

  try {
    await db.open();
    assert.equal(db.verno, CURRENT_DB_VERSION);

    const migratedReading = await db.bibleReadings.get("legacy-reading-1");
    assert.equal(migratedReading?.completed, true);
    assert.equal(migratedReading?.assignedTo, "both");

    const migratedVerse = await db.savedVerses.get("legacy-verse-1");
    assert.equal(migratedVerse?.book, "Proverbs");
    assert.equal(migratedVerse?.isFavorite, true);

    // Add new Stage 5 plan, note, and private verse
    const repo = createBibleRepository(() => db);
    const schedule = generatePlanSchedule({
      templateKey: "psalms_proverbs",
      startDate: "2026-12-20",
      targetDate: "2026-12-22",
      booksIncluded: ["Proverbs"],
      assignedTo: "both",
    });
    const { plan } = await repo.createPlanWithReadings(
      {
        templateKey: "psalms_proverbs",
        title: "Proverbs Mini",
        description: "Wisdom reading",
        status: "active",
        startDate: "2026-12-20",
        targetDate: "2026-12-22",
        assignedTo: "both",
        booksIncluded: ["Proverbs"],
        chaptersPerDay: 10,
      },
      schedule,
      { profileId: "female", visibility: "shared" },
    );

    const privateNote = await repo.bibleNotes.create(
      {
        date: "2026-12-24",
        passage: "Proverbs 4:23",
        title: "Guard Your Heart",
        category: "Personal Reflection",
        content: "Private note preserved in backup.",
        tags: ["heart", "wisdom"],
        book: "Proverbs",
        chapter: 4,
        startVerse: 23,
        endVerse: null,
        linkedVerseId: "legacy-verse-1",
        assignedTo: "female",
      },
      { profileId: "female", visibility: "private" },
    );

    // Export JSON backup
    resetLocalSettings();
    const payload = await exportDatabaseBackup({ includePhotos: true }, db);
    const jsonText = JSON.stringify(payload);
    db.close();

    // Persistence across reopening the same IndexedDB instance
    const reopenedDb = createDatabaseInstance(dbName);
    await reopenedDb.open();
    assert.ok(await reopenedDb.bibleReadingPlans.get(plan.id));
    assert.ok(await reopenedDb.bibleNotes.get(privateNote.id));
    reopenedDb.close();

    // Inspect and restore into clean database
    await restoreDb.open();
    const inspection = await inspectBackupImport(jsonText, restoreDb);
    assert.equal(inspection.valid, true);
    if (inspection.valid) {
      await applyBackupImport(inspection.payload, "replace_all", restoreDb);
    }

    const restoredPlan = await restoreDb.bibleReadingPlans.get(plan.id);
    assert.equal(restoredPlan?.title, "Proverbs Mini");
    const restoredNote = await restoreDb.bibleNotes.get(privateNote.id);
    assert.equal(restoredNote?.visibility, "private");
    assert.equal(restoredNote?.assignedTo, "female");
    assert.equal(restoredNote?.linkedVerseId, "legacy-verse-1");
    assert.ok((await restoreDb.bibleReadings.count()) >= 4);
    assert.ok((await restoreDb.savedVerses.count()) >= 1);
  } finally {
    db.close();
    restoreDb.close();
    await db.delete();
    await restoreDb.delete();
  }
});
