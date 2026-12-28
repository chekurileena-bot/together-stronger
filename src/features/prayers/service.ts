import {
  createEntityRepository,
  getLocalDb,
  type TogetherStrongerDatabase,
} from "@/lib/storage/database";
import { getActiveProfileId } from "@/lib/storage/local-storage";
import type {
  LocalProfileId,
  PrayerRequestRecord,
} from "@/lib/storage/storage-types";

export const prayerRequestsRepository =
  createEntityRepository<PrayerRequestRecord>((db) => db.prayerRequests);

export async function markPrayerAnswered(
  prayerId: string,
  answeredNote?: string,
  profileId: LocalProfileId = getActiveProfileId(),
  db: TogetherStrongerDatabase = getLocalDb(),
): Promise<PrayerRequestRecord> {
  const repo = createEntityRepository<PrayerRequestRecord>(
    (d) => d.prayerRequests,
    () => db,
  );
  return repo.update(
    prayerId,
    {
      answered: true,
      answeredAt: new Date().toISOString(),
      answeredNote: answeredNote?.trim() || undefined,
    },
    profileId,
  );
}
