import { createEntityRepository } from "@/lib/storage/database";
import type {
  BibleNoteRecord,
  BibleReadingRecord,
} from "@/lib/storage/storage-types";

export const bibleReadingsRepository =
  createEntityRepository<BibleReadingRecord>((db) => db.bibleReadings);

export const bibleNotesRepository = createEntityRepository<BibleNoteRecord>(
  (db) => db.bibleNotes,
);
