import { BIBLE_BOOKS } from "../bible-books.ts";
import type { BibleVerseContentItem } from "../../../lib/database/schema.ts";
import type { LicensedBibleImportPayload } from "./types.ts";

/**
 * Standard 3-letter USFM book codes mapped in exact Protestant canon order (66 books).
 */
export const USFM_CANON_BOOK_CODES: Array<{
  usfmCode: string;
  bookName: string;
  order: number;
  chapters: number;
}> = [
  "GEN", "EXO", "LEV", "NUM", "DEU", "JOS", "JDG", "RUT", "1SA", "2SA",
  "1KI", "2KI", "1CH", "2CH", "EZR", "NEH", "EST", "JOB", "PSA", "PRO",
  "ECC", "SNG", "ISA", "JER", "LAM", "EZK", "DAN", "HOS", "JOL", "AMO",
  "OBA", "JON", "MIC", "NAM", "HAB", "ZEP", "HAG", "ZEC", "MAL",
  "MAT", "MRK", "LUK", "JHN", "ACT", "ROM", "1CO", "2CO", "GAL", "EPH",
  "PHP", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAS",
  "1PE", "2PE", "1JN", "2JN", "3JN", "JUD", "REV",
].map((usfmCode, idx) => ({
  usfmCode,
  bookName: BIBLE_BOOKS[idx].name,
  order: idx + 1,
  chapters: BIBLE_BOOKS[idx].chapters,
}));

const BOOK_BY_USFM_CODE = new Map(
  USFM_CANON_BOOK_CODES.map((entry) => [entry.usfmCode, entry]),
);

const BOOK_BY_NAME_LOWER = new Map(
  USFM_CANON_BOOK_CODES.map((entry) => [entry.bookName.toLowerCase(), entry]),
);

export interface ParsedUsfmChapter {
  book: string;
  bookOrder: number;
  chapter: number;
  verses: BibleVerseContentItem[];
}

export interface ParsedUsfmBook {
  usfmCode: string;
  book: string;
  bookOrder: number;
  expectedChapters: number;
  chapters: ParsedUsfmChapter[];
}

/**
 * Strips USFM non-verse footnotes, cross-references, Strong's word tags, and inline formatting
 * while preserving the faithful Bible wording verbatim.
 */
export function cleanUsfmVerseFragment(rawFragment: string): string {
  let text = rawFragment;

  // Strip footnote (\f ... \f*) and cross-reference (\x ... \x*) blocks completely
  text = text.replace(/\\f\b[\s\S]*?\\f\*/g, "");
  text = text.replace(/\\x\b[\s\S]*?\\x\*/g, "");

  // Unwrap Strong's tagged words: \w word|strong="H1234"\w* or \+w word|strong="G1234"\+w*
  text = text.replace(
    /\\(?:\+)?w\s+([^|\\]+?)(?:\|[^\\]*)?\\(?:\+)?w\*/g,
    "$1",
  );

  // Remove closing inline style tags (\wj*, \qs*, \bk*, \+wh*, \nd*, etc.)
  text = text.replace(/\\(?:\+)?[a-z0-9]+\*/gi, "");

  // Remove remaining USFM paragraph/poetry/inline markers (\wj, \qs, \q1, \q2, \p, \m, etc.)
  text = text.replace(/\\(?:\+)?[a-z]+[0-9]*\b[ \t]?/gi, "");

  // Collapse multiple whitespace characters while preserving natural spaces & punctuation
  text = text.replace(/[ \t\r\n]+/g, " ").trim();

  // Fix spaces before punctuation introduced only if inline notes sat adjacent to punctuation
  text = text.replace(/\s+([,.;:!?])/g, "$1");

  return text;
}

const SKIPPED_NON_VERSE_MARKERS = new Set([
  "id",
  "ide",
  "h",
  "toc1",
  "toc2",
  "toc3",
  "mt1",
  "mt2",
  "mt3",
  "ms1",
  "ms2",
  "cl",
  "s1",
  "s2",
  "sp",
  "d",
  "r",
]);

/**
 * Parses a single canonical USFM book file into structured chapters and verses.
 */
