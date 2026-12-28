import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  GratitudeEntryRecord,
  JournalEntryRecord,
  JournalPhotoRecord,
  ProfileId,
  RecordVisibility,
} from "../schema.ts";
import {
  buildPhotoRecordBase,
  compressPhotoFile,
  type CompressedPhotoData,
} from "../storage/image-service.ts";
import {
  createDomainRepository,
  generateRecordId,
  isRecordVisibleToProfile,
  readStoredActiveProfileId,
} from "./base.repository.ts";

export function createJournalRepository(
  dbProvider: () => TogetherStrongerDb = getDatabase,
) {
  const journalEntries = createDomainRepository<JournalEntryRecord>(
    {
      selectTable: (db) => db.journalEntries,
      searchFields: ["title", "content", "category", "mood"],
      dateField: "date",
    },
    dbProvider,
  );

  const journalPhotos = createDomainRepository<JournalPhotoRecord>(
    {
      selectTable: (db) => db.journalPhotos,
      searchFields: ["fileName", "caption"],
    },
    dbProvider,
  );

  const gratitudeEntries = createDomainRepository<GratitudeEntryRecord>(
    {
      selectTable: (db) => db.gratitudeEntries,
      searchFields: ["items", "category"],
      dateField: "date",
    },
    dbProvider,
  );

  return {
    journalEntries,
    journalPhotos,
    gratitudeEntries,

    async saveCompressedAttachment(input: {
      journalEntryId: string;
      fileName: string;
      compressed: CompressedPhotoData;
      caption?: string;
      profileId?: ProfileId;
      visibility?: RecordVisibility;
    }): Promise<JournalPhotoRecord> {
      const photo: JournalPhotoRecord = {
        ...buildPhotoRecordBase(input),
        journalEntryId: input.journalEntryId,
      };
      await dbProvider().journalPhotos.add(photo);
      return photo;
    },

    async uploadAttachment(
      journalEntryId: string,
      file: File,
      options: {
        caption?: string;
        profileId?: ProfileId;
        visibility?: RecordVisibility;
      } = {},
    ): Promise<JournalPhotoRecord> {
      const compressed = await compressPhotoFile(file);
      return this.saveCompressedAttachment({
        journalEntryId,
        fileName: file.name,
        compressed,
        ...options,
      });
    },

    async createEntryWithAttachment(
      entryInput: {
        date: string;
        category: string;
        title: string;
        content: string;
        mood?: string;
      },
      photoData: {
        fileName: string;
        compressed: CompressedPhotoData;
        caption?: string;
      },
      options: { profileId?: ProfileId; visibility?: RecordVisibility } = {},
    ): Promise<{ entry: JournalEntryRecord; photo: JournalPhotoRecord }> {
      const db = dbProvider();
      const profileId = options.profileId ?? readStoredActiveProfileId();
      const visibility = options.visibility ?? "shared";
      const now = new Date().toISOString();

      return db.transaction(
        "rw",
        db.journalEntries,
        db.journalPhotos,
        async () => {
          const entry: JournalEntryRecord = {
            ...entryInput,
            id: generateRecordId(),
            createdAt: now,
            updatedAt: now,
            createdBy: profileId,
            updatedBy: profileId,
            visibility,
            syncStatus: "local",
          };
          await db.journalEntries.add(entry);

          const photo: JournalPhotoRecord = {
            ...buildPhotoRecordBase({
              fileName: photoData.fileName,
              compressed: photoData.compressed,
              caption: photoData.caption,
              profileId,
              visibility,
            }),
            journalEntryId: entry.id,
          };
          await db.journalPhotos.add(photo);

          return { entry, photo };
        },
      );
    },

    async listAttachments(
      journalEntryId: string,
      viewerProfileId?: ProfileId,
    ): Promise<JournalPhotoRecord[]> {
      const rows = await dbProvider()
        .journalPhotos.where("journalEntryId")
        .equals(journalEntryId)
        .toArray();
      return rows.filter((row) =>
        isRecordVisibleToProfile(row, viewerProfileId),
      );
    },

    async deleteAttachment(
      photoId: string,
      actorProfileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<void> {
      const db = dbProvider();
      const photo = await db.journalPhotos.get(photoId);
      if (!photo) throw new Error("Journal attachment not found.");
      if (photo.createdBy !== actorProfileId) {
        throw new Error(
          `Only the ${photo.createdBy} profile who uploaded this attachment can delete it.`,
        );
      }
      await db.journalPhotos.delete(photoId);
    },

    async deleteEntryWithAttachments(journalEntryId: string): Promise<void> {
      const db = dbProvider();
      await db.transaction(
        "rw",
        db.journalEntries,
        db.journalPhotos,
        async () => {
          await db.journalPhotos
            .where("journalEntryId")
            .equals(journalEntryId)
            .delete();
          await db.journalEntries.delete(journalEntryId);
        },
      );
    },
  };
}

export const journalRepository = createJournalRepository();
