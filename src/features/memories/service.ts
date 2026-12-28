import { createEntityRepository } from "@/lib/storage/database";
import { saveImageFile } from "@/lib/storage/images";
import type {
  FavoriteQuoteRecord,
  LocalProfileId,
  MealRecord,
  MemoryRecord,
  PhotoRecord,
} from "@/lib/storage/storage-types";

export const memoriesRepository = createEntityRepository<MemoryRecord>(
  (db) => db.memories,
);

export const mealsRepository = createEntityRepository<MealRecord>(
  (db) => db.meals,
);

export const favoriteQuotesRepository =
  createEntityRepository<FavoriteQuoteRecord>((db) => db.favoriteQuotes);

export async function attachMemoryPhoto(
  memoryId: string,
  file: File,
  caption?: string,
  profileId?: LocalProfileId,
): Promise<PhotoRecord> {
  return saveImageFile(file, {
    entityType: "memory",
    entityId: memoryId,
    caption,
    profileId,
  });
}

export async function attachMealPhoto(
  mealId: string,
  file: File,
  caption?: string,
  profileId?: LocalProfileId,
): Promise<PhotoRecord> {
  return saveImageFile(file, {
    entityType: "meal",
    entityId: mealId,
    caption,
    profileId,
  });
}
