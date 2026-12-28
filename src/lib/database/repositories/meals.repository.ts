import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  MealPhotoRecord,
  MealRecord,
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

export function createMealsRepository(
  dbProvider: () => TogetherStrongerDb = getDatabase,
) {
  const meals = createDomainRepository<MealRecord>(
    {
      selectTable: (db) => db.meals,
      searchFields: ["title", "notes", "category", "mealType"],
      dateField: "date",
    },
    dbProvider,
  );

  const mealPhotos = createDomainRepository<MealPhotoRecord>(
    {
      selectTable: (db) => db.mealPhotos,
      searchFields: ["fileName", "caption"],
    },
    dbProvider,
  );

  return {
    meals,
    mealPhotos,

    async saveCompressedMealPhoto(input: {
      mealId: string;
      fileName: string;
      compressed: CompressedPhotoData;
      caption?: string;
      profileId?: ProfileId;
      visibility?: RecordVisibility;
    }): Promise<MealPhotoRecord> {
      const photo: MealPhotoRecord = {
        ...buildPhotoRecordBase(input),
        mealId: input.mealId,
      };
      await dbProvider().mealPhotos.add(photo);
      return photo;
    },

    async uploadMealPhoto(
      mealId: string,
      file: File,
      options: {
        caption?: string;
        profileId?: ProfileId;
        visibility?: RecordVisibility;
      } = {},
    ): Promise<MealPhotoRecord> {
      const compressed = await compressPhotoFile(file);
      return this.saveCompressedMealPhoto({
        mealId,
        fileName: file.name,
        compressed,
        ...options,
      });
    },

    async createMealWithPhoto(
      mealInput: {
        date: string;
        time?: string;
        mealType: "breakfast" | "lunch" | "dinner" | "snack" | "other";
        category: string;
        title: string;
        description?: string;
        notes?: string;
        assignedTo?: ProfileId | "both";
      },
      photoData: {
        fileName: string;
        compressed: CompressedPhotoData;
        caption?: string;
      },
      options: { profileId?: ProfileId; visibility?: RecordVisibility } = {},
    ): Promise<{ meal: MealRecord; photo: MealPhotoRecord }> {
      const result = await this.createMealWithPhotos(
        mealInput,
        [photoData],
        options,
      );
      return { meal: result.meal, photo: result.photos[0] };
    },

    async createMealWithPhotos(
      mealInput: {
        date: string;
        time?: string;
        mealType: "breakfast" | "lunch" | "dinner" | "snack" | "other";
        category: string;
        title: string;
        description?: string;
        notes?: string;
        assignedTo?: ProfileId | "both";
      },
      photosData: Array<{
        fileName: string;
        compressed: CompressedPhotoData;
        caption?: string;
      }>,
      options: { profileId?: ProfileId; visibility?: RecordVisibility } = {},
    ): Promise<{ meal: MealRecord; photos: MealPhotoRecord[] }> {
      const db = dbProvider();
      const profileId = options.profileId ?? readStoredActiveProfileId();
      const visibility = options.visibility ?? "shared";
      const now = new Date().toISOString();

      return db.transaction("rw", db.meals, db.mealPhotos, async () => {
        const meal: MealRecord = {
          ...mealInput,
          id: generateRecordId(),
          createdAt: now,
          updatedAt: now,
          createdBy: profileId,
          updatedBy: profileId,
          visibility,
          syncStatus: "local",
        };
        await db.meals.add(meal);

        const photos: MealPhotoRecord[] = photosData.map((photoData) => ({
          ...buildPhotoRecordBase({
            fileName: photoData.fileName,
            compressed: photoData.compressed,
            caption: photoData.caption,
            profileId,
            visibility,
          }),
          mealId: meal.id,
        }));
        if (photos.length > 0) {
          await db.mealPhotos.bulkAdd(photos);
        }

        return { meal, photos };
      });
    },

    async listPhotosForMeal(
      mealId: string,
      viewerProfileId?: ProfileId,
    ): Promise<MealPhotoRecord[]> {
      const rows = await dbProvider()
        .mealPhotos.where("mealId")
        .equals(mealId)
        .toArray();
      return rows.filter((row) =>
        isRecordVisibleToProfile(row, viewerProfileId),
      );
    },

    async deleteMealPhoto(
      photoId: string,
      actorProfileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<void> {
      const db = dbProvider();
      const photo = await db.mealPhotos.get(photoId);
      if (!photo) throw new Error("Meal photo not found.");
      if (photo.createdBy !== actorProfileId) {
        throw new Error(
          `Only the ${photo.createdBy} profile who uploaded this meal photo can delete it.`,
        );
      }
      await db.mealPhotos.delete(photoId);
    },

    async deleteMealWithPhotos(mealId: string): Promise<void> {
      const db = dbProvider();
      await db.transaction("rw", db.meals, db.mealPhotos, async () => {
        await db.mealPhotos.where("mealId").equals(mealId).delete();
        await db.meals.delete(mealId);
      });
    },
  };
}

export const mealsRepository = createMealsRepository();
