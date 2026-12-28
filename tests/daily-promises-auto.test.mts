import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { shiftBibleDateIso } from "../src/features/bible/bible-books.ts";
import {
  AUTO_PROMISE_ID_PREFIX,
  getAutomaticDailyPromiseForDate,
  isAutomaticPromiseRecord,
  resolveEffectiveDailyPromise,
} from "../src/features/bible/promise-logic.ts";
import { CURATED_WEB_PROMISES } from "../src/features/bible/web-promises.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { createBibleRepository } from "../src/lib/database/repositories/bible.repository.ts";

test("Curated WEB daily promises match official engwebp.json verbatim and rotate automatically every day", () => {
  assert.ok(CURATED_WEB_PROMISES.length >= 60);

  const webBundle = JSON.parse(
    fs.readFileSync(
      path.join(process.cwd(), "public", "bible", "engwebp.json"),
      "utf8",
    ),
  ) as {
    chapters: Array<{
      book: string;
      chapter: number;
      verses: Array<{ verse: number; text: string }>;
    }>;
  };
  const chapterMap = new Map(
    webBundle.chapters.map((c) => [`${c.book}:${c.chapter}`, c.verses]),
  );

  // Every entry must appear verbatim in engwebp.json
  for (const item of CURATED_WEB_PROMISES) {
    const verses = chapterMap.get(`${item.book}:${item.chapter}`);
    assert.ok(verses && verses.length > 0, `Missing chapter for ${item.reference}`);
    const joined = verses.map((v) => v.text).join(" ");
    assert.ok(
      joined.includes(item.text),
      `Promise text mismatch for ${item.reference}`,
    );
  }

  // Consecutive days across full catalog produce distinct deterministic WEB promises
  const seenRefs = new Set<string>();
  for (let i = 0; i < CURATED_WEB_PROMISES.length; i += 1) {
    const day = shiftBibleDateIso("2026-12-28", i);
    const p1 = getAutomaticDailyPromiseForDate(day);
    const p2 = getAutomaticDailyPromiseForDate(day);
    assert.equal(p1.reference, p2.reference);
    assert.equal(p1.translation, "WEB");
    assert.ok(p1.id.startsWith(AUTO_PROMISE_ID_PREFIX));
    assert.equal(isAutomaticPromiseRecord(p1), true);
    seenRefs.add(p1.reference);
  }
  assert.equal(seenRefs.size, CURATED_WEB_PROMISES.length);
});

test("resolveEffectiveDailyPromise favors saved user promise for that date and auto-populates other days", async () => {
  const dbName = `ts-auto-promise-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const repo = createBibleRepository(() => db);

  try {
    await db.open();

    // Empty savedVerses -> automatic promise on both 2026-12-28 and 2026-12-29
    const autoDec28 = resolveEffectiveDailyPromise([], "2026-12-28");
    const autoDec29 = resolveEffectiveDailyPromise([], "2026-12-29");
    assert.equal(autoDec28.isAutomatic, true);
    assert.equal(autoDec29.isAutomatic, true);
    assert.notEqual(autoDec28.verse.reference, autoDec29.verse.reference);

    // Saving today's automatic promise into IndexedDB makes it persisted & non-automatic
    const saved = await repo.savedVerses.create(
      {
        reference: autoDec28.verse.reference,
        text: autoDec28.verse.text,
        translation: autoDec28.verse.translation,
        category: autoDec28.verse.category,
        book: autoDec28.verse.book,
        date: "2026-12-28",
        isPromise: true,
        isFavorite: true,
        notes: "Personal note for today",
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    const allSaved = await repo.savedVerses.list("female");
    const resolvedDec28 = resolveEffectiveDailyPromise(allSaved, "2026-12-28");
    const resolvedDec29 = resolveEffectiveDailyPromise(allSaved, "2026-12-29");

    assert.equal(resolvedDec28.isAutomatic, false);
    assert.equal(resolvedDec28.verse.id, saved.id);
    assert.equal(resolvedDec28.verse.notes, "Personal note for today");
    assert.equal(resolvedDec28.verse.isFavorite, true);
    assert.equal(resolvedDec29.isAutomatic, true);
    assert.equal(resolvedDec29.verse.reference, autoDec29.verse.reference);

    // Close and reopen DB to verify persisted favourite status across sessions and profiles
    db.close();
    const reopenedDb = createDatabaseInstance(dbName);
    const reopenedRepo = createBibleRepository(() => reopenedDb);
    try {
      await reopenedDb.open();
      const femaleSaved = await reopenedRepo.savedVerses.list("female");
      const maleSaved = await reopenedRepo.savedVerses.list("male");
      assert.equal(femaleSaved.length, 1);
      assert.equal(femaleSaved[0].isFavorite, true);
      assert.equal(femaleSaved[0].isPromise, true);
      assert.equal(maleSaved.length, 1);
      assert.equal(maleSaved[0].isFavorite, true);
    } finally {
      await reopenedDb.delete();
    }
  } finally {
    if (db.isOpen()) {
      await db.delete();
    } else {
      const cleanupDb = createDatabaseInstance(dbName);
      await cleanupDb.delete();
    }
  }
});
