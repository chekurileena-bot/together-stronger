import type {
  BibleReadingRecord,
  ProfileId,
} from "../../lib/database/schema.ts";
import { BIBLE_BOOKS, type BibleBookMeta } from "./bible-books.ts";

export const TOTAL_BIBLE_CHAPTERS = BIBLE_BOOKS.reduce(
  (sum, b) => sum + b.chapters,
  0,
);

export function getBooksByTestament(testament: "old" | "new"): BibleBookMeta[] {
  return BIBLE_BOOKS.filter((b) => b.testament === testament);
}

export function findBibleBookMeta(bookName: string): BibleBookMeta {
  const clean = bookName.trim().toLowerCase();
  return (
    BIBLE_BOOKS.find((b) => b.name.toLowerCase() === clean) ?? BIBLE_BOOKS[0]
  );
}

export interface ChapterLocation {
  book: string;
  chapter: number;
}

export function getPreviousChapterLocation(
  book: string,
  chapter: number,
): ChapterLocation | null {
  const idx = BIBLE_BOOKS.findIndex(
    (b) => b.name.toLowerCase() === book.trim().toLowerCase(),
  );
  if (idx === -1) return null;

  if (chapter > 1) {
    return { book: BIBLE_BOOKS[idx].name, chapter: chapter - 1 };
  }
  if (idx > 0) {
    const prevBook = BIBLE_BOOKS[idx - 1];
    return { book: prevBook.name, chapter: prevBook.chapters };
  }
  return null;
}

export function getNextChapterLocation(
  book: string,
  chapter: number,
): ChapterLocation | null {
  const idx = BIBLE_BOOKS.findIndex(
    (b) => b.name.toLowerCase() === book.trim().toLowerCase(),
  );
  if (idx === -1) return null;

  const currentBook = BIBLE_BOOKS[idx];
  if (chapter < currentBook.chapters) {
    return { book: currentBook.name, chapter: chapter + 1 };
  }
  if (idx < BIBLE_BOOKS.length - 1) {
    return { book: BIBLE_BOOKS[idx + 1].name, chapter: 1 };
  }
  return null;
}

export function getCanonChapterProgress(
  book: string,
  chapter: number,
): { currentChapterIndex: number; totalChapters: number; percent: number } {
  const idx = BIBLE_BOOKS.findIndex(
    (b) => b.name.toLowerCase() === book.trim().toLowerCase(),
  );
  if (idx === -1) {
    return {
      currentChapterIndex: 1,
      totalChapters: TOTAL_BIBLE_CHAPTERS,
      percent: 0,
    };
  }

  let priorChapters = 0;
  for (let i = 0; i < idx; i += 1) {
    priorChapters += BIBLE_BOOKS[i].chapters;
  }

  const boundedChapter = Math.max(
    1,
    Math.min(chapter, BIBLE_BOOKS[idx].chapters),
  );
  const currentChapterIndex = priorChapters + boundedChapter;
  const percent = Math.round(
    (currentChapterIndex / TOTAL_BIBLE_CHAPTERS) * 100,
  );

  return {
    currentChapterIndex,
    totalChapters: TOTAL_BIBLE_CHAPTERS,
    percent,
  };
}

export function parseReadingPlanChapters(chaptersRaw: string): {
  startChapter: number;
  endChapter: number;
} {
  const match = /(\d+)(?:\s*-\s*(\d+))?/.exec(chaptersRaw.trim());
  if (!match) return { startChapter: 1, endChapter: 1 };
  const start = Math.max(1, Number(match[1]) || 1);
  const end = match[2] ? Math.max(start, Number(match[2]) || start) : start;
  return { startChapter: start, endChapter: end };
}

export function parseVerseRangeSet(verseRangeRaw?: string): Set<number> {
  const result = new Set<number>();
  if (!verseRangeRaw || !verseRangeRaw.trim()) return result;

  for (const part of verseRangeRaw.split(",")) {
    const trimmed = part.trim();
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(trimmed);
    if (rangeMatch) {
      const a = Number(rangeMatch[1]);
      const b = Number(rangeMatch[2]);
      if (a > 0 && b >= a) {
        for (let v = a; v <= Math.min(b, a + 200); v += 1) {
          result.add(v);
        }
      }
      continue;
    }
    const single = Number(trimmed);
    if (Number.isInteger(single) && single > 0) {
      result.add(single);
    }
  }

  return result;
}

export function getReaderProgressRecordId(
  profileId: ProfileId,
  book: string,
  chapter: number,
): string {
  const meta = findBibleBookMeta(book);
  const bounded = Math.max(1, Math.min(chapter, meta.chapters));
  return `reader-progress:${profileId}:${meta.name}:${bounded}`;
}

export function isReaderProgressRecord(
  reading: Pick<BibleReadingRecord, "id">,
): boolean {
  return reading.id.startsWith("reader-progress:");
}

export function getChapterKey(book: string, chapter: number): string {
  const meta = findBibleBookMeta(book);
  return `${meta.name}:${chapter}`;
}

