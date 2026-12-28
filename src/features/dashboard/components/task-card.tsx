"use client";

import Link from "next/link";
import { Check, CheckSquare, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { tasksRepository } from "@/lib/database/repositories/tasks.repository";
import type { ProfileId, TaskRecord } from "@/lib/database/schema";
import { cn } from "@/lib/utils";

interface TaskCardProps {
  tasks: TaskRecord[];
  activeProfileId: ProfileId;
  onOpenAddTask: () => void;
}

const PRIORITY_STYLES = {
  urgent: "bg-[#F4C4CF] text-[#6B1D2F]",
  high: "bg-pastel-pink text-[#6B2532]",
  medium: "bg-pastel-peach text-[#543824]",
  low: "bg-pastel-mint text-[#244A3A]",
} as const;

export function TaskCard({
  tasks,
  activeProfileId,
  onOpenAddTask,
}: TaskCardProps) {
  async function handleToggle(taskId: string) {
    await tasksRepository.toggleTaskComplete(taskId, activeProfileId);
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm dark:bg-card/90">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Today's To-Do List"
          subtitle="Click a task to mark it complete."
          icon={<CheckSquare className="size-4" />}
          accentClassName="bg-pastel-pink text-[#4D2D3D]"
          action={
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={onOpenAddTask}
                className="h-8 rounded-xl bg-primary px-3 text-xs text-primary-foreground"
              >
                <Plus className="mr-1 size-3.5" />
                Add
              </Button>
              <Link
                href="/tasks"
                className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
              >
                View all
              </Link>
            </div>
          }
        />

        {tasks.length === 0 ? (
          <EmptyState
            icon={<CheckSquare className="size-5" />}
            accentClassName="bg-pastel-pink text-[#4D2D3D]"
            title="No tasks saved for today"
            description="Add a shared or personal task to begin tracking your daily plan."
            action={
              <Button
                type="button"
                size="sm"
                onClick={onOpenAddTask}
                className="rounded-xl bg-primary text-primary-foreground"
              >
                <Plus className="mr-1.5 size-3.5" />
                Add first task
              </Button>
            }
          />
        ) : (
          <ul className="space-y-2.5">
            {tasks.slice(0, 6).map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-pastel-cream/65 p-3 transition-colors hover:bg-white dark:bg-muted/20"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleToggle(task.id)}
                    aria-label={
                      task.completed
                        ? `Mark "${task.title}" incomplete`
                        : `Mark "${task.title}" complete`
                    }
                    className={cn(
                      "inline-flex size-6 shrink-0 items-center justify-center rounded-lg border transition-colors",
                      task.completed
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-white hover:border-primary dark:bg-card",
                    )}
                  >
                    {task.completed ? <Check className="size-3.5" /> : null}
                  </button>

                  <div className="min-w-0">
                    <p
                      className={cn(
                        "truncate text-sm font-medium",
                        task.completed
                          ? "text-muted-foreground line-through"
                          : "text-foreground",
                      )}
                    >
                      {task.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Assigned:{" "}
                      <span className="capitalize">{task.assignedTo}</span>
                      {task.dueDate ? ` · Due ${task.dueDate}` : ""}
                    </p>
                  </div>
                </div>

                <Badge
                  className={cn(
                    "shrink-0 rounded-full capitalize",
                    PRIORITY_STYLES[task.priority],
                  )}
                >
                  {task.priority}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
