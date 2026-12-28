import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  importBibleContent,
  loadBibleChapter,
} from "../src/features/bible/content/niv-provider.ts";
import {
  getBibleContinuationState,
  getChapterKey,
  TOTAL_BIBLE_CHAPTERS,
} from "../src/features/bible/reader-logic.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { createBibleRepository } from "../src/lib/database/repositories/bible.repository.ts";
import { exportDatabaseBackup } from "../src/lib/database/backup/export.ts";
import { applyBackupImport } from "../src/lib/database/backup/import.ts";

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

test("Bible continuation tracks sequential chapters, book transitions, OT->NT transition, and Revelation 22 completion", async () => {
  const dbName = `ts-bible-cont-seq-${Date.now()}`;
  let db = createDatabaseInstance(dbName);
  let repo = createBibleRepository(() => db);

  try {
    await db.open();

    // Initial state: 0 completed, starts at Genesis 1, does NOT mark completed merely on inspect
    const initial = getBibleContinuationState(
      await repo.bibleReadings.list("female"),
      "female",
    );
    assert.equal(initial.completedCount, 0);
    assert.equal(initial.totalChapters, TOTAL_BIBLE_CHAPTERS);
    assert.equal(initial.totalChapters, 1189);
    assert.deepEqual(initial.resumeLocation, { book: "Genesis", chapter: 1 });
    assert.equal(initial.lastCompleted, null);

    // 1. Complete Genesis 1 -> reopen resumes Genesis 2
    await repo.markChapterCompleted({ book: "Genesis", chapter: 1 }, "female");
    db.close();
    db = createDatabaseInstance(dbName);
    repo = createBibleRepository(() => db);
    await db.open();

    const afterGen1 = getBibleContinuationState(
      await repo.bibleReadings.list("female"),
      "female",
    );
    assert.equal(afterGen1.completedCount, 1);
    assert.deepEqual(afterGen1.lastCompleted, { book: "Genesis", chapter: 1 });
    assert.deepEqual(afterGen1.resumeLocation, { book: "Genesis", chapter: 2 });

    // 2. Complete Genesis 2 -> reopen resumes Genesis 3
    await repo.markChapterCompleted({ book: "Genesis", chapter: 2 }, "female");
    const afterGen2 = getBibleContinuationState(
      await repo.bibleReadings.list("female"),
      "female",
    );
    assert.equal(afterGen2.completedCount, 2);
    assert.deepEqual(afterGen2.lastCompleted, { book: "Genesis", chapter: 2 });
    assert.deepEqual(afterGen2.resumeLocation, { book: "Genesis", chapter: 3 });

    // 6. Revisit older chapter (Genesis 1) without marking/unmarking -> progress preserved at Genesis 3
    assert.equal(
      afterGen2.completedKeys.has(getChapterKey("Genesis", 1)),
      true,
    );
    assert.equal(
      afterGen2.completedKeys.has(getChapterKey("Genesis", 2)),
      true,
    );
    assert.deepEqual(afterGen2.resumeLocation, { book: "Genesis", chapter: 3 });

    // 3. Complete Genesis 50 -> next is Exodus 1
    await repo.markChapterCompleted({ book: "Genesis", chapter: 50 }, "female");
    const afterGen50 = getBibleContinuationState(
      await repo.bibleReadings.list("female"),
      "female",
    );
    assert.equal(afterGen50.completedCount, 3);
    assert.deepEqual(afterGen50.lastCompleted, { book: "Genesis", chapter: 50 });
    assert.deepEqual(afterGen50.resumeLocation, { book: "Exodus", chapter: 1 });

    // 4. Complete Malachi 4 -> next is Matthew 1
    await repo.markChapterCompleted({ book: "Malachi", chapter: 4 }, "female");
    const afterMal4 = getBibleContinuationState(
      await repo.bibleReadings.list("female"),
      "female",
    );
    assert.equal(afterMal4.completedCount, 4);
    assert.deepEqual(afterMal4.lastCompleted, { book: "Malachi", chapter: 4 });
    assert.deepEqual(afterMal4.resumeLocation, { book: "Matthew", chapter: 1 });

    // 5. Complete Revelation 22 -> shows Bible completion, resumeLocation is null (no Revelation 23)
    await repo.markChapterCompleted(
      { book: "Revelation", chapter: 22 },
      "female",
    );
    const afterRev22 = getBibleContinuationState(
      await repo.bibleReadings.list("female"),
      "female",
    );
    assert.equal(afterRev22.completedCount, 5);
    assert.equal(afterRev22.isBibleCompleted, true);
    assert.equal(afterRev22.resumeLocation, null);
    assert.deepEqual(afterRev22.lastCompleted, {
      book: "Revelation",
      chapter: 22,
    });
  } finally {
    await db.delete();
  }
});

