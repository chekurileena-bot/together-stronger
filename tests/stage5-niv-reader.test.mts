import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import { BIBLE_BOOKS } from "../src/features/bible/bible-books.ts";
import {
  getTranslationAvailabilityStatus,
  importLicensedBibleContent,
  loadBibleChapter,
  registerAuthorizedBibleAdapter,
  searchAvailableBibleText,
  unregisterAuthorizedBibleAdapter,
  validateLicensedBibleImport,
} from "../src/features/bible/content/niv-provider.ts";
import {
  DEFAULT_TRANSLATION_CODE,
  getTranslationMetadata,
} from "../src/features/bible/content/translations.ts";
import {
  getBooksByTestament,
  getCanonChapterProgress,
  getNextChapterLocation,
  getPreviousChapterLocation,
  parseReadingPlanChapters,
  parseVerseRangeSet,
  TOTAL_BIBLE_CHAPTERS,
} from "../src/features/bible/reader-logic.ts";
import { generatePlanSchedule } from "../src/features/bible/reading-logic.ts";
import { exportDatabaseBackup } from "../src/lib/database/backup/export.ts";
import {
  applyBackupImport,
  inspectBackupImport,
} from "../src/lib/database/backup/import.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { createBibleRepository } from "../src/lib/database/repositories/bible.repository.ts";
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

test("Bible Reader metadata covers all 66 books, OT/NT boundaries, chapter navigation, and progress", () => {
  assert.equal(BIBLE_BOOKS.length, 66);
  assert.equal(TOTAL_BIBLE_CHAPTERS, 1189);

  const ot = getBooksByTestament("old");
  const nt = getBooksByTestament("new");
  assert.equal(ot.length, 39);
  assert.equal(nt.length, 27);
  assert.equal(ot[0].name, "Genesis");
  assert.equal(ot[38].name, "Malachi");
  assert.equal(nt[0].name, "Matthew");
  assert.equal(nt[26].name, "Revelation");

  // Previous / Next navigation boundaries
  assert.equal(getPreviousChapterLocation("Genesis", 1), null);
  assert.deepEqual(getNextChapterLocation("Genesis", 50), {
    book: "Exodus",
    chapter: 1,
  });
  assert.deepEqual(getPreviousChapterLocation("Matthew", 1), {
    book: "Malachi",
    chapter: 4,
  });
  assert.deepEqual(getNextChapterLocation("Malachi", 4), {
    book: "Matthew",
    chapter: 1,
  });
  assert.equal(getNextChapterLocation("Revelation", 22), null);

  // Canon reading progress
  const first = getCanonChapterProgress("Genesis", 1);
  assert.equal(first.currentChapterIndex, 1);
  const last = getCanonChapterProgress("Revelation", 22);
  assert.equal(last.currentChapterIndex, 1189);
  assert.equal(last.percent, 100);

  // Translation separation
  const nivMeta = getTranslationMetadata(DEFAULT_TRANSLATION_CODE);
  assert.equal(nivMeta.code, "NIV");
  assert.equal(nivMeta.name, "New International Version");
  assert.equal(nivMeta.requiresAuthorization, true);
});

