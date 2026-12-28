"use client";

import { useState } from "react";
import { CheckCircle2, Clock, Save, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { goalsRepository } from "@/lib/database/repositories/goals.repository";
import type {
  AchievementRecord,
  GoalRecord,
  ProfileId,
} from "@/lib/database/schema";
import { computeMonthlyGoalReview } from "../logic";

interface MonthlyGoalReviewProps {
  monthIso: string;
  goals: GoalRecord[];
  achievements: AchievementRecord[];
  activeProfileId: ProfileId;
}

export function MonthlyGoalReview({
  monthIso,
  goals,
  achievements,
  activeProfileId,
}: MonthlyGoalReviewProps) {
  const review = computeMonthlyGoalReview(goals, achievements, monthIso);
  const [draftReflections, setDraftReflections] = useState<
    Record<string, string>
  >({});
  const [savedId, setSavedId] = useState<string | null>(null);

  async function handleSaveReflection(goal: GoalRecord) {
    const text = draftReflections[goal.id] ?? goal.reflection ?? "";
    await goalsRepository.goals.update(
      goal.id,
      { reflection: text.trim() || undefined },
      activeProfileId,
    );
    setSavedId(goal.id);
    setTimeout(() => setSavedId(null), 2000);
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <Card className="rounded-3xl border border-border/70 bg-white/85 dark:bg-card/90">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Month</p>
            <p className="mt-1 font-mono text-lg font-semibold">{monthIso}</p>
          </CardContent>
        </Card>
        <Card className="rounded-3xl border border-border/70 bg-pastel-mint/45">
          <CardContent className="p-4">
            <p className="text-xs text-[#244A3A]">Completed goals</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#244A3A]">
              {review.completedGoals.length}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-3xl border border-border/70 bg-pastel-peach/50">
          <CardContent className="p-4">
            <p className="text-xs text-[#543824]">Incomplete goals</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#543824]">
              {review.incompleteGoals.length}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-3xl border border-border/70 bg-pastel-lavender/50">
          <CardContent className="p-4">
            <p className="text-xs text-[#3B3054]">Avg. progress</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#3B3054]">
              {review.averageProgressPercent}%
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="rounded-3xl border border-border/70 bg-white/85 dark:bg-card/90">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <CheckCircle2 className="size-4 text-[#244A3A]" />
              Completed Goals ({review.completedGoals.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {review.completedGoals.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No completed goals recorded for {monthIso} yet.
              </p>
            ) : (
              review.completedGoals.map((goal) => (
                <div
                  key={goal.id}
                  className="space-y-2 rounded-2xl border border-border/60 bg-pastel-mint/30 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{goal.title}</span>
                    <Badge className="rounded-full bg-pastel-mint text-[#244A3A]">
                      {goal.progressPercent}%
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={
                        draftReflections[goal.id] ?? goal.reflection ?? ""
                      }
                      onChange={(e) =>
                        setDraftReflections((prev) => ({
                          ...prev,
                          [goal.id]: e.target.value,
                        }))
                      }
                      placeholder="Add monthly reflection..."
                      className="h-8 flex-1 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleSaveReflection(goal)}
                      className="h-8 rounded-xl px-2.5 text-xs"
                    >
                      <Save className="mr-1 size-3" />
                      {savedId === goal.id ? "Saved" : "Save"}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-border/70 bg-white/85 dark:bg-card/90">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Clock className="size-4 text-[#543824]" />
              Incomplete Goals ({review.incompleteGoals.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {review.incompleteGoals.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No incomplete goals remaining for {monthIso}.
              </p>
            ) : (
              review.incompleteGoals.map((goal) => (
                <div
                  key={goal.id}
                  className="space-y-2 rounded-2xl border border-border/60 bg-pastel-peach/30 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{goal.title}</span>
                    <Badge className="rounded-full bg-pastel-peach text-[#543824]">
                      {goal.progressPercent}%
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={
                        draftReflections[goal.id] ?? goal.reflection ?? ""
                      }
                      onChange={(e) =>
                        setDraftReflections((prev) => ({
                          ...prev,
                          [goal.id]: e.target.value,
                        }))
                      }
                      placeholder="What did we learn or adjust for next month?"
                      className="h-8 flex-1 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-card"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleSaveReflection(goal)}
                      className="h-8 rounded-xl px-2.5 text-xs"
                    >
                      <Save className="mr-1 size-3" />
                      {savedId === goal.id ? "Saved" : "Save"}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-3xl border border-border/70 bg-white/85 dark:bg-card/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Trophy className="size-4 text-primary" />
            Achievements Unlocked ({review.achievements.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {review.achievements.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Complete a monthly goal (100%) to unlock an achievement milestone.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {review.achievements.map((ach) => (
                <div
                  key={ach.id}
                  className="rounded-2xl border border-border/60 bg-pastel-lavender/45 p-3 text-xs"
                >
                  <p className="font-semibold text-[#3B3054]">{ach.title}</p>
                  <p className="mt-0.5 text-muted-foreground">
                    {ach.description}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
