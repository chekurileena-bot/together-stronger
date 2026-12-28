import type {
  MemoryPhotoRecord,
  MemoryRecord,
  ProfileId,
} from "../../lib/database/schema.ts";

export const MEMORY_CATEGORIES = [
  "Couple Moment",
  "Date & Outing",
  "Milestone",
  "Travel",
  "Everyday Joy",
  "Celebration",
  "Family",
  "Other",
] as const;

export type MemoryProfileFilter = "all" | "female" | "male" | "shared";

export function getMemoryLocalDateIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isMemoryRelevantToProfile(
  memory: MemoryRecord,
  scope: MemoryProfileFilter,
  viewerProfileId: ProfileId,
): boolean {
  if (memory.visibility === "private" && memory.createdBy !== viewerProfileId) {
    return false;
  }
  if (scope === "all") return true;
  if (scope === "shared") {
    return (
      memory.visibility === "shared" &&
      (!memory.assignedTo || memory.assignedTo === "both")
    );
  }
  if (memory.assignedTo) {
    return memory.assignedTo === scope || memory.assignedTo === "both";
  }
  return memory.createdBy === scope;
}

export interface MemoryFilterOptions {
  query?: string;
  date?: string; // YYYY-MM-DD exact date
  month?: string; // YYYY-MM
  category?: string; // "All" or category
  profileScope?: MemoryProfileFilter;
  specialsOnly?: boolean;
}

export function filterMemories(
  memories: MemoryRecord[],
  photos: MemoryPhotoRecord[],
  filters: MemoryFilterOptions,
  viewerProfileId: ProfileId,
): MemoryRecord[] {
  const cleanQuery = (filters.query ?? "").trim().toLowerCase();
  const cleanCategory = (filters.category ?? "All").trim().toLowerCase();
  const cleanDate = (filters.date ?? "").trim().slice(0, 10);
  const cleanMonth = (filters.month ?? "").trim().slice(0, 7);
  const scope = filters.profileScope ?? "all";

  const captionsByMemoryId = new Map<string, string>();
  for (const p of photos) {
    if (p.caption) {
      captionsByMemoryId.set(
        p.memoryId,
        `${captionsByMemoryId.get(p.memoryId) ?? ""} ${p.caption}`.trim(),
      );
    }
  }

  return memories
    .filter((mem) => {
      if (!isMemoryRelevantToProfile(mem, scope, viewerProfileId)) {
        return false;
      }
      if (filters.specialsOnly && !mem.isSpecialMoment) {
        return false;
      }
      if (cleanDate && mem.date.slice(0, 10) !== cleanDate) {
        return false;
      }
      if (cleanMonth && mem.date.slice(0, 7) !== cleanMonth) {
        return false;
      }
      if (cleanCategory !== "all" && cleanCategory !== "") {
        if ((mem.category || "").toLowerCase() !== cleanCategory) {
          return false;
        }
      }
      if (cleanQuery) {
        const haystack = [
          mem.title,
          mem.caption,
          mem.story,
          mem.category,
          captionsByMemoryId.get(mem.id),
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

export interface MemoryWithPhotos {
  memory: MemoryRecord;
  photos: MemoryPhotoRecord[];
}

export function attachPhotosToMemories(
  memories: MemoryRecord[],
  photos: MemoryPhotoRecord[],
  viewerProfileId: ProfileId,
): MemoryWithPhotos[] {
  const byMemoryId = new Map<string, MemoryPhotoRecord[]>();
  for (const photo of photos) {
    if (photo.visibility === "private" && photo.createdBy !== viewerProfileId) {
      continue;
    }
    const list = byMemoryId.get(photo.memoryId) ?? [];
    list.push(photo);
    byMemoryId.set(photo.memoryId, list);
  }
  return memories.map((memory) => ({
    memory,
    photos: byMemoryId.get(memory.id) ?? [],
  }));
}

export interface MonthlyMemoryCollection {
  monthKey: string; // YYYY-MM
  monthLabel: string;
  entries: MemoryWithPhotos[];
  photoCount: number;
}

export function groupMemoriesIntoMonthlyCollections(
  items: MemoryWithPhotos[],
): MonthlyMemoryCollection[] {
  const grouped = new Map<string, MemoryWithPhotos[]>();
  for (const item of items) {
    const monthKey = item.memory.date.slice(0, 7) || "Unknown";
    const list = grouped.get(monthKey) ?? [];
    list.push(item);
    grouped.set(monthKey, list);
  }

  return Array.from(grouped.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([monthKey, entries]) => {
      let monthLabel = monthKey;
      const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
      if (match) {
        const dt = new Date(Number(match[1]), Number(match[2]) - 1, 1);
        monthLabel = dt.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        });
      }
      const photoCount = entries.reduce(
        (sum, entry) => sum + entry.photos.length,
        0,
      );
      return {
        monthKey,
        monthLabel,
        entries,
        photoCount,
      };
    });
}
