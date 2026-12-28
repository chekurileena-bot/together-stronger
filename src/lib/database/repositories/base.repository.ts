import type { EntityTable, IDType } from "dexie";
import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  BaseRecord,
  ProfileId,
  RecordVisibility,
} from "../schema.ts";

const ACTIVE_PROFILE_STORAGE_KEY = "together-stronger:active-profile:v1";

export function readStoredActiveProfileId(): ProfileId {
  if (typeof globalThis === "undefined") return "female";
  try {
    const val = globalThis.localStorage?.getItem(ACTIVE_PROFILE_STORAGE_KEY);
    return val === "male" || val === "female" ? val : "female";
  } catch {
    return "female";
  }
}

export function writeStoredActiveProfileId(profileId: ProfileId): void {
  if (typeof globalThis === "undefined") return;
  try {
    globalThis.localStorage?.setItem(ACTIVE_PROFILE_STORAGE_KEY, profileId);
  } catch {
    // Ignore storage unavailability during SSR
  }
}

export function generateRecordId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function isRecordVisibleToProfile<T extends Pick<BaseRecord, "visibility" | "createdBy">>(
  record: T,
  viewerProfileId?: ProfileId,
): boolean {
  if (!viewerProfileId) return true;
  if (record.visibility === "shared") return true;
  return record.createdBy === viewerProfileId;
}

export type NewDomainInput<T extends BaseRecord> = Omit<
  T,
  keyof BaseRecord
>;

export type UpdateDomainInput<T extends BaseRecord> = Partial<
  Omit<T, keyof BaseRecord>
> & {
  visibility?: RecordVisibility;
};

export interface CreateRecordOptions {
  profileId?: ProfileId;
  visibility?: RecordVisibility;
}

export interface RepositoryConfig<T extends BaseRecord> {
  selectTable: (db: TogetherStrongerDb) => EntityTable<T, "id">;
  searchFields?: (keyof T)[];
  dateField?: keyof T;
  categoryField?: keyof T;
  defaultVisibility?: RecordVisibility;
}

export interface DomainRepository<T extends BaseRecord> {
  create(input: NewDomainInput<T>, options?: CreateRecordOptions): Promise<T>;
  getById(id: string, viewerProfileId?: ProfileId): Promise<T | undefined>;
  list(viewerProfileId?: ProfileId): Promise<T[]>;
  update(
    id: string,
    patch: UpdateDomainInput<T>,
    profileId?: ProfileId,
  ): Promise<T>;
  delete(id: string): Promise<void>;
  search(query: string, viewerProfileId?: ProfileId): Promise<T[]>;
  filterByDate(date: string, viewerProfileId?: ProfileId): Promise<T[]>;
  filterByDateRange(
    startDate: string,
    endDate: string,
    viewerProfileId?: ProfileId,
  ): Promise<T[]>;
  filterByProfile(
    targetProfileId: ProfileId,
    viewerProfileId?: ProfileId,
  ): Promise<T[]>;
  filterByCategory(category: string, viewerProfileId?: ProfileId): Promise<T[]>;
}

/**
 * Creates a typed IndexedDB repository with visibility enforcement, search,
 * date/profile/category filtering, and cloud-sync-ready metadata.
 */
export function createDomainRepository<T extends BaseRecord>(
  config: RepositoryConfig<T>,
  dbProvider: () => TogetherStrongerDb = getDatabase,
): DomainRepository<T> {
  const {
    selectTable,
    searchFields = [],
    dateField = "date" as keyof T,
    categoryField = "category" as keyof T,
    defaultVisibility = "shared",
  } = config;

  async function listVisible(viewerProfileId?: ProfileId): Promise<T[]> {
    const table = selectTable(dbProvider());
    const rows = await table.orderBy("updatedAt").reverse().toArray();
    return rows.filter((row) => isRecordVisibleToProfile(row, viewerProfileId));
  }

  return {
    async create(
      input: NewDomainInput<T>,
      options: CreateRecordOptions = {},
    ): Promise<T> {
      const profileId = options.profileId ?? readStoredActiveProfileId();
      const visibility = options.visibility ?? defaultVisibility;
      const now = new Date().toISOString();

      const record = {
        ...input,
        id: generateRecordId(),
        createdAt: now,
        updatedAt: now,
        createdBy: profileId,
        updatedBy: profileId,
        visibility,
        syncStatus: "local",
      } as T;

      const table = selectTable(dbProvider());
      await table.add(record);
      return record;
    },

    async getById(
      id: string,
      viewerProfileId?: ProfileId,
    ): Promise<T | undefined> {
      const table = selectTable(dbProvider());
      const row = await table.get(id as IDType<T, "id">);
      if (!row) return undefined;
      return isRecordVisibleToProfile(row, viewerProfileId) ? row : undefined;
    },

    list: listVisible,

    async update(
      id: string,
      patch: UpdateDomainInput<T>,
      profileId = readStoredActiveProfileId(),
    ): Promise<T> {
      const table = selectTable(dbProvider());
      const existing = await table.get(id as IDType<T, "id">);
      if (!existing) {
        throw new Error("Record not found.");
      }

      const updated = {
        ...existing,
        ...patch,
        id: existing.id,
        createdAt: existing.createdAt,
        createdBy: existing.createdBy,
        updatedAt: new Date().toISOString(),
        updatedBy: profileId,
        syncStatus: "local",
      } as T;

      await table.put(updated);
      return updated;
    },

    async delete(id: string): Promise<void> {
      const table = selectTable(dbProvider());
      await table.delete(id as IDType<T, "id">);
    },

    async search(query: string, viewerProfileId?: ProfileId): Promise<T[]> {
      const clean = query.trim().toLowerCase();
      const rows = await listVisible(viewerProfileId);
      if (!clean || searchFields.length === 0) return rows;

      return rows.filter((row) =>
        searchFields.some((field) => {
          const val = row[field];
          if (typeof val === "string") {
            return val.toLowerCase().includes(clean);
          }
          if (Array.isArray(val)) {
            return val.some(
              (item) =>
                typeof item === "string" && item.toLowerCase().includes(clean),
            );
          }
          return false;
        }),
      );
    },

    async filterByDate(
      date: string,
      viewerProfileId?: ProfileId,
    ): Promise<T[]> {
      const rows = await listVisible(viewerProfileId);
      return rows.filter((row) => {
        const val = row[dateField];
        return typeof val === "string" && val.slice(0, 10) === date.slice(0, 10);
      });
    },

    async filterByDateRange(
      startDate: string,
      endDate: string,
      viewerProfileId?: ProfileId,
    ): Promise<T[]> {
      const rows = await listVisible(viewerProfileId);
      return rows.filter((row) => {
        const val = row[dateField];
        if (typeof val !== "string") return false;
        const day = val.slice(0, 10);
        return day >= startDate.slice(0, 10) && day <= endDate.slice(0, 10);
      });
    },

    async filterByProfile(
      targetProfileId: ProfileId,
      viewerProfileId?: ProfileId,
    ): Promise<T[]> {
      const rows = await listVisible(viewerProfileId);
      return rows.filter((row) => row.createdBy === targetProfileId);
    },

    async filterByCategory(
      category: string,
      viewerProfileId?: ProfileId,
    ): Promise<T[]> {
      const clean = category.trim().toLowerCase();
      const rows = await listVisible(viewerProfileId);
      return rows.filter((row) => {
        const val = row[categoryField];
        return typeof val === "string" && val.toLowerCase() === clean;
      });
    },
  };
}
