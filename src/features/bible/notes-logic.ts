import type { BibleNoteRecord, ProfileId } from "../../lib/database/schema.ts";
import { parseBibleReference } from "./bible-books.ts";

export interface BibleNoteFilters {
  query: string;
  category: string; // "all" or exact category
  date: string; // "" or YYYY-MM-DD
  profileFilter: "all" | ProfileId | "both";
  linkedVerseId?: string | "all";
}

export function extractBookFromNote(note: BibleNoteRecord): string {
  if (note.book && note.book.trim()) return note.book.trim();
  return parseBibleReference(note.passage).book;
}

export function parseNoteTags(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  );
}

export function filterBibleNotes(
  notes: BibleNoteRecord[],
  filters: BibleNoteFilters,
): BibleNoteRecord[] {
  const cleanQuery = filters.query.trim().toLowerCase();

  return notes
    .filter((note) => {
      if (
        filters.category !== "all" &&
        note.category.toLowerCase() !== filters.category.toLowerCase()
      ) {
        return false;
      }

      if (filters.date && note.date.slice(0, 10) !== filters.date) {
        return false;
      }

      if (filters.profileFilter !== "all") {
        const assigned = note.assignedTo ?? "both";
        if (assigned !== filters.profileFilter) {
          return false;
        }
      }

      if (
        filters.linkedVerseId &&
        filters.linkedVerseId !== "all" &&
        note.linkedVerseId !== filters.linkedVerseId
      ) {
        return false;
      }

      if (cleanQuery) {
        const haystack = [
          note.title,
          note.content,
          note.passage,
          extractBookFromNote(note),
          note.category,
          ...(note.tags ?? []),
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
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getRecentBibleNotes(
  notes: BibleNoteRecord[],
  limit = 5,
): BibleNoteRecord[] {
  return [...notes]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit);
}