test("NIV content layer enforces licensing, prevents fabricated verses, deduplicates imports, and supports offline vs streaming-only licenses", async () => {
  const dbName = `ts-stage5-niv-content-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  try {
    await db.open();

    // Unloaded NIV never claims to be available or fabricates verses
    const initialStatus = await getTranslationAvailabilityStatus("NIV", db);
    assert.equal(initialStatus.isAvailable, false);
    assert.equal(initialStatus.licenseStatus, "unlicensed");

    const unloadedChapter = await loadBibleChapter("NIV", "John", 3, { db });
    assert.equal(unloadedChapter.status, "authorization_required");
    assert.deepEqual(unloadedChapter.verses, []);

    // Reject unauthorized or offline-disallowed payloads
    assert.equal(
      validateLicensedBibleImport({
        schemaVersion: 1,
        translationCode: "NIV",
        license: {
          authorized: false,
          offlinePermitted: true,
          licenseHolder: "Test Licensee",
          licenseReference: "LIC-1",
        },
        chapters: [
          { book: "John", chapter: 3, verses: [{ verse: 1, text: "Sample" }] },
        ],
      }).valid,
      false,
    );

    const noOfflineCheck = validateLicensedBibleImport({
      schemaVersion: 1,
      translationCode: "NIV",
      license: {
        authorized: true,
        offlinePermitted: false,
        licenseHolder: "Test Licensee",
        licenseReference: "LIC-2",
      },
      chapters: [
        { book: "John", chapter: 3, verses: [{ verse: 1, text: "Sample" }] },
      ],
    });
    assert.equal(noOfflineCheck.valid, false);
    assert.match(noOfflineCheck.error ?? "", /offline/i);

    // Reject invalid chapter out of bounds (Jude has 1 chapter)
    assert.equal(
      validateLicensedBibleImport({
        schemaVersion: 1,
        translationCode: "NIV",
        license: {
          authorized: true,
          offlinePermitted: true,
          licenseHolder: "Test Licensee",
          licenseReference: "LIC-3",
        },
        chapters: [
          { book: "Jude", chapter: 5, verses: [{ verse: 1, text: "Sample" }] },
        ],
      }).valid,
      false,
    );

    // Streaming-only runtime adapter (offlinePermitted: false) MUST NOT persist to IndexedDB
    registerAuthorizedBibleAdapter({
      id: "stream-only-test",
      label: "Authorized Stream Adapter",
      supportedTranslations: ["NIV"],
      offlinePermitted: false,
      licenseReference: "STREAM-LIC-1",
      fetchChapter: async (_code, book, chapter) =>
        book === "Psalms" && chapter === 1
          ? [{ verse: 1, text: "Authorized stream-only placeholder line." }]
          : null,
    });

    const streamed = await loadBibleChapter("NIV", "Psalms", 1, { db });
    assert.equal(streamed.status, "available");
    assert.equal(streamed.offlineCached, false);
    assert.equal(await db.bibleChapters.count(), 0);
    unregisterAuthorizedBibleAdapter("stream-only-test");

    // Licensed offline import with duplicate detection
    const progressEvents: number[] = [];
    const importPayload = {
      schemaVersion: 1,
      translationCode: "NIV",
      translationName: "New International Version",
      license: {
        authorized: true,
        offlinePermitted: true,
        licenseHolder: "Authorized Testing Licensee",
        licenseReference: "LIC-OFFLINE-2026",
      },
      chapters: [
        {
          book: "John",
          chapter: 3,
          verses: [
            { verse: 16, text: "Licensed placeholder line for John 3:16." },
            { verse: 17, text: "Licensed placeholder line for John 3:17." },
          ],
        },
        {
          book: "John",
          chapter: 3,
          verses: [
            { verse: 16, text: "Duplicate in same payload should be skipped." },
          ],
        },
      ],
    };

    const res1 = await importLicensedBibleContent(
      importPayload,
      { profileId: "female", db },
      (p) => progressEvents.push(p.percent),
    );
    assert.equal(res1.importedCount, 1);
    assert.equal(res1.skippedDuplicates, 1);
    assert.ok(progressEvents.includes(100));

    // Re-importing same file without replaceExisting skips duplicates cleanly
    const res2 = await importLicensedBibleContent(importPayload, {
      profileId: "male",
      db,
    });
    assert.equal(res2.importedCount, 0);
    assert.equal(res2.skippedDuplicates, 2);
    assert.equal(await db.bibleChapters.count(), 1);

    // Offline status, chapter load, and text search work against IndexedDB
    const statusAfter = await getTranslationAvailabilityStatus("NIV", db);
    assert.equal(statusAfter.isAvailable, true);
    assert.equal(statusAfter.importedChaptersCount, 1);

    const cached = await loadBibleChapter("NIV", "John", 3, { db });
    assert.equal(cached.status, "available");
    assert.equal(cached.offlineCached, true);
    assert.equal(cached.verses.length, 2);

    const searchHits = await searchAvailableBibleText(
      "NIV",
      "John 3:16",
      db,
    );
    assert.equal(searchHits.length, 1);
    assert.equal(searchHits[0].reference, "John 3:16");
  } finally {
    unregisterAuthorizedBibleAdapter("stream-only-test");
    db.close();
    await db.delete();
  }
});

test("Bible Reader supports verse highlighting, bookmarking, notes, reading plan completion, persistence, and backup/restore", async () => {
  const dbName = `ts-stage5-niv-reader-${Date.now()}`;
  const restoreDbName = `ts-stage5-niv-restore-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const restoreDb = createDatabaseInstance(restoreDbName);

  try {
    await db.open();
    const repo = createBibleRepository(() => db);

    // Import licensed chapter for offline test
    await importLicensedBibleContent(
      {
        schemaVersion: 1,
        translationCode: "NIV",
        license: {
          authorized: true,
          offlinePermitted: true,
          licenseHolder: "Authorized Testing Licensee",
          licenseReference: "LIC-READER-1",
        },
        chapters: [
          {
            book: "James",
            chapter: 1,
            verses: [
              { verse: 2, text: "Licensed placeholder text James 1:2." },
              { verse: 5, text: "Licensed placeholder text James 1:5." },
            ],
          },
        ],
      },
      { profileId: "female", db },
    );

    // Highlight & Bookmark a verse
    const ann = await repo.upsertVerseAnnotation(
      {
        translationCode: "NIV",
        book: "James",
        chapter: 1,
        verse: 5,
        reference: "James 1:5",
        highlightColor: "lavender",
        bookmarked: true,
      },
      { profileId: "female", visibility: "shared" },
    );
    assert.equal(ann?.highlightColor, "lavender");
    assert.equal(ann?.bookmarked, true);

    const chapterAnns = await repo.listAnnotationsForChapter(
      "NIV",
      "James",
      1,
      "male",
    );
    assert.equal(chapterAnns.length, 1);

    // Add linked Bible note & saved verse
    const verse = await repo.savedVerses.create(
      {
        reference: "James 1:5",
        text: "Licensed placeholder text James 1:5.",
        translation: "NIV",
        category: "Wisdom",
        book: "James",
        date: "2026-12-25",
        isFavorite: true,
        isPromise: false,
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    await repo.bibleNotes.create(
      {
        date: "2026-12-25",
        passage: "James 1:5",
        title: "Asking for Wisdom",
        category: "Bible Study",
        content: "Study note linked from NIV Reader.",
        tags: ["wisdom"],
        book: "James",
        chapter: 1,
        startVerse: 5,
        endVerse: 5,
        linkedVerseId: verse.id,
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    // Reading plan integration helpers + completion update
    const { startChapter, endChapter } = parseReadingPlanChapters("1-3");
    assert.equal(startChapter, 1);
    assert.equal(endChapter, 3);
    const rangeSet = parseVerseRangeSet("2-5, 12");
    assert.equal(rangeSet.has(2), true);
    assert.equal(rangeSet.has(5), true);
    assert.equal(rangeSet.has(12), true);
    assert.equal(rangeSet.has(7), false);

    const schedule = generatePlanSchedule({
      templateKey: "custom",
      startDate: "2026-12-25",
      targetDate: "2026-12-25",
      booksIncluded: ["James"],
      assignedTo: "both",
    });
    const { readings } = await repo.createPlanWithReadings(
      {
        templateKey: "custom",
        title: "James Reader Plan",
        description: "Test reading plan linkage",
        status: "active",
        startDate: "2026-12-25",
        targetDate: "2026-12-25",
        assignedTo: "both",
        booksIncluded: ["James"],
        chaptersPerDay: 5,
      },
      schedule,
      { profileId: "female", visibility: "shared" },
    );

    const completedReading = await repo.toggleReadingCompleted(
      readings[0].id,
      true,
      "female",
    );
    assert.equal(completedReading.completed, true);

    // Backup export + reopen persistence + restore compatibility
    resetLocalSettings();
    const payload = await exportDatabaseBackup({ includePhotos: false }, db);
    db.close();

    const reopenedDb = createDatabaseInstance(dbName);
    await reopenedDb.open();
    assert.ok(await reopenedDb.bibleChapters.get("NIV:James:1"));
    assert.equal((await reopenedDb.bibleVerseAnnotations.toArray()).length, 1);
    reopenedDb.close();

    await restoreDb.open();
    const inspection = await inspectBackupImport(
      JSON.stringify(payload),
      restoreDb,
    );
    assert.equal(inspection.valid, true);
    if (inspection.valid) {
      await applyBackupImport(inspection.payload, "replace_all", restoreDb);
    }

    const restoredChapter = await loadBibleChapter("NIV", "James", 1, {
      db: restoreDb,
    });
    assert.equal(restoredChapter.status, "available");
    assert.equal(restoredChapter.verses.length, 2);
    assert.equal((await restoreDb.bibleVerseAnnotations.toArray()).length, 1);
    assert.equal((await restoreDb.bibleNotes.toArray()).length, 1);
  } finally {
    db.close();
    restoreDb.close();
    await db.delete();
    await restoreDb.delete();
  }
});
