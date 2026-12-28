import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { BIBLE_BOOKS } from "../src/features/bible/bible-books.ts";
import {
  getTranslationAvailabilityStatus,
  importBibleContent,
  loadBibleChapter,
  searchAvailableBibleText,
  validateBibleImportPayload,
} from "../src/features/bible/content/niv-provider.ts";
import {
  getTranslationMetadata,
  TRANSLATION_CATALOG,
} from "../src/features/bible/content/translations.ts";
import {
  cleanUsfmVerseFragment,
  parseUsfmBook,
} from "../src/features/bible/content/usfm-parser.ts";
import { TOTAL_BIBLE_CHAPTERS } from "../src/features/bible/reader-logic.ts";
import {
  readBibleReaderPreferences,
  saveBibleReaderPreferences,
} from "../src/features/bible/reader-prefs.ts";
import {
  estimateBackupExportSize,
  exportDatabaseBackup,
} from "../src/lib/database/backup/export.ts";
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

function loadBundledOfficialWebPayload(): {
  schemaVersion: number;
  translationCode: string;
  translationName: string;
  license: {
    authorized: boolean;
    offlinePermitted: boolean;
    licenseHolder: string;
    licenseReference: string;
    notes?: string;
  };
  chapters: Array<{
    book: string;
    chapter: number;
    verses: Array<{ verse: number; text: string }>;
  }>;
} {
  const filePath = path.resolve(process.cwd(), "public/bible/engwebp.json");
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw);
}

test("WEB translation metadata registration and USFM parser handle official format faithfully", () => {
  const webMeta = getTranslationMetadata("WEB");
  assert.equal(webMeta.code, "WEB");
  assert.equal(webMeta.name, "World English Bible");
  assert.equal(webMeta.requiresAuthorization, false);
  assert.equal(webMeta.offlinePermittedByDefault, true);
  assert.equal(webMeta.totalBooks, 66);
  assert.equal(webMeta.totalChapters, 1189);
  assert.ok(TRANSLATION_CATALOG.some((t) => t.code === "WEB"));
  assert.ok(TRANSLATION_CATALOG.some((t) => t.code === "NIV"));

  // USFM clean & parse verification
  const cleaned = cleanUsfmVerseFragment(
    '\\w In|strong="H8064"\\w* \\w the|strong="H1254"\\w* \\w beginning|strong="H7225"\\w*, God\\f + \\fr 1:1 \\ft note\\f* \\wj spoke.\\wj*',
  );
  assert.equal(cleaned, "In the beginning, God spoke.");

  const sampleUsfm = [
    "\\id JHN World English Bible (WEB)",
    "\\h John",
    "\\c 1",
    "\\p",
    '\\v 1 \\w In|strong="G1722"\\w* the beginning was the Word.',
    "\\v 2 The same was in the beginning with God.",
  ].join("\n");

  const parsed = parseUsfmBook(sampleUsfm);
  assert.equal(parsed.book, "John");
  assert.equal(parsed.bookOrder, 43);
  assert.equal(parsed.chapters.length, 1);
  assert.equal(
    parsed.chapters[0].verses[0].text,
    "In the beginning was the Word.",
  );
});

test("Official WEB bundle contains all 66 books and 1,189 chapters and enforces validation rules", () => {
  const webPayload = loadBundledOfficialWebPayload();
  assert.equal(webPayload.translationCode, "WEB");
  assert.equal(webPayload.chapters.length, 1189);

  const distinctBooks = new Set(webPayload.chapters.map((c) => c.book));
  assert.equal(distinctBooks.size, 66);

  // Full canon validation passes
  const validResult = validateBibleImportPayload(webPayload, {
    requireCompleteCanon: true,
    rejectDuplicateChapters: true,
  });
  assert.equal(validResult.valid, true);

  // Missing chapter detection
  const missingChapterPayload = {
    ...webPayload,
    chapters: webPayload.chapters.slice(0, webPayload.chapters.length - 1),
  };
  const missingRes = validateBibleImportPayload(missingChapterPayload, {
    requireCompleteCanon: true,
  });
  assert.equal(missingRes.valid, false);
  assert.match(missingRes.error ?? "", /Revelation/i);

  // Out-of-order books detection
  const swappedPayload = {
    ...webPayload,
    chapters: [
      webPayload.chapters[webPayload.chapters.length - 1],
      ...webPayload.chapters.slice(0, webPayload.chapters.length - 1),
    ],
  };
  const orderRes = validateBibleImportPayload(swappedPayload, {
    requireCompleteCanon: true,
  });
  assert.equal(orderRes.valid, false);
  assert.match(orderRes.error ?? "", /order/i);

  // Duplicate chapter detection
  const duplicatePayload = {
    ...webPayload,
    chapters: [webPayload.chapters[0], ...webPayload.chapters],
  };
  const dupRes = validateBibleImportPayload(duplicatePayload, {
    requireCompleteCanon: true,
    rejectDuplicateChapters: true,
  });
  assert.equal(dupRes.valid, false);
  assert.match(dupRes.error ?? "", /Duplicate/i);
});

