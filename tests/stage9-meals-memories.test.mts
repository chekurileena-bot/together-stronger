import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import { computeAnalyticsReport } from "../src/features/analytics/logic.ts";
import {
  attachPhotosToMeals,
  computeMealJournalSummary,
  filterMeals,
  MEAL_CATEGORIES,
} from "../src/features/meals/logic.ts";
import {
  attachPhotosToMemories,
  filterMemories,
  groupMemoriesIntoMonthlyCollections,
  MEMORY_CATEGORIES,
} from "../src/features/memories/logic.ts";
import { exportDatabaseBackup } from "../src/lib/database/backup/export.ts";
import { applyBackupImport } from "../src/lib/database/backup/import.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { createMealsRepository } from "../src/lib/database/repositories/meals.repository.ts";
import { createMemoriesRepository } from "../src/lib/database/repositories/memories.repository.ts";
import {
  safeCreatePhotoPreviewUrl,
  validatePhotoFile,
  type CompressedPhotoData,
} from "../src/lib/database/storage/image-service.ts";

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };

  Object.defineProperty(globalThis, "localStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

installMemoryLocalStorage();

function makeCompressedSample(label: string): CompressedPhotoData {
  const blob = new Blob([`fake-webp-bytes-${label}`], { type: "image/webp" });
  return {
    blob,
    mimeType: "image/webp",
    width: 800,
    height: 600,
    originalBytes: 120000,
    compressedBytes: blob.size,
    thumbnailDataUrl: "data:image/webp;base64,UklGRg==",
  };
}

test("Image validation enforces type/size limits and safeCreatePhotoPreviewUrl handles missing/corrupted blobs", () => {
  assert.equal(
    validatePhotoFile({ name: "lunch.webp", type: "image/webp", size: 1024 }).valid,
    true,
  );
  assert.equal(
    validatePhotoFile({ name: "doc.pdf", type: "application/pdf", size: 1024 }).valid,
    false,
  );
  assert.equal(
    validatePhotoFile({ name: "empty.png", type: "image/png", size: 0 }).valid,
    false,
  );

  // Corrupted/missing Blob falls back gracefully without throwing
  const fallbackRes = safeCreatePhotoPreviewUrl(
    null,
    "data:image/webp;base64,UklGRg==",
  );
  assert.equal(fallbackRes.url, "data:image/webp;base64,UklGRg==");
  assert.equal(fallbackRes.isObjectUrl, false);

  const totallyCorrupt = safeCreatePhotoPreviewUrl("not-a-blob", undefined);
  assert.equal(totallyCorrupt.url, null);
});

test("Stage 9 supports Meal CRUD, multi-photo storage, category/date/profile filtering, Memories timeline, Backup/Restore, and Analytics integration without calorie data", async () => {
  const dbName = `ts-stage9-meals-memories-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const mealsRepo = createMealsRepository(() => db);
  const memoriesRepo = createMemoriesRepository(() => db);

  try {
    await db.open();
    assert.deepEqual(MEAL_CATEGORIES, [
      "Breakfast",
      "Lunch",
      "Dinner",
      "Snacks",
      "Other",
    ]);
    assert.ok(MEMORY_CATEGORIES.includes("Couple Moment"));

    // 1. Meal with MULTIPLE pictures
    const createdMeal = await mealsRepo.createMealWithPhotos(
      {
        date: "2026-12-26",
        time: "08:30",
        mealType: "breakfast",
        category: "Breakfast",
        title: "Cinnamon Pancakes & Chai",
        description: "Homemade Sunday-style breakfast",
        notes: "Added vanilla extract",
        assignedTo: "both",
      },
      [
        {
          fileName: "pancakes-1.webp",
          compressed: makeCompressedSample("p1"),
          caption: "Warm stack",
        },
        {
          fileName: "chai-2.webp",
          compressed: makeCompressedSample("p2"),
          caption: "Cardamom chai",
        },
      ],
      { profileId: "female", visibility: "shared" },
    );

    assert.equal(createdMeal.photos.length, 2);
    assert.equal(createdMeal.photos[0].thumbnailDataUrl, "data:image/webp;base64,UklGRg==");

    // Private male snack on earlier date
    const maleSnack = await mealsRepo.meals.create(
      {
        date: "2026-12-25",
        time: "16:15",
        mealType: "snack",
        category: "Snacks",
        title: "Roasted Almonds",
        assignedTo: "male",
      },
      { profileId: "male", visibility: "private" },
    );

    // Edit meal
    await mealsRepo.meals.update(
      createdMeal.meal.id,
      { notes: "Best batch yet!" },
      "female",
    );

    // 2. Memories with MULTIPLE pictures across two months
    const memDec = await memoriesRepo.createMemoryWithPhotos(
      {
        date: "2026-12-26",
        time: "17:45",
        category: "Date & Outing",
        title: "Botanical Garden Walk",
        caption: "Winter sunset blooms",
        story: "Walked together through the conservatory and grabbed warm cocoa.",
        isSpecialMoment: true,
        assignedTo: "both",
      },
      [
        {
          fileName: "garden-1.webp",
          compressed: makeCompressedSample("g1"),
          caption: "Glasshouse",
        },
        {
          fileName: "garden-2.webp",
          compressed: makeCompressedSample("g2"),
          caption: "Sunset benches",
        },
      ],
      { profileId: "female", visibility: "shared" },
    );
    assert.equal(memDec.photos.length, 2);

    const memNov = await memoriesRepo.memories.create(
      {
        date: "2026-11-18",
        category: "Milestone",
        title: "First Study Goal Completed",
        story: "Celebrated finishing finals prep.",
        assignedTo: "both",
      },
      { profileId: "male", visibility: "shared" },
    );

    // Previous-period meal (for trend comparison)
    await mealsRepo.meals.create(
      {
        date: "2026-12-15",
        mealType: "dinner",
        category: "Dinner",
        title: "Lemon Herb Soup",
        assignedTo: "both",
      },
      { profileId: "female", visibility: "shared" },
    );

    const allMeals = await db.meals.toArray();
    const allMealPhotos = await db.mealPhotos.toArray();
    const allMemories = await db.memories.toArray();
    const allMemoryPhotos = await db.memoryPhotos.toArray();

    // Verify zero calorie / nutrition fields stored
    for (const key of ["calories", "protein", "carbs", "fat", "macros"]) {
      assert.equal(key in allMeals[0], false);
    }

    // Female viewer meal filters (date, category, search, profile)
    const todayBreakfast = filterMeals(
      allMeals,
      {
        date: "2026-12-26",
        category: "Breakfast",
        query: "chai",
        profileScope: "female",
      },
      "female",
    );
    assert.equal(todayBreakfast.length, 1);
    assert.equal(todayBreakfast[0].notes, "Best batch yet!");
    assert.equal(
      attachPhotosToMeals(todayBreakfast, allMealPhotos, "female")[0].photos.length,
      2,
    );

    // Female viewer does NOT see male's private snack
    const femaleAllMeals = filterMeals(allMeals, {}, "female");
    assert.equal(
      femaleAllMeals.some((m) => m.id === maleSnack.id),
      false,
    );

    // Male viewer sees both shared + male private snack
    const maleSnacks = filterMeals(
      allMeals,
      { category: "Snacks", profileScope: "male" },
      "male",
    );
    assert.equal(maleSnacks.length, 1);

    const mealStats = computeMealJournalSummary(
      allMeals,
      allMealPhotos,
      "2026-12-26",
      "female",
    );
    assert.equal(mealStats.todayCount, 1);
    assert.equal(mealStats.weeklyCount, 1);
    assert.equal(mealStats.monthlyCount, 2);
    assert.equal(mealStats.totalPhotos, 2);

    // Memories filtering + Monthly timeline grouping
    const specials = filterMemories(
      allMemories,
      allMemoryPhotos,
      { specialsOnly: true, query: "glasshouse" },
      "female",
    );
    assert.equal(specials.length, 1);

    const attachedMemories = attachPhotosToMemories(
      filterMemories(allMemories, allMemoryPhotos, {}, "female"),
      allMemoryPhotos,
      "female",
    );
    const collections = groupMemoriesIntoMonthlyCollections(attachedMemories);
    assert.equal(collections.length, 2); // 2026-12 and 2026-11
    assert.equal(collections[0].monthKey, "2026-12");
    assert.equal(collections[0].photoCount, 2);
    assert.equal(collections[1].monthKey, "2026-11");

    // Analytics integration (meals + memories + profileBreakdown, no calorie math)
    const analytics = computeAnalyticsReport(
      {
        profiles: await db.profiles.toArray(),
        habits: [],
        habitLogs: [],
        tasks: [],
        assignments: [],
        goals: [],
        bibleReadings: [],
        bibleTranslations: [],
        bibleChapters: [],
        bibleVerseAnnotations: [],
        savedVerses: [],
        bibleNotes: [],
        prayerRequests: [],
        prayerUpdates: [],
        prayerLogs: [],
        prayerJournalEntries: [],
        focusSessions: [],
        meals: allMeals,
        memories: allMemories,
        journalEntries: [],
      },
      {
        preset: "last_7_days",
        profileScope: "all",
        reportCategory: "meals_memories",
        granularity: "daily",
      },
      "2026-12-26",
      "female",
    );
    assert.equal(analytics.mealsMemories.hasAnyRecords, true);
    assert.equal(analytics.mealsMemories.mealsCount, 1);
    assert.equal(analytics.mealsMemories.memoriesCount, 1);
    assert.equal(analytics.trends.memories.direction, "increasing");
    assert.equal(analytics.mealsMemories.profileBreakdown.length, 3);

    // Backup & Restore compatibility (including multi-photo Blobs)
    const backup = await exportDatabaseBackup({ includePhotos: true }, db);
    assert.equal(backup.stores.meals.length, 3);
    assert.equal(backup.stores.memories.length, 2);
    assert.equal(backup.photos.mealPhotos.length, 2);
    assert.equal(backup.photos.memoryPhotos.length, 2);

    await memoriesRepo.deleteMemoryWithPhotos(memNov.id);
    await mealsRepo.deleteMealWithPhotos(maleSnack.id);
    assert.equal(await db.memories.count(), 1);
    assert.equal(await db.meals.count(), 2);

    await applyBackupImport(backup, "replace_all", db);
    assert.equal(await db.memories.count(), 2);
    assert.equal(await db.meals.count(), 3);
    assert.equal(await db.mealPhotos.count(), 2);
    assert.equal(await db.memoryPhotos.count(), 2);
  } finally {
    db.close();
    await db.delete();
  }
});
