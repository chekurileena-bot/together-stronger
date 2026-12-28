import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import { buildDefaultProfiles } from "../migrations.ts";
import type { ProfileId, ProfileRecord } from "../schema.ts";
import {
  readStoredActiveProfileId,
  writeStoredActiveProfileId,
} from "./base.repository.ts";

export function createProfilesRepository(
  dbProvider: () => TogetherStrongerDb = getDatabase,
) {
  return {
    async ensureDefaultProfiles(): Promise<ProfileRecord[]> {
      const db = dbProvider();
      const existing = await db.profiles.toArray();
      if (existing.length >= 2) {
        return existing;
      }

      const defaults = buildDefaultProfiles();
      await db.transaction("rw", db.profiles, async () => {
        for (const profile of defaults) {
          const found = await db.profiles.get(profile.id);
          if (!found) {
            await db.profiles.put(profile);
          }
        }
      });

      return db.profiles.toArray();
    },

    async listProfiles(): Promise<ProfileRecord[]> {
      await this.ensureDefaultProfiles();
      return dbProvider().profiles.toArray();
    },

    async getProfile(id: ProfileId): Promise<ProfileRecord | undefined> {
      await this.ensureDefaultProfiles();
      return dbProvider().profiles.get(id);
    },

    async getActiveProfile(): Promise<ProfileRecord> {
      const activeId = readStoredActiveProfileId();
      const profile = await this.getProfile(activeId);
      if (profile) return profile;
      const defaults = buildDefaultProfiles();
      return defaults.find((p) => p.id === activeId) ?? defaults[0];
    },

    getActiveProfileId(): ProfileId {
      return readStoredActiveProfileId();
    },

    async switchActiveProfile(id: ProfileId): Promise<ProfileRecord> {
      writeStoredActiveProfileId(id);
      const profile = await this.getProfile(id);
      if (!profile) {
        throw new Error(`Profile "${id}" could not be loaded.`);
      }
      return profile;
    },

    async updateProfile(
      id: ProfileId,
      patch: Partial<Pick<ProfileRecord, "displayName" | "bio" | "avatarUrl">>,
    ): Promise<ProfileRecord> {
      const db = dbProvider();
      await this.ensureDefaultProfiles();
      const existing = await db.profiles.get(id);
      if (!existing) {
        throw new Error(`Profile "${id}" not found.`);
      }

      const cleanName =
        patch.displayName !== undefined
          ? patch.displayName.trim()
          : existing.displayName;
      if (cleanName.length < 1 || cleanName.length > 60) {
        throw new Error("Profile name must be between 1 and 60 characters.");
      }

      const updated: ProfileRecord = {
        ...existing,
        ...patch,
        displayName: cleanName,
        updatedAt: new Date().toISOString(),
      };
      await db.profiles.put(updated);
      return updated;
    },
  };
}

export const profilesRepository = createProfilesRepository();
