import { createEntityRepository } from "@/lib/storage/database";
import { saveImageFile } from "@/lib/storage/images";
import type {
  GratitudeEntryRecord,
  JournalEntryRecord,
  LocalProfileId,
  PhotoRecord,
} from "@/lib/storage/storage-types";

export const journalEntriesRepository =
  createEntityRepository<JournalEntryRecord>((db) => db.journalEntries);

export const gratitudeEntriesRepository =
  createEntityRepository<GratitudeEntryRecord>((db) => db.gratitudeEntries);

export async function attachJournalPhoto(
  journalEntryId: string,
  file: File,
  caption?: string,
  profileId?: LocalProfileId,
): Promise<PhotoRecord> {
  return saveImageFile(file, {
    entityType: "journal",
    entityId: journalEntryId,
    caption,
    profileId,
  });
}
