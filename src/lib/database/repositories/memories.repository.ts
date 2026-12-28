import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  MemoryPhotoRecord,
  MemoryRecord,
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

export function createMemoriesRepository(
  dbProvider: () => TogetherStrongerDb = getDatabase,
) {
  const memories = createDomainRepository<MemoryRecord>(
    {
      selectTable: (db) => db.memories,
      searchFields: ["title", "story", "category"],
      dateField: "date",
    },
    dbProvider,
  );

  const memoryPhotos = createDomainRepository<MemoryPhotoRecord>(
    {
      selectTable: (db) => db.memoryPhotos,
      searchFields: ["fileName", "caption"],
    },
    dbProvider,
  );

  return {
    memories,
    memoryPhotos,

    async saveCompressedPhoto(input: {
      memoryId: string;
      fileName: string;
      compressed: CompressedPhotoData;
      caption?: string;
      profileId?: ProfileId;
      visibility?: RecordVisibility;
    }): Promise<MemoryPhotoRecord> {
      const base = buildPhotoRecordBase(input);
      const photo: MemoryPhotoRecord = {
        ...base,
        memoryId: input.memoryId,
      };
      await dbProvider().memoryPhotos.add(photo);
      return photo;
    },

    async uploadMemoryPhoto(
      memoryId: string,
      file: File,
      options: {
        caption?: string;
        profileId?: ProfileId;
        visibility?: RecordVisibility;
      } = {},
    ): Promise<MemoryPhotoRecord> {
      const compressed = await compressPhotoFile(file);
      return this.saveCompressedPhoto({
        memoryId,
        fileName: file.name,
        compressed,
        ...options,
      });
    },

    async createMemoryWithPhoto(
      memoryInput: {
        date: string;
        time?: string;
        category: string;
        title: string;
        caption?: string;
        story: string;
        isSpecialMoment?: boolean;
        assignedTo?: ProfileId | "both";
      },
      photoData: {
        fileName: string;
        compressed: CompressedPhotoData;
        caption?: string;
      },
      options: { profileId?: ProfileId; visibility?: RecordVisibility } = {},
    ): Promise<{ memory: MemoryRecord; photo: MemoryPhotoRecord }> {
      const result = await this.createMemoryWithPhotos(
        memoryInput,
        [photoData],
        options,
      );
      return { memory: result.memory, photo: result.photos[0] };
    },

    async createMemoryWithPhotos(
      memoryInput: {
        date: string;
        time?: string;
        category: string;
        title: string;
        caption?: string;
        story: string;
        isSpecialMoment?: boolean;
        assignedTo?: ProfileId | "both";
      },
      photosData: Array<{
        fileName: string;
        compressed: CompressedPhotoData;
        caption?: string;
      }>,
      options: { profileId?: ProfileId; visibility?: RecordVisibility } = {},
    ): Promise<{ memory: MemoryRecord; photos: MemoryPhotoRecord[] }> {
      const db = dbProvider();
      const profileId = options.profileId ?? readStoredActiveProfileId();
      const visibility = options.visibility ?? "shared";
      const now = new Date().toISOString();

      return db.transaction("rw", db.memories, db.memoryPhotos, async () => {
        const memory: MemoryRecord = {
          ...memoryInput,
          id: generateRecordId(),
          createdAt: now,
          updatedAt: now,
          createdBy: profileId,
          updatedBy: profileId,
          visibility,
          syncStatus: "local",
        };
        await db.memories.add(memory);

        const photos: MemoryPhotoRecord[] = photosData.map((photoData) => ({
          ...buildPhotoRecordBase({
            fileName: photoData.fileName,
            compressed: photoData.compressed,
            caption: photoData.caption,
            profileId,
            visibility,
          }),
          memoryId: memory.id,
        }));
        if (photos.length > 0) {
          await db.memoryPhotos.bulkAdd(photos);
        }

        return { memory, photos };
      });
    },

    async listPhotosForMemory(
      memoryId: string,
      viewerProfileId?: ProfileId,
    ): Promise<MemoryPhotoRecord[]> {
      const rows = await dbProvider()
        .memoryPhotos.where("memoryId")
        .equals(memoryId)
        .toArray();
      return rows.filter((row) =>
        isRecordVisibleToProfile(row, viewerProfileId),
      );
    },

    async deleteMemoryPhoto(
      photoId: string,
      actorProfileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<void> {
      const db = dbProvider();
      const photo = await db.memoryPhotos.get(photoId);
      if (!photo) throw new Error("Memory photo not found.");
      if (photo.createdBy !== actorProfileId) {
        throw new Error(
          `Only the ${photo.createdBy} profile who uploaded this photo can delete it.`,
        );
      }
      await db.memoryPhotos.delete(photoId);
    },

    async deleteMemoryWithPhotos(memoryId: string): Promise<void> {
      const db = dbProvider();
      await db.transaction("rw", db.memories, db.memoryPhotos, async () => {
        await db.memoryPhotos.where("memoryId").equals(memoryId).delete();
        await db.memories.delete(memoryId);
      });
    },
  };
}

export const memoriesRepository = createMemoriesRepository();
