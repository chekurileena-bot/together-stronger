import type {
  MealPhotoRecord,
  MealRecord,
  ProfileId,
} from "../../lib/database/schema.ts";

export const MEAL_CATEGORIES = [
  "Breakfast",
  "Lunch",
  "Dinner",
  "Snacks",
  "Other",
] as const;

export type MealCategoryLabel = (typeof MEAL_CATEGORIES)[number];

export function mealCategoryToType(
  category: string,
): MealRecord["mealType"] {
  const lower = category.trim().toLowerCase();
  if (lower === "breakfast") return "breakfast";
  if (lower === "lunch") return "lunch";
  if (lower === "dinner") return "dinner";
  if (lower === "snacks" || lower === "snack") return "snack";
  return "other";
}

export function mealTypeToCategory(type: MealRecord["mealType"]): MealCategoryLabel {
  if (type === "breakfast") return "Breakfast";
  if (type === "lunch") return "Lunch";
  if (type === "dinner") return "Dinner";
  if (type === "snack") return "Snacks";
  return "Other";
}

export function getMealLocalDateIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftMealDateIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.slice(0, 10).split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getMealLocalDateIso(dt);
}

export type MealProfileFilter = "all" | "female" | "male" | "shared";

export interface MealFilterOptions {
  query?: string;
  date?: string; // "" for all dates
  category?: string; // "All" or category
  profileScope?: MealProfileFilter;
}

export function isMealRelevantToProfile(
  meal: MealRecord,
  scope: MealProfileFilter,
  viewerProfileId: ProfileId,
): boolean {
  if (meal.visibility === "private" && meal.createdBy !== viewerProfileId) {
    return false;
  }
  if (scope === "all") return true;
  if (scope === "shared") {
    return (
      meal.visibility === "shared" &&
      (!meal.assignedTo || meal.assignedTo === "both")
    );
  }
  if (meal.assignedTo) {
    return meal.assignedTo === scope || meal.assignedTo === "both";
  }
  return meal.createdBy === scope;
}

export function filterMeals(
  meals: MealRecord[],
  filters: MealFilterOptions,
  viewerProfileId: ProfileId,
): MealRecord[] {
  const cleanQuery = (filters.query ?? "").trim().toLowerCase();
  const cleanCategory = (filters.category ?? "All").trim().toLowerCase();
  const cleanDate = (filters.date ?? "").trim().slice(0, 10);
  const scope = filters.profileScope ?? "all";

  return meals
    .filter((meal) => {
      if (!isMealRelevantToProfile(meal, scope, viewerProfileId)) {
        return false;
      }
      if (cleanDate && meal.date.slice(0, 10) !== cleanDate) {
        return false;
      }
      if (cleanCategory !== "all" && cleanCategory !== "") {
        const mealCat = (meal.category || mealTypeToCategory(meal.mealType)).toLowerCase();
        if (mealCat !== cleanCategory) return false;
      }
      if (cleanQuery) {
        const haystack = [
          meal.title,
          meal.description,
          meal.notes,
          meal.category,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(cleanQuery)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      const timeCmp = (b.time ?? "").localeCompare(a.time ?? "");
      if (timeCmp !== 0) return timeCmp;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export interface MealWithPhotos {
  meal: MealRecord;
  photos: MealPhotoRecord[];
}

export function attachPhotosToMeals(
  meals: MealRecord[],
  photos: MealPhotoRecord[],
  viewerProfileId: ProfileId,
): MealWithPhotos[] {
  const byMealId = new Map<string, MealPhotoRecord[]>();
  for (const photo of photos) {
    if (photo.visibility === "private" && photo.createdBy !== viewerProfileId) {
      continue;
    }
    const list = byMealId.get(photo.mealId) ?? [];
    list.push(photo);
    byMealId.set(photo.mealId, list);
  }
  return meals.map((meal) => ({
    meal,
    photos: byMealId.get(meal.id) ?? [],
  }));
}

export interface MealSummaryStats {
  todayCount: number;
  weeklyCount: number;
  monthlyCount: number;
  totalPhotos: number;
  weeklyPercentChange: number;
  weeklyDirection: "increasing" | "decreasing" | "flat";
}

export function computeMealJournalSummary(
  meals: MealRecord[],
  photos: MealPhotoRecord[],
  todayIso: string,
  viewerProfileId: ProfileId,
): MealSummaryStats {
  const cleanToday = todayIso.slice(0, 10) || getMealLocalDateIso();
  const weekStart = shiftMealDateIso(cleanToday, -6);
  const prevWeekStart = shiftMealDateIso(cleanToday, -13);
  const prevWeekEnd = shiftMealDateIso(cleanToday, -7);
  const monthPrefix = cleanToday.slice(0, 7);

  const visibleMeals = meals.filter(
    (m) => m.visibility === "shared" || m.createdBy === viewerProfileId,
  );
  const visiblePhotos = photos.filter(
    (p) => p.visibility === "shared" || p.createdBy === viewerProfileId,
  );

  const todayCount = visibleMeals.filter(
    (m) => m.date.slice(0, 10) === cleanToday,
  ).length;
  const weeklyCount = visibleMeals.filter(
    (m) => m.date.slice(0, 10) >= weekStart && m.date.slice(0, 10) <= cleanToday,
  ).length;
  const prevWeekCount = visibleMeals.filter(
    (m) =>
      m.date.slice(0, 10) >= prevWeekStart && m.date.slice(0, 10) <= prevWeekEnd,
  ).length;
  const monthlyCount = visibleMeals.filter(
    (m) => m.date.slice(0, 7) === monthPrefix,
  ).length;

  const weeklyPercentChange =
    prevWeekCount === 0
      ? weeklyCount > 0
        ? 100
        : 0
      : Math.round(((weeklyCount - prevWeekCount) / prevWeekCount) * 100);
  const weeklyDirection =
    weeklyCount > prevWeekCount
      ? "increasing"
      : weeklyCount < prevWeekCount
        ? "decreasing"
        : "flat";

  return {
    todayCount,
    weeklyCount,
    monthlyCount,
    totalPhotos: visiblePhotos.length,
    weeklyPercentChange,
    weeklyDirection,
  };
}
