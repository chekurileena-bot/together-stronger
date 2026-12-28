import {
  computeGoalProgressPercent,
  updateMilestonesForProgress,
} from "../../../features/goals/logic.ts";
import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  AchievementRecord,
  EarningRecord,
  ExpenseRecord,
  GoalProgressRecord,
  GoalRecord,
  ProfileId,
} from "../schema.ts";
import {
  createDomainRepository,
  generateRecordId,
  readStoredActiveProfileId,
} from "./base.repository.ts";

export function createGoalsRepository(
  dbProvider: () => TogetherStrongerDb = getDatabase,
) {
  const goals = createDomainRepository<GoalRecord>(
    {
      selectTable: (db) => db.goals,
      searchFields: ["title", "description", "category", "month", "unit"],
      dateField: "month",
    },
    dbProvider,
  );

  const goalProgress = createDomainRepository<GoalProgressRecord>(
    {
      selectTable: (db) => db.goalProgress,
      searchFields: ["note"],
      dateField: "date",
    },
    dbProvider,
  );

  const earnings = createDomainRepository<EarningRecord>(
    {
      selectTable: (db) => db.earnings,
      searchFields: ["source", "category", "notes"],
      dateField: "date",
    },
    dbProvider,
  );

  const expenses = createDomainRepository<ExpenseRecord>(
    {
      selectTable: (db) => db.expenses,
      searchFields: ["description", "category"],
      dateField: "date",
    },
    dbProvider,
  );

  async function applyProgressValue(
    goalId: string,
    computeNextValue: (current: number) => number,
    date: string,
    note?: string,
    profileId: ProfileId = readStoredActiveProfileId(),
  ): Promise<{ goal: GoalRecord; progress: GoalProgressRecord }> {
    const db = dbProvider();
    return db.transaction(
      "rw",
      db.goals,
      db.goalProgress,
      db.achievements,
      async () => {
        const goal = await db.goals.get(goalId);
        if (!goal) {
          throw new Error("Goal not found.");
        }

        const now = new Date().toISOString();
        const previousValue = goal.currentValue;
        const nextCurrent = Math.max(0, computeNextValue(previousValue));
        const deltaValue = nextCurrent - previousValue;

        const progress: GoalProgressRecord = {
          id: generateRecordId(),
          goalId,
          date,
          deltaValue,
          previousValue,
          newValue: nextCurrent,
          note: note?.trim() || undefined,
          createdAt: now,
          updatedAt: now,
          createdBy: profileId,
          updatedBy: profileId,
          visibility: goal.visibility,
          syncStatus: "local",
        };
        await db.goalProgress.add(progress);

        const pct = computeGoalProgressPercent(
          nextCurrent,
          goal.targetValue,
          goal.trackingMode ?? "numeric",
        );
        const completed = pct >= 100;
        const milestones = updateMilestonesForProgress(
          goal.milestones ?? [],
          nextCurrent,
          now,
        );

        const updatedGoal: GoalRecord = {
          ...goal,
          currentValue: nextCurrent,
          progressPercent: pct,
          completed,
          completedAt: completed ? (goal.completedAt ?? now) : null,
          milestones,
          updatedAt: now,
          updatedBy: profileId,
          syncStatus: "local",
        };
        await db.goals.put(updatedGoal);

        // Unlock a monthly goal achievement when reaching 100%
        if (completed) {
          const achievementCode = `GOAL_${goal.id}`;
          const existingBadge = await db.achievements
            .where("code")
            .equals(achievementCode)
            .first();

          if (!existingBadge) {
            const achievement: AchievementRecord = {
              id: generateRecordId(),
              code: achievementCode,
              category: goal.category,
              title: `Goal Completed: ${goal.title}`,
              description: `Reached ${pct}% of target (${goal.targetValue} ${goal.unit}) for ${goal.month}.`,
              unlockedAt: now,
              createdAt: now,
              updatedAt: now,
              createdBy: profileId,
              updatedBy: profileId,
              visibility: goal.visibility,
              syncStatus: "local",
            };
            await db.achievements.add(achievement);
          }
        }

        return { goal: updatedGoal, progress };
      },
    );
  }

  return {
    goals,
    goalProgress,
    earnings,
    expenses,

    /**
     * Atomically adds a delta to goal progress and recalculates percentage, milestones, and achievements.
     */
    async recordGoalProgress(
      goalId: string,
      deltaValue: number,
      date: string,
      note?: string,
      profileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<{ goal: GoalRecord; progress: GoalProgressRecord }> {
      return applyProgressValue(
        goalId,
        (current) => current + deltaValue,
        date,
        note,
        profileId,
      );
    },

    /**
     * Atomically sets goal progress to a specific value and logs the change in history.
     */
    async setGoalProgressValue(
      goalId: string,
      newValue: number,
      date: string,
      note?: string,
      profileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<{ goal: GoalRecord; progress: GoalProgressRecord }> {
      return applyProgressValue(goalId, () => newValue, date, note, profileId);
    },

    async deleteGoalWithProgress(goalId: string): Promise<void> {
      const db = dbProvider();
      await db.transaction("rw", db.goals, db.goalProgress, async () => {
        await db.goalProgress.where("goalId").equals(goalId).delete();
        await db.goals.delete(goalId);
      });
    },
  };
}

export const goalsRepository = createGoalsRepository();
