import {
  createEntityRepository,
  getLocalDb,
  type TogetherStrongerDatabase,
} from "@/lib/storage/database";
import { getActiveProfileId } from "@/lib/storage/local-storage";
import type {
  AssignmentRecord,
  LocalProfileId,
  StudySessionRecord,
  TaskRecord,
} from "@/lib/storage/storage-types";

export const tasksRepository = createEntityRepository<TaskRecord>(
  (db) => db.tasks,
);

export const assignmentsRepository = createEntityRepository<AssignmentRecord>(
  (db) => db.assignments,
);

export const studySessionsRepository =
  createEntityRepository<StudySessionRecord>((db) => db.studySessions);

export async function toggleTaskCompleted(
  taskId: string,
  profileId: LocalProfileId = getActiveProfileId(),
  db: TogetherStrongerDatabase = getLocalDb(),
): Promise<TaskRecord> {
  const repo = createEntityRepository<TaskRecord>(
    (d) => d.tasks,
    () => db,
  );
  const existing = await repo.getById(taskId);
  if (!existing) {
    throw new Error("Task not found.");
  }

  const nextCompleted = !existing.completed;
  return repo.update(
    taskId,
    {
      completed: nextCompleted,
      completedAt: nextCompleted ? new Date().toISOString() : null,
    },
    profileId,
  );
}
