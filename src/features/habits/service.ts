import {
  createEntityRepository,
  getLocalDb,
  type TogetherStrongerDatabase,
} from "@/lib/storage/database";
import { getActiveProfileId } from "@/lib/storage/local-storage";
import type {
  HabitCompletionRecord,
  HabitRecord,
  LocalProfileId,
} from "@/lib/storage/storage-types";

export const habitsRepository = createEntityRepository<HabitRecord>(
  (db) => db.habits,
);

export const habitCompletionsRepository =
  createEntityRepository<HabitCompletionRecord>((db) => db.habitCompletions);

export async function toggleHabitCompletionForDate(
  habitId: string,
  completedDate: string,
  profileId: LocalProfileId = getActiveProfileId(),
  db: TogetherStrongerDatabase = getLocalDb(),
): Promise<{ completed: boolean; record?: HabitCompletionRecord }> {
  const existing = await db.habitCompletions
    .where("[habitId+completedDate]")
    .equals([habitId, completedDate])
    .filter((item) => item.createdBy === profileId)
    .first();

  if (existing) {
    await db.habitCompletions.delete(existing.id);
    return { completed: false };
  }

  const repo = createEntityRepository<HabitCompletionRecord>(
    (d) => d.habitCompletions,
    () => db,
  );
  const record = await repo.create(
    {
      habitId,
      completedDate,
    },
    profileId,
  );
  return { completed: true, record };
}