export interface BibleContinuationState {
  profileId: ProfileId;
  completedKeys: Set<string>;
  completedCount: number;
  totalChapters: number;
  progressPercent: number;
  lastCompleted: ChapterLocation | null;
  lastCompletedAt: string | null;
  resumeLocation: ChapterLocation | null;
  firstUnreadOverall: ChapterLocation | null;
  isBibleCompleted: boolean;
  hasCompletedAllChapters: boolean;
}

function expandChapterNumbers(chaptersRaw: string, maxChapters: number): number[] {
  const clean = (chaptersRaw || "").trim();
  const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(clean);
  if (rangeMatch) {
    const start = Math.max(1, Number(rangeMatch[1]));
    const end = Math.min(maxChapters, Math.max(start, Number(rangeMatch[2])));
    const list: number[] = [];
    for (let c = start; c <= end; c += 1) {
      list.push(c);
    }
    return list;
  }
  const single = Number(clean);
  if (Number.isInteger(single) && single >= 1 && single <= maxChapters) {
    return [single];
  }
  return [];
}

/**
 * Computes per-profile Bible chapter completion progress, last completed book/chapter,
 * and automatic next unread resume location across all 66 books (1,189 chapters).
 */
export function getBibleContinuationState(
  readings: BibleReadingRecord[],
  profileId: ProfileId,
): BibleContinuationState {
  const completedKeys = new Set<string>();
  const completionEntries: Array<{
    book: string;
    chapter: number;
    canonIndex: number;
    completedAt: string;
  }> = [];

  for (const r of readings) {
    if (r.completed === false) continue;

    // Strictly isolate progress per profile
    const isProgressRow = isReaderProgressRecord(r);
    if (isProgressRow) {
      const prefix = `reader-progress:${profileId}:`;
      if (
        !r.id.startsWith(prefix) &&
        r.assignedTo !== profileId &&
        r.createdBy !== profileId
      ) {
        continue;
      }
    } else {
      const ownsRecord =
        r.assignedTo === profileId ||
        (!r.assignedTo && r.createdBy === profileId);
      if (!ownsRecord) continue;
    }

    const meta = findBibleBookMeta(r.book);
    if (meta.name.toLowerCase() !== r.book.trim().toLowerCase()) continue;

    const nums = expandChapterNumbers(r.chapters, meta.chapters);
    const stamp = r.completedAt || r.updatedAt || r.date || "";
    for (const ch of nums) {
      const key = `${meta.name}:${ch}`;
      completedKeys.add(key);
      completionEntries.push({
        book: meta.name,
        chapter: ch,
        canonIndex: getCanonChapterProgress(meta.name, ch).currentChapterIndex,
        completedAt: stamp,
      });
    }
  }

  const completedCount = completedKeys.size;
  const progressPercent = Number(
    ((completedCount / TOTAL_BIBLE_CHAPTERS) * 100).toFixed(1),
  );

  // Determine most recently completed chapter (tie-breaking equal timestamps by sequential index)
  completionEntries.sort((a, b) => {
    const cmp = b.completedAt.localeCompare(a.completedAt);
    if (cmp !== 0) return cmp;
    return b.canonIndex - a.canonIndex;
  });

  const latest = completionEntries[0] ?? null;
  const lastCompleted: ChapterLocation | null = latest
    ? { book: latest.book, chapter: latest.chapter }
    : null;
  const lastCompletedAt = latest?.completedAt ?? null;

  // Find first unread chapter overall starting from Genesis 1
  let firstUnreadOverall: ChapterLocation | null = null;
  for (const b of BIBLE_BOOKS) {
    for (let ch = 1; ch <= b.chapters; ch += 1) {
      if (!completedKeys.has(`${b.name}:${ch}`)) {
        firstUnreadOverall = { book: b.name, chapter: ch };
        break;
      }
    }
    if (firstUnreadOverall) break;
  }

  const hasCompletedAllChapters = completedCount >= TOTAL_BIBLE_CHAPTERS;
  const completedFinalChapter = completedKeys.has("Revelation:22");
  const isBibleCompleted =
    hasCompletedAllChapters ||
    (lastCompleted?.book === "Revelation" && lastCompleted?.chapter === 22) ||
    completedFinalChapter;

  let resumeLocation: ChapterLocation | null = null;
  if (!lastCompleted) {
    resumeLocation = { book: "Genesis", chapter: 1 };
  } else if (
    lastCompleted.book === "Revelation" &&
    lastCompleted.chapter === 22
  ) {
    // Stay safely at null (UI shows Bible completion message instead of Revelation 23)
    resumeLocation = null;
  } else {
    let cursor = getNextChapterLocation(
      lastCompleted.book,
      lastCompleted.chapter,
    );
    while (cursor && completedKeys.has(`${cursor.book}:${cursor.chapter}`)) {
      cursor = getNextChapterLocation(cursor.book, cursor.chapter);
    }
    resumeLocation = cursor ?? firstUnreadOverall ?? null;
  }

  return {
    profileId,
    completedKeys,
    completedCount,
    totalChapters: TOTAL_BIBLE_CHAPTERS,
    progressPercent,
    lastCompleted,
    lastCompletedAt,
    resumeLocation,
    firstUnreadOverall,
    isBibleCompleted,
    hasCompletedAllChapters,
  };
}