test("Complete WEB offline batch import handles interruption recovery, duplicate skipping, full-text search, annotations isolation, and backup/restore", async () => {
  const dbName = `ts-stage5-web-full-${Date.now()}`;
  const restoreDbName = `ts-stage5-web-restore-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const restoreDb = createDatabaseInstance(restoreDbName);
  const webPayload = loadBundledOfficialWebPayload();

  try {
    await db.open();
    const repo = createBibleRepository(() => db);

    // 1. Seed a licensed NIV chapter first to verify strict translation separation
    await importBibleContent(
      {
        schemaVersion: 1,
        translationCode: "NIV",
        license: {
          authorized: true,
          offlinePermitted: true,
          licenseHolder: "Authorized Licensee",
          licenseReference: "LIC-NIV-SEP",
        },
        chapters: [
          {
            book: "Genesis",
            chapter: 1,
            verses: [{ verse: 1, text: "NIV separate translation marker." }],
          },
        ],
      },
      { profileId: "female", db },
    );

    // 2. Simulate an interrupted WEB import after the first batch
    const controller = new AbortController();
    let aborted = false;
    await assert.rejects(
      () =>
        importBibleContent(
          webPayload,
          {
            profileId: "female",
            db,
            requireCompleteCanon: true,
            batchSize: 300,
            abortSignal: controller.signal,
          },
          (progress) => {
            if (progress.importedCount >= 300 && !aborted) {
              aborted = true;
              controller.abort();
            }
          },
        ),
      /interrupted/i,
    );

    // Partial import must NOT mark WEB as available yet
    const midStatus = await getTranslationAvailabilityStatus("WEB", db);
    assert.equal(midStatus.isAvailable, false);
    assert.equal(midStatus.importedChaptersCount, 300);

    const blockedLoad = await loadBibleChapter("WEB", "Genesis", 1, { db });
    assert.equal(blockedLoad.status, "authorization_required");

    // 3. Retry interrupted import -> skips the 300 already saved chapters & finishes 1,189 cleanly
    const resumeRes = await importBibleContent(webPayload, {
      profileId: "female",
      db,
      requireCompleteCanon: true,
      batchSize: 300,
    });
    assert.equal(resumeRes.skippedDuplicates, 300);
    assert.equal(resumeRes.importedCount, TOTAL_BIBLE_CHAPTERS - 300);
    assert.equal(resumeRes.completedCount, TOTAL_BIBLE_CHAPTERS);

    // 4. Verify WEB is now available offline & NIV remains completely untouched
    const finalWebStatus = await getTranslationAvailabilityStatus("WEB", db);
    assert.equal(finalWebStatus.isAvailable, true);
    assert.equal(finalWebStatus.importedChaptersCount, 1189);

    const gen1Web = await loadBibleChapter("WEB", "Genesis", 1, { db });
    assert.equal(gen1Web.status, "available");
    assert.equal(gen1Web.offlineCached, true);
    assert.equal(
      gen1Web.verses[0].text,
      "In the beginning, God created the heavens and the earth.",
    );

    const john3Web = await loadBibleChapter("WEB", "John", 3, { db });
    assert.equal(john3Web.status, "available");
    assert.equal(
      john3Web.verses.find((v) => v.verse === 16)?.text,
      "For God so loved the world, that he gave his only born Son, that whoever believes in him should not perish, but have eternal life.",
    );

    const gen1Niv = await loadBibleChapter("NIV", "Genesis", 1, { db });
    assert.equal(gen1Niv.verses[0].text, "NIV separate translation marker.");

    // 5. Offline full-text search
    const hits = await searchAvailableBibleText("WEB", "shepherd; I shall lack nothing", db);
    assert.ok(hits.some((h) => h.reference === "Psalms 23:1"));

    // 6. Translation-specific highlights, bookmarks, and Bible notes
    await repo.upsertVerseAnnotation(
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

    assert.equal(
      (await repo.listAnnotationsForChapter("WEB", "Psalms", 23, "male"))
        .length,
      1,
    );
    assert.equal(
      (await repo.listAnnotationsForChapter("NIV", "Psalms", 23, "male"))
        .length,
      0,
    );

    await repo.bibleNotes.create(
      {
        date: "2026-12-25",
        passage: "Psalms 23:1",
        title: "Shepherd Psalm in WEB",
        category: "Bible Study",
        content: "Offline reflection linked with WEB reading.",
        tags: ["peace"],
        book: "Psalms",
        chapter: 23,
        startVerse: 1,
        endVerse: 1,
        linkedVerseId: null,
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    // 7. Backup size estimation, reader preferences persistence, and restore compatibility
    resetLocalSettings();
    saveBibleReaderPreferences({
      translationCode: "WEB",
      lastBook: "Psalms",
      lastChapter: 23,
      fontSize: "lg",
      themeMode: "dark",
    });

    const fullEst = await estimateBackupExportSize(
      { includeBibleChapters: true },
      db,
    );
    assert.equal(fullEst.bibleChaptersCount, 1190); // 1189 WEB + 1 NIV
    assert.equal(fullEst.isLargeBackup, true);

    const compactBackup = await exportDatabaseBackup(
      { includePhotos: false, includeBibleChapters: false },
      db,
    );
    assert.equal(compactBackup.stores.bibleChapters.length, 0);
    assert.equal(compactBackup.stores.bibleVerseAnnotations.length, 1);
    assert.equal(compactBackup.readerPreferences?.translationCode, "WEB");

    const fullBackup = await exportDatabaseBackup(
      { includePhotos: false, includeBibleChapters: true },
      db,
    );
    assert.equal(fullBackup.stores.bibleChapters.length, 1190);

    // Change preferences locally then replace_all restore to confirm readerPreferences restore
    saveBibleReaderPreferences({ translationCode: "NIV", lastChapter: 1 });
    await restoreDb.open();
    const inspected = await inspectBackupImport(
      JSON.stringify(fullBackup),
      restoreDb,
    );
    assert.equal(inspected.valid, true);
    if (inspected.valid) {
      await applyBackupImport(inspected.payload, "replace_all", restoreDb);
    }

    const restoredPrefs = readBibleReaderPreferences();
    assert.equal(restoredPrefs.translationCode, "WEB");
    assert.equal(restoredPrefs.lastBook, "Psalms");
    assert.equal(restoredPrefs.lastChapter, 23);

    const restoredWeb = await loadBibleChapter("WEB", "Psalms", 23, {
      db: restoreDb,
    });
    assert.equal(restoredWeb.status, "available");
    assert.equal(
      restoredWeb.verses[0].text,
      "The LORD is my shepherd; I shall lack nothing.",
    );
    const restoredNiv = await loadBibleChapter("NIV", "Genesis", 1, {
      db: restoreDb,
    });
    assert.equal(restoredNiv.verses[0].text, "NIV separate translation marker.");
    assert.equal(BIBLE_BOOKS.length, 66);
  } finally {
    db.close();
    restoreDb.close();
    await db.delete();
    await restoreDb.delete();
  }
});

test("WEB clean install validates all 31,098 verses, reports 100% only after commit, and loads key passages cleanly", async () => {
  const dbName = `ts-stage5-web-passages-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const webPayload = loadBundledOfficialWebPayload();

  try {
    await db.open();
    const progressLog: Array<{ percent: number; completedCount: number }> = [];
    const t0 = performance.now();

    const result = await importBibleContent(
      webPayload,
      {
        profileId: "female",
        db,
        requireCompleteCanon: true,
        batchSize: 100,
      },
      (step) => {
        progressLog.push({
          percent: step.percent,
          completedCount: step.completedCount,
        });
      },
    );
    const importMs = Math.round(performance.now() - t0);

    // 100% is emitted strictly once at the end after commit
    const hundredCount = progressLog.filter((p) => p.percent === 100).length;
    assert.equal(hundredCount, 1);
    assert.equal(progressLog[progressLog.length - 1].percent, 100);
    assert.equal(result.completedCount, 1189);
    assert.equal(result.failedCount, 0);

    const allStoredChapters = await db.bibleChapters
      .where("translationCode")
      .equals("WEB")
      .toArray();
    assert.equal(allStoredChapters.length, 1189);
    const distinctBooks = new Set(allStoredChapters.map((c) => c.book));
    assert.equal(distinctBooks.size, 66);

    const totalVerses = allStoredChapters.reduce(
      (sum, ch) => sum + ch.verses.length,
      0,
    );
    assert.equal(totalVerses, 31098);

    // Verify all 8 key passages and measure chapter lookup speed
    const passages: Array<[string, number, number, RegExp]> = [
      ["Genesis", 1, 1, /In the beginning, God created the heavens and the earth/],
      ["Genesis", 50, 20, /God meant it for good/],
      ["Psalms", 23, 1, /The LORD is my shepherd/],
      ["Proverbs", 3, 5, /Trust in the LORD with all your heart/],
      ["Matthew", 5, 3, /Blessed are the poor in spirit/],
      ["John", 3, 16, /For God so loved the world/],
      ["Romans", 8, 28, /all things work together for good/],
      ["Revelation", 22, 21, /grace of the Lord Jesus Christ/],
    ];

    const tLoad0 = performance.now();
    for (const [book, chapter, verseNum, pattern] of passages) {
      const res = await loadBibleChapter("WEB", book, chapter, { db });
      assert.equal(res.status, "available");
      assert.equal(res.offlineCached, true);
      const found = res.verses.find((v) => v.verse === verseNum);
      assert.ok(found, `Missing ${book} ${chapter}:${verseNum}`);
      assert.match(found.text, pattern);
    }
    const load8Ms = Math.round(performance.now() - tLoad0);

    const tSearch0 = performance.now();
    const hits = await searchAvailableBibleText("WEB", "Trust in the LORD", db);
    const searchMs = Math.round(performance.now() - tSearch0);
    assert.ok(hits.some((h) => h.reference === "Proverbs 3:5"));

    console.info(
      `[WEB Benchmark] import=${importMs}ms | 8-passages-load=${load8Ms}ms | full-text-search=${searchMs}ms | verses=${totalVerses}`,
    );
  } finally {
    db.close();
    await db.delete();
  }
});
