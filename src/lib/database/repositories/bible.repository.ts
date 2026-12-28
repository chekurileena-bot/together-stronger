import { getBibleLocalDateIso } from "../../../features/bible/bible-books.ts";
import {
  findBibleBookMeta,
  getReaderProgressRecordId,
  isReaderProgressRecord,
} from "../../../features/bible/reader-logic.ts";
import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  BibleChapterRecord,
  BibleNoteRecord,
  BibleReadingPlanRecord,
  BibleReadingRecord,
  BibleTranslationRecord,
  BibleVerseAnnotationRecord,
  DailyQuoteRecord,
  ProfileId,
  RecordVisibility,
  SavedVerseRecord,
  VerseHighlightColor,
} from "../schema.ts";
import {
  createDomainRepository,
  generateRecordId,
  isRecordVisibleToProfile,
  readStoredActiveProfileId,
  type CreateRecordOptions,
  type NewDomainInput,
} from "./base.repository.ts";

export function createBibleRepository(
  dbProvider: () => TogetherStrongerDb = getDatabase,
) {
  const bibleReadingPlans = createDomainRepository<BibleReadingPlanRecord>(
    {
      selectTable: (db) => db.bibleReadingPlans,
      searchFields: ["title", "description", "templateKey"],
      dateField: "startDate",
    },
    dbProvider,
  );

  const bibleReadings = createDomainRepository<BibleReadingRecord>(
    {
      selectTable: (db) => db.bibleReadings,
      searchFields: ["book", "chapters", "verseRange", "reflection"],
      dateField: "date",
    },
    dbProvider,
  );

  const bibleNotes = createDomainRepository<BibleNoteRecord>(
    {
      selectTable: (db) => db.bibleNotes,
      searchFields: ["passage", "book", "title", "content", "category", "tags"],
      dateField: "date",
    },
    dbProvider,
  );

  const savedVerses = createDomainRepository<SavedVerseRecord>(
    {
      selectTable: (db) => db.savedVerses,
      searchFields: ["reference", "book", "text", "translation", "category", "notes"],
      dateField: "date",
    },
    dbProvider,
  );

  const dailyQuotes = createDomainRepository<DailyQuoteRecord>(
    {
      selectTable: (db) => db.dailyQuotes,
      searchFields: ["quote", "author", "category"],
      dateField: "date",
    },
    dbProvider,
  );

  const bibleTranslations = createDomainRepository<BibleTranslationRecord>(
    {
      selectTable: (db) => db.bibleTranslations,
      searchFields: ["code", "name", "copyrightHolder"],
    },
    dbProvider,
  );

  const bibleChapters = createDomainRepository<BibleChapterRecord>(
    {
      selectTable: (db) => db.bibleChapters,
      searchFields: ["book", "translationCode"],
    },
    dbProvider,
  );

  const bibleVerseAnnotations =
    createDomainRepository<BibleVerseAnnotationRecord>(
      {
        selectTable: (db) => db.bibleVerseAnnotations,
        searchFields: ["reference", "book", "translationCode"],
      },
      dbProvider,
    );

  async function createPlanWithReadings(
    planInput: Omit<NewDomainInput<BibleReadingPlanRecord>, "totalReadings">,
    readingsInput: Array<Omit<NewDomainInput<BibleReadingRecord>, "planId">>,
    options: CreateRecordOptions = {},
  ): Promise<{ plan: BibleReadingPlanRecord; readings: BibleReadingRecord[] }> {
    const db = dbProvider();
    const profileId = options.profileId ?? readStoredActiveProfileId();
    const visibility = options.visibility ?? "shared";
    const now = new Date().toISOString();
    const planId = generateRecordId();

    const plan: BibleReadingPlanRecord = {
      ...planInput,
      totalReadings: readingsInput.length,
      id: planId,
      createdAt: now,
      updatedAt: now,
      createdBy: profileId,
      updatedBy: profileId,
      visibility,
      syncStatus: "local",
    };

    const readings: BibleReadingRecord[] = readingsInput.map((entry) => ({
      ...entry,
      planId,
      completed: entry.completed ?? false,
      completedAt: entry.completedAt ?? null,
      assignedTo: entry.assignedTo ?? planInput.assignedTo,
      id: generateRecordId(),
      createdAt: now,
      updatedAt: now,
      createdBy: profileId,
      updatedBy: profileId,
      visibility,
      syncStatus: "local",
    }));

    await db.transaction("rw", db.bibleReadingPlans, db.bibleReadings, async () => {
      await db.bibleReadingPlans.add(plan);
      if (readings.length > 0) {
        await db.bibleReadings.bulkAdd(readings);
      }
    });

    return { plan, readings };
  }

  async function toggleReadingCompleted(
    readingId: string,
    completed: boolean,
    profileId: ProfileId = readStoredActiveProfileId(),
    updates?: { durationMinutes?: number; reflection?: string },
  ): Promise<BibleReadingRecord> {
    const db = dbProvider();
    const existing = await db.bibleReadings.get(readingId);
    if (!existing) {
      throw new Error("Bible reading record not found.");
    }

    const now = new Date().toISOString();
    const nextReading: BibleReadingRecord = {
      ...existing,
      completed,
      completedAt: completed ? now : null,
      durationMinutes: updates?.durationMinutes ?? existing.durationMinutes,
      reflection:
        updates?.reflection !== undefined
          ? updates.reflection
          : existing.reflection,
      updatedAt: now,
      updatedBy: profileId,
    };

    await db.transaction("rw", db.bibleReadings, db.bibleReadingPlans, async () => {
      await db.bibleReadings.put(nextReading);

      if (existing.planId) {
        const plan = await db.bibleReadingPlans.get(existing.planId);
        if (plan) {
          const siblings = await db.bibleReadings
            .where("planId")
            .equals(existing.planId)
            .toArray();
          const allDone =
            siblings.length > 0 && siblings.every((r) => r.completed !== false);
          if (allDone && plan.status !== "completed") {
            await db.bibleReadingPlans.put({
              ...plan,
              status: "completed",
              updatedAt: now,
              updatedBy: profileId,
            });
          } else if (!allDone && plan.status === "completed") {
            await db.bibleReadingPlans.put({
              ...plan,
              status: "active",
              updatedAt: now,
              updatedBy: profileId,
            });
          }
        }
      }
    });

    return nextReading;
  }

  /**
   * Records completion of an individual Bible chapter for a specific profile in
   * IndexedDB without altering Bible text, reading plans, or other profiles.
   */
  async function markChapterCompleted(
    input: {
      book: string;
      chapter: number;
      durationMinutes?: number;
      reflection?: string;
      date?: string;
      completedAt?: string;
    },
    profileId: ProfileId = readStoredActiveProfileId(),
  ): Promise<BibleReadingRecord> {
    const db = dbProvider();
    const meta = findBibleBookMeta(input.book);
    const boundedChapter = Math.max(
      1,
      Math.min(input.chapter, meta.chapters),
    );
    const deterministicId = getReaderProgressRecordId(
      profileId,
      meta.name,
      boundedChapter,
    );
    const dateIso = (input.date ?? getBibleLocalDateIso()).slice(0, 10);

    return db.transaction("rw", db.bibleReadings, async () => {
      const existing = await db.bibleReadings.get(deterministicId);
      // Ensure strictly advancing completion timestamp even across rapid back-to-back calls
      const profileRows = await db.bibleReadings
        .filter(
          (r) =>
            isReaderProgressRecord(r) &&
            (r.assignedTo === profileId || r.createdBy === profileId),
        )
        .toArray();
      let maxMs = 0;
      for (const row of profileRows) {
        if (row.completedAt) {
          const parsed = Date.parse(row.completedAt);
          if (Number.isFinite(parsed) && parsed > maxMs) {
            maxMs = parsed;
          }
        }
      }

      const nowMs = Date.now();
      const chosenMs = Math.max(nowMs, maxMs + 1);
      const completedAtIso =
        input.completedAt ?? new Date(chosenMs).toISOString();
      const nowIso = new Date().toISOString();

      const record: BibleReadingRecord = {
        id: deterministicId,
        date: existing?.date ?? dateIso,
        book: meta.name,
        chapters: String(boundedChapter),
        verseRange: "",
        durationMinutes: input.durationMinutes ?? existing?.durationMinutes ?? 0,
        reflection: input.reflection ?? existing?.reflection ?? "",
        planId: null,
        dayNumber: null,
        completed: true,
        completedAt: completedAtIso,
        assignedTo: profileId,
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
        createdBy: profileId,
        updatedBy: profileId,
        visibility: "shared",
        syncStatus: "local",
      };

      await db.bibleReadings.put(record);
      return record;
    });
  }

  async function unmarkChapterCompleted(
    book: string,
    chapter: number,
    profileId: ProfileId = readStoredActiveProfileId(),
  ): Promise<void> {
    const db = dbProvider();
    const deterministicId = getReaderProgressRecordId(profileId, book, chapter);
    await db.bibleReadings.delete(deterministicId);
  }

  async function deletePlanWithReadings(planId: string): Promise<void> {
    const db = dbProvider();
    await db.transaction("rw", db.bibleReadingPlans, db.bibleReadings, async () => {
      const readings = await db.bibleReadings
        .where("planId")
        .equals(planId)
        .toArray();
      if (readings.length > 0) {
        await db.bibleReadings.bulkDelete(readings.map((r) => r.id));
      }
      await db.bibleReadingPlans.delete(planId);
    });
  }

  async function deleteVerseAndUnlinkNotes(verseId: string): Promise<void> {
    const db = dbProvider();
    const now = new Date().toISOString();
    await db.transaction("rw", db.savedVerses, db.bibleNotes, async () => {
      const linkedNotes = await db.bibleNotes
        .where("linkedVerseId")
        .equals(verseId)
        .toArray();
      for (const note of linkedNotes) {
        await db.bibleNotes.put({
          ...note,
          linkedVerseId: null,
          updatedAt: now,
        });
      }
      await db.savedVerses.delete(verseId);
    });
  }

  async function getChapter(
    translationCode: string,
    book: string,
    chapter: number,
  ): Promise<BibleChapterRecord | undefined> {
    const db = dbProvider();
    const id = `${translationCode.toUpperCase()}:${book}:${chapter}`;
    return db.bibleChapters.get(id);
  }

  async function listAnnotationsForChapter(
    translationCode: string,
    book: string,
    chapter: number,
    viewerProfileId: ProfileId = readStoredActiveProfileId(),
  ): Promise<BibleVerseAnnotationRecord[]> {
    const db = dbProvider();
    const rows = await db.bibleVerseAnnotations
      .where("[translationCode+book+chapter]")
      .equals([translationCode.toUpperCase(), book, chapter])
      .toArray();
    return rows.filter((r) => isRecordVisibleToProfile(r, viewerProfileId));
  }

  async function upsertVerseAnnotation(
    input: {
      translationCode: string;
      book: string;
      chapter: number;
      verse: number;
      reference: string;
      highlightColor?: VerseHighlightColor;
      bookmarked?: boolean;
      assignedTo?: ProfileId | "both";
    },
    options: CreateRecordOptions = {},
  ): Promise<BibleVerseAnnotationRecord | null> {
    const db = dbProvider();
    const profileId = options.profileId ?? readStoredActiveProfileId();
    const visibility: RecordVisibility = options.visibility ?? "shared";
    const code = input.translationCode.toUpperCase();
    const deterministicId = `${code}:${input.book}:${input.chapter}:${input.verse}:${profileId}:${visibility}`;
    const existing = await db.bibleVerseAnnotations.get(deterministicId);

    const nextHighlight =
      input.highlightColor ?? existing?.highlightColor ?? "none";
    const nextBookmarked =
      input.bookmarked !== undefined
        ? input.bookmarked
        : (existing?.bookmarked ?? false);

    if (nextHighlight === "none" && !nextBookmarked) {
      if (existing) {
        await db.bibleVerseAnnotations.delete(deterministicId);
      }
      return null;
    }

    const now = new Date().toISOString();
    const record: BibleVerseAnnotationRecord = {
      id: deterministicId,
      translationCode: code,
      book: input.book,
      chapter: input.chapter,
      verse: input.verse,
      reference: input.reference,
      highlightColor: nextHighlight,
      bookmarked: nextBookmarked,
      assignedTo: input.assignedTo ?? existing?.assignedTo ?? "both",
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      createdBy: existing?.createdBy ?? profileId,
      updatedBy: profileId,
      visibility,
      syncStatus: "local",
    };

    await db.bibleVerseAnnotations.put(record);
    return record;
  }

  async function clearTranslationCache(translationCode: string): Promise<void> {
    const db = dbProvider();
    const code = translationCode.toUpperCase();
    await db.transaction(
      "rw",
      db.bibleChapters,
      db.bibleTranslations,
      async () => {
        const chapters = await db.bibleChapters
          .where("translationCode")
          .equals(code)
          .toArray();
        if (chapters.length > 0) {
          await db.bibleChapters.bulkDelete(chapters.map((c) => c.id));
        }
        await db.bibleTranslations.delete(code);
      },
    );
  }

  return {
    bibleReadingPlans,
    bibleReadings,
    bibleNotes,
    savedVerses,
    dailyQuotes,
    bibleTranslations,
    bibleChapters,
    bibleVerseAnnotations,
    createPlanWithReadings,
    toggleReadingCompleted,
    markChapterCompleted,
    unmarkChapterCompleted,
    deletePlanWithReadings,
    deleteVerseAndUnlinkNotes,
    getChapter,
    listAnnotationsForChapter,
    upsertVerseAnnotation,
    clearTranslationCache,
  };
}

export const bibleRepository = createBibleRepository();