export function parseUsfmBook(usfmContent: string): ParsedUsfmBook {
  const lines = usfmContent.split(/\r?\n/);

  let usfmCode = "";
  for (const line of lines) {
    const idMatch = /^\\id\s+([A-Za-z0-9]{3})\b/.exec(line.trim());
    if (idMatch) {
      usfmCode = idMatch[1].toUpperCase();
      break;
    }
  }

  const meta = BOOK_BY_USFM_CODE.get(usfmCode);
  if (!meta) {
    throw new Error(
      `Unsupported or missing canonical USFM \\id book code ("${usfmCode || "none"}").`,
    );
  }

  const chapters: ParsedUsfmChapter[] = [];
  let currentChapterNum: number | null = null;
  let currentVerses: BibleVerseContentItem[] = [];
  let currentVerseNum: number | null = null;
  let currentVerseBuffer: string[] = [];

  const flushVerse = () => {
    if (currentVerseNum == null || currentChapterNum == null) return;
    const cleaned = cleanUsfmVerseFragment(currentVerseBuffer.join(" "));
    if (cleaned) {
      currentVerses.push({
        verse: currentVerseNum,
        text: cleaned,
      });
    }
    currentVerseNum = null;
    currentVerseBuffer = [];
  };

  const flushChapter = () => {
    flushVerse();
    if (currentChapterNum != null) {
      chapters.push({
        book: meta.bookName,
        bookOrder: meta.order,
        chapter: currentChapterNum,
        verses: currentVerses,
      });
      currentChapterNum = null;
      currentVerses = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line.trim()) continue;

    const chapterMatch = /^\\c\s+(\d+)\b/.exec(line.trim());
    if (chapterMatch) {
      flushChapter();
      currentChapterNum = Number(chapterMatch[1]);
      continue;
    }

    const verseMatch = /^\\v\s+(\d+)\s*([\s\S]*)$/.exec(line.trim());
    if (verseMatch) {
      flushVerse();
      currentVerseNum = Number(verseMatch[1]);
      if (verseMatch[2]) {
        currentVerseBuffer.push(verseMatch[2]);
      }
      continue;
    }

    const markerMatch = /^\\([a-z0-9+]+)\b/i.exec(line.trim());
    if (markerMatch && SKIPPED_NON_VERSE_MARKERS.has(markerMatch[1].toLowerCase())) {
      // Non-verse headers/superscriptions terminate any open verse and are excluded from verse text
      flushVerse();
      continue;
    }

    // Continuation of an active verse (e.g., \q1, \q2, \p, \m lines inside poetry/prose)
    if (currentVerseNum != null) {
      currentVerseBuffer.push(line.trim());
    }
  }

  flushChapter();

  if (chapters.length === 0) {
    throw new Error(`No chapters found in USFM book ${meta.bookName}.`);
  }

  return {
    usfmCode: meta.usfmCode,
    book: meta.bookName,
    bookOrder: meta.order,
    expectedChapters: meta.chapters,
    chapters,
  };
}

/**
 * Parses and strictly validates an entire 66-book USFM collection (e.g. eBible.org engwebp).
 * Rejects missing books, out-of-order chapters, duplicate chapters, or empty verses.
 */
export function buildOfficialWebPayloadFromUsfmFiles(
  files: Array<{ name: string; content: string }>,
): LicensedBibleImportPayload {
  const parsedByBookOrder = new Map<number, ParsedUsfmBook>();

  for (const file of files) {
    // Skip Front Matter / Glossary / non-canonical files gracefully if an archive is uploaded directly
    const idLine = /^\\id\s+([A-Za-z0-9]{3})\b/m.exec(file.content);
    if (!idLine) continue;
    const code = idLine[1].toUpperCase();
    if (!BOOK_BY_USFM_CODE.has(code)) continue;

    const parsed = parseUsfmBook(file.content);
    if (parsedByBookOrder.has(parsed.bookOrder)) {
      throw new Error(`Duplicate USFM book detected: ${parsed.book}.`);
    }
    parsedByBookOrder.set(parsed.bookOrder, parsed);
  }

  const allChapters: LicensedBibleImportPayload["chapters"] = [];

  for (const expected of USFM_CANON_BOOK_CODES) {
    const parsedBook = parsedByBookOrder.get(expected.order);
    if (!parsedBook) {
      throw new Error(
        `Missing required Bible book "${expected.bookName}" (${expected.usfmCode}).`,
      );
    }
    if (parsedBook.chapters.length !== expected.chapters) {
      throw new Error(
        `Incomplete chapter count for ${expected.bookName}: expected ${expected.chapters}, got ${parsedBook.chapters.length}.`,
      );
    }

    const sortedChapters = [...parsedBook.chapters].sort(
      (a, b) => a.chapter - b.chapter,
    );

    for (let chNum = 1; chNum <= expected.chapters; chNum += 1) {
      const ch = sortedChapters[chNum - 1];
      if (!ch || ch.chapter !== chNum) {
        throw new Error(
          `Missing chapter ${expected.bookName} ${chNum} in official USFM source.`,
        );
      }
      if (ch.verses.length === 0) {
        throw new Error(
          `${expected.bookName} ${chNum} parsed with zero verses.`,
        );
      }
      allChapters.push({
        book: expected.bookName,
        chapter: chNum,
        verses: ch.verses,
      });
    }
  }

  return {
    schemaVersion: 1,
    translationCode: "WEB",
    translationName: "World English Bible",
    license: {
      authorized: true,
      offlinePermitted: true,
      licenseHolder: "Public Domain (eBible.org engwebp)",
      licenseReference: "https://ebible.org/Scriptures/details.php?id=engwebp",
      notes:
        "World English Bible (WEB) Protestant 66-book edition (engwebp). Public Domain — free to read, store offline, and copy faithfully without altering wording.",
    },
    chapters: allChapters,
  };
}

export function getCanonicalBookOrder(bookName: string): number | null {
  return BOOK_BY_NAME_LOWER.get(bookName.trim().toLowerCase())?.order ?? null;
}
