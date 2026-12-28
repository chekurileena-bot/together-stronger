import type {
  AchievementRecord,
  GoalCategory,
  GoalMilestone,
  GoalRecord,
} from "../../lib/database/schema.ts";

export const GOAL_CATEGORIES: GoalCategory[] = [
  "Spiritual",
  "Academic",
  "Physical",
  "Financial",
  "Personal",
  "Relationship",
  "Other",
];

export function computeGoalProgressPercent(
  currentValue: number,
  targetValue: number,
  trackingMode: "numeric" | "percentage",
): number {
  if (trackingMode === "percentage") {
    return Math.min(100, Math.max(0, Math.round(currentValue)));
  }
  if (targetValue <= 0) return 0;
  return Math.min(
    100,
    Math.max(0, Math.round((currentValue / targetValue) * 100)),
  );
}

export function updateMilestonesForProgress(
  milestones: GoalMilestone[],
  currentValue: number,
  nowIso = new Date().toISOString(),
): GoalMilestone[] {
  return milestones.map((m) => {
    const reached = currentValue >= m.targetValue;
    return {
      ...m,
      reached,
      reachedAt: reached ? (m.reachedAt ?? nowIso) : null,
    };
  });
}

export interface MonthlyGoalReviewSummary {
  month: string;
  totalGoals: number;
  completedGoals: GoalRecord[];
  incompleteGoals: GoalRecord[];
  averageProgressPercent: number;
  achievements: AchievementRecord[];
}

export function computeMonthlyGoalReview(
  goals: GoalRecord[],
  achievements: AchievementRecord[],
  monthIso: string,
): MonthlyGoalReviewSummary {
  const monthGoals = goals.filter((g) => g.month === monthIso);
  const completedGoals = monthGoals.filter((g) => g.completed);
  const incompleteGoals = monthGoals.filter((g) => !g.completed);

  const averageProgressPercent =
    monthGoals.length > 0
      ? Math.round(
          monthGoals.reduce((sum, g) => sum + g.progressPercent, 0) /
            monthGoals.length,
        )
      : 0;

  const monthAchievements = achievements.filter((a) =>
    a.unlockedAt.startsWith(monthIso),
  );

  return {
    month: monthIso,
    totalGoals: monthGoals.length,
    completedGoals,
    incompleteGoals,
    averageProgressPercent,
    achievements: monthAchievements,
  };
}