test("Bible continuation keeps Male and Female profiles completely independent, preserves all 1,189 offline WEB chapters, and survives Backup/Restore", async () => {
  const dbName = `ts-bible-cont-profiles-${Date.now()}`;
  const restoreName = `ts-bible-cont-restore-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const restoreDb = createDatabaseInstance(restoreName);
  const repo = createBibleRepository(() => db);

  try {
    await db.open();

    // Install full 1,189-chapter offline WEB Bible from public bundle
    const webPayload = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), "public", "bible", "engwebp.json"),
        "utf8",
      ),
    );
    const installRes = await importBibleContent(webPayload, {
      profileId: "female",
      db,
      requireCompleteCanon: true,
    });
    assert.equal(installRes.completedCount, 1189);
    assert.equal(await db.bibleChapters.count(), 1189);

    // Female completes Genesis 1, 2, 3 -> resumes Genesis 4
    await repo.markChapterCompleted({ book: "Genesis", chapter: 1 }, "female");
    await repo.markChapterCompleted({ book: "Genesis", chapter: 2 }, "female");
    await repo.markChapterCompleted({ book: "Genesis", chapter: 3 }, "female");

    // Male still starts at Genesis 1 with 0 completed
    let femaleState = getBibleContinuationState(
      await repo.bibleReadings.list("female"),
      "female",
    );
    let maleState = getBibleContinuationState(
      await repo.bibleReadings.list("male"),
      "male",
    );
    assert.equal(femaleState.completedCount, 3);
    assert.deepEqual(femaleState.resumeLocation, { book: "Genesis", chapter: 4 });
    assert.equal(maleState.completedCount, 0);
    assert.deepEqual(maleState.resumeLocation, { book: "Genesis", chapter: 1 });

    // Male completes Genesis 1 -> Male resumes Genesis 2, Female stays at Genesis 4
    await repo.markChapterCompleted({ book: "Genesis", chapter: 1 }, "male");
    femaleState = getBibleContinuationState(
      await repo.bibleReadings.list("female"),
      "female",
    );
    maleState = getBibleContinuationState(
      await repo.bibleReadings.list("male"),
      "male",
    );
    assert.equal(maleState.completedCount, 1);
    assert.deepEqual(maleState.resumeLocation, { book: "Genesis", chapter: 2 });
    assert.equal(femaleState.completedCount, 3);
    assert.deepEqual(femaleState.resumeLocation, { book: "Genesis", chapter: 4 });

    // Verify all 1,189 WEB Bible chapters remain intact & offline chapter reading works
    assert.equal(await db.bibleChapters.count(), 1189);
    const loadedGen4 = await loadBibleChapter("WEB", "Genesis", 4, { db });
    assert.equal(loadedGen4.status, "available");
    assert.equal(loadedGen4.offlineCached, true);
    assert.ok(loadedGen4.verses.length > 0);

    // Verify Backup Export & Restore preserves both profiles' continuation progress & 1,189 chapters
    const backup = await exportDatabaseBackup(
      { includePhotos: false, includeBibleChapters: true },
      db,
    );
    await restoreDb.open();
    await applyBackupImport(backup, "replace_all", restoreDb);

    assert.equal(await restoreDb.bibleChapters.count(), 1189);
    const restoreRepo = createBibleRepository(() => restoreDb);
    const restoredFemale = getBibleContinuationState(
      await restoreRepo.bibleReadings.list("female"),
      "female",
    );
    const restoredMale = getBibleContinuationState(
      await restoreRepo.bibleReadings.list("male"),
      "male",
    );
    assert.equal(restoredFemale.completedCount, 3);
    assert.deepEqual(restoredFemale.resumeLocation, {
      book: "Genesis",
      chapter: 4,
    });
    assert.equal(restoredMale.completedCount, 1);
    assert.deepEqual(restoredMale.resumeLocation, {
      book: "Genesis",
      chapter: 2,
    });
  } finally {
    await db.delete();
    await restoreDb.delete();
  }
});
