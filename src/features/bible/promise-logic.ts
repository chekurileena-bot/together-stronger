import type { ProfileId, SavedVerseRecord } from "../../lib/database/schema.ts";
import { getBibleLocalDateIso, parseBibleReference } from "./bible-books.ts";
import { CURATED_WEB_PROMISES } from "./web-promises.ts";

export interface SavedVerseFilters {
  query: string;
  book: string; // "all" or exact book name
  date: string; // "" or YYYY-MM-DD
  favoritesOnly: boolean;
  promisesOnly: boolean;
  profileFilter: "all" | ProfileId | "both";
}

export function extractBookFromVerse(verse: SavedVerseRecord): string {
  if (verse.book && verse.book.trim()) return verse.book.trim();
  return parseBibleReference(verse.reference).book;
}

export function getDailyPromiseForDate(
  verses: SavedVerseRecord[],
  dateIso: string,
): SavedVerseRecord | null {
  if (verses.length === 0) return null;

  const exactPromise = verses.find(
    (v) => v.isPromise && (v.date ?? v.createdAt.slice(0, 10)) === dateIso,
  );
  if (exactPromise) return exactPromise;

  const exactDateVerse = verses.find(
    (v) => (v.date ?? v.createdAt.slice(0, 10)) === dateIso,
  );
  if (exactDateVerse) return exactDateVerse;

  const latestPromise = verses
    .filter((v) => v.isPromise)
    .sort((a, b) =>
      (b.date ?? b.createdAt.slice(0, 10)).localeCompare(
        a.date ?? a.createdAt.slice(0, 10),
      ),
    )[0];

  return latestPromise ?? verses[0] ?? null;
}

export const AUTO_PROMISE_ID_PREFIX = "auto-web-promise:";

export function isAutomaticPromiseRecord(
  verse: Pick<SavedVerseRecord, "id"> | null | undefined,
): boolean {
  return Boolean(verse && verse.id.startsWith(AUTO_PROMISE_ID_PREFIX));
}

/**
 * Deterministically selects a verified public-domain World English Bible (WEB)
 * promise for any YYYY-MM-DD date so every day displays a fresh promise automatically.
 */
export function getAutomaticDailyPromiseForDate(
  dateIso: string = getBibleLocalDateIso(),
): SavedVerseRecord {
  const cleanDate = (dateIso || getBibleLocalDateIso()).slice(0, 10);
  const [y, m, d] = cleanDate.split("-").map(Number);
  const utcDay = Math.floor(
    Date.UTC(y || 2026, (m || 1) - 1, d || 1) / 86_400_000,
  );
  const total = CURATED_WEB_PROMISES.length;
  const idx = ((utcDay % total) + total) % total;
  const entry = CURATED_WEB_PROMISES[idx];

  return {
    id: `${AUTO_PROMISE_ID_PREFIX}${cleanDate}`,
    reference: entry.reference,
    text: entry.text,
    translation: "WEB",
    category: entry.category,
    book: entry.book,
    date: cleanDate,
    isPromise: true,
    isFavorite: false,
    notes: "",
    assignedTo: "both",
    createdAt: `${cleanDate}T00:00:00.000Z`,
    updatedAt: `${cleanDate}T00:00:00.000Z`,
    createdBy: "female",
    updatedBy: "female",
    visibility: "shared",
    syncStatus: "local",
  };
}

/**
 * Resolves today's active Daily Bible Promise: prioritizes a user-saved verse
 * matching `dateIso`, and automatically falls back to today's rotated WEB promise.
 */
export function resolveEffectiveDailyPromise(
  verses: SavedVerseRecord[],
  dateIso: string = getBibleLocalDateIso(),
): { verse: SavedVerseRecord; isAutomatic: boolean } {
  const cleanDate = (dateIso || getBibleLocalDateIso()).slice(0, 10);

  const exactPromise = verses.find(
    (v) => v.isPromise && (v.date ?? v.createdAt.slice(0, 10)) === cleanDate,
  );
  if (exactPromise) {
    return { verse: exactPromise, isAutomatic: false };
  }

  const exactDateVerse = verses.find(
    (v) => (v.date ?? v.createdAt.slice(0, 10)) === cleanDate,
  );
  if (exactDateVerse) {
    return { verse: exactDateVerse, isAutomatic: false };
  }

  return {
    verse: getAutomaticDailyPromiseForDate(cleanDate),
    isAutomatic: true,
  };
}

export function filterSavedVerses(
  verses: SavedVerseRecord[],
  filters: SavedVerseFilters,
): SavedVerseRecord[] {
  const cleanQuery = filters.query.trim().toLowerCase();

  return verses
    .filter((verse) => {
      if (filters.favoritesOnly && verse.isFavorite === false) {
        return false;
      }
      if (filters.promisesOnly && !verse.isPromise) {
        return false;
      }

      if (filters.book !== "all") {
        const book = extractBookFromVerse(verse);
        if (book.toLowerCase() !== filters.book.toLowerCase()) {
          return false;
        }
      }

      if (filters.date) {
        const verseDate = verse.date ?? verse.createdAt.slice(0, 10);
        if (verseDate !== filters.date) {
          return false;
        }
      }

      if (filters.profileFilter !== "all") {
        const assigned = verse.assignedTo ?? "both";
        if (assigned !== filters.profileFilter) {
          return false;
        }
      }

      if (cleanQuery) {
        const haystack = [
          verse.reference,
          verse.book,
          verse.text,
          verse.translation,
          verse.category,
          verse.notes,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(cleanQuery)) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) => {
      const dateA = a.date ?? a.createdAt.slice(0, 10);
      const dateB = b.date ?? b.createdAt.slice(0, 10);
      const diff = dateB.localeCompare(dateA);
      return diff !== 0 ? diff : b.updatedAt.localeCompare(a.updatedAt);
    });
}

export function getDistinctVerseBooks(verses: SavedVerseRecord[]): string[] {
  const set = new Set<string>();
  for (const v of verses) {
    const book = extractBookFromVerse(v);
    if (book) set.add(book);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function buildVerseShareText(verse: SavedVerseRecord): string {
  const parts = [`"${verse.text}" — ${verse.reference}`];
  if (verse.translation) {
    parts[0] += ` (${verse.translation})`;
  }
  if (verse.notes && verse.notes.trim()) {
    parts.push(`Reflection: ${verse.notes.trim()}`);
  }
  return parts.join("\n\n");
}
