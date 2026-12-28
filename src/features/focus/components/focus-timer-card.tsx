"use client";

import { useState } from "react";
import {
  Lock,
  Pause,
  Play,
  Square,
  Timer,
  Trash2,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  FOCUS_ACTIVITY_TYPES,
  formatSecondsToHhMmSs,
  formatSessionClockTime,
  parseSessionTags,
  resolveActivityType,
  resolveSessionStatus,
} from "@/features/focus/logic";
import { useLiveElapsedSeconds } from "@/features/focus/use-live-elapsed";
import { sessionsRepository } from "@/lib/database/repositories/sessions.repository";
import type {
  FocusActivityType,
  FocusSessionRecord,
  ProfileId,
  RecordVisibility,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";

interface FocusTimerCardProps {
  activeSession: FocusSessionRecord | null;
  activeProfileId: ProfileId;
  femaleName: string;
  maleName: string;
}

const EXAMPLE_SUBJECTS = [
  "Java Programming",
  "Data Structures",
  "Cybersecurity",
  "Blockchain Development",
  "Reading a book",
  "Bible Study",
  "Assignment preparation",
  "Research work",
] as const;

export function FocusTimerCard({
  activeSession,
  activeProfileId,
  femaleName,
  maleName,
}: FocusTimerCardProps) {
  const [activityType, setActivityType] = useState<FocusActivityType>("Study");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [notes, setNotes] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(activeProfileId);
  const [visibility, setVisibility] = useState<RecordVisibility>("shared");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const elapsedSeconds = useLiveElapsedSeconds(activeSession);
  const activeStatus = activeSession
    ? resolveSessionStatus(activeSession)
    : null;

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await sessionsRepository.startFocusSession(
        {
          title: title.trim() || subject.trim() || `${activityType} Session`,
          subject: subject.trim() || title.trim() || activityType,
          activityType,
          notes: notes.trim() || undefined,
          tags: parseSessionTags(tagsInput),
          assignedTo,
        },
        { profileId: activeProfileId, visibility },
      );
      setTitle("");
      setSubject("");
      setNotes("");
      setTagsInput("");
      setConfirmCancel(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start focus session.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handlePause() {
    if (!activeSession) return;
    setBusy(true);
    setError(null);
    try {
      await sessionsRepository.pauseFocusSession(
        activeSession.id,
        new Date().toISOString(),
        activeProfileId,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not pause session.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResume() {
    if (!activeSession) return;
    setBusy(true);
    setError(null);
    try {
      await sessionsRepository.resumeFocusSession(
        activeSession.id,
        new Date().toISOString(),
        activeProfileId,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resume session.");
    } finally {
      setBusy(false);
    }
  }

  async function handleStopAndSave() {
    if (!activeSession) return;
    setBusy(true);
    setError(null);
    try {
      await sessionsRepository.stopAndSaveFocusSession(
        activeSession.id,
        new Date().toISOString(),
        activeProfileId,
      );
      setConfirmCancel(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save session.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!activeSession) return;
    setBusy(true);
    setError(null);
    try {
      await sessionsRepository.cancelFocusSession(activeSession.id);
      setConfirmCancel(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel session.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-5 p-5 sm:p-6">
        {/* Top Timer Display Banner */}
        <div
          className={cn(
            "flex flex-col items-center justify-between gap-4 rounded-3xl border border-border/60 p-5 text-center sm:flex-row sm:text-left",
            activeStatus === "running"
              ? "bg-pastel-mint/65 dark:bg-muted/45"
              : activeStatus === "paused"
                ? "bg-pastel-peach/65 dark:bg-muted/45"
                : "bg-pastel-lavender/45 dark:bg-muted/35",
          )}
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <Badge className="rounded-full bg-white/80 text-xs font-semibold text-foreground dark:bg-card">
                <Timer className="mr-1.5 size-3.5" />
                {activeStatus === "running"
                  ? "Session Running"
                  : activeStatus === "paused"
                    ? "Session Paused"
                    : "Ready to Focus"}
              </Badge>
              {activeSession ? (
                <Badge className="rounded-full bg-pastel-pink text-xs font-medium text-[#5C2941]">
                  {resolveActivityType(activeSession)}
                </Badge>
              ) : null}
              {activeSession ? (
                <Badge variant="secondary" className="rounded-full text-[11px]">
                  {activeSession.createdBy === "female"
                    ? femaleName
                    : maleName}
                </Badge>
              ) : null}
            </div>

            <h2 className="font-heading text-lg font-semibold text-foreground sm:text-xl">
              {activeSession
                ? activeSession.title || activeSession.subject
                : "Configure your next study or reading session"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {activeSession
                ? `Subject: ${activeSession.subject} · Started at ${formatSessionClockTime(activeSession.startedAt)} · Timestamp-backed in IndexedDB`
                : "Timestamp-accurate timer survives browser refreshes and tab switches."}
            </p>
          </div>

          <div className="flex flex-col items-center gap-3 sm:items-end">
            <div
              data-testid="focus-timer-clock"
              className="font-mono text-4xl font-bold tracking-tight text-foreground tabular-nums sm:text-5xl"
            >
              {formatSecondsToHhMmSs(elapsedSeconds)}
            </div>

            {activeSession ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {activeStatus === "running" ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handlePause()}
                    className="h-9 rounded-full bg-pastel-peach px-4 text-xs font-semibold text-[#5C3A21] hover:bg-pastel-peach/90"
                  >
                    <Pause className="mr-1.5 size-3.5" />
                    Pause
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleResume()}
                    className="h-9 rounded-full bg-pastel-mint px-4 text-xs font-semibold text-[#1F4A3A] hover:bg-pastel-mint/90"
                  >
                    <Play className="mr-1.5 size-3.5" />
                    Resume
                  </Button>
                )}

                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleStopAndSave()}
                  className="h-9 rounded-full bg-[#393746] px-4 text-xs font-semibold text-white hover:opacity-90 dark:bg-primary dark:text-primary-foreground"
                >
                  <Square className="mr-1.5 size-3.5" />
                  Stop &amp; Save
                </Button>

                {confirmCancel ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleCancel()}
                    className="h-9 rounded-full px-3.5 text-xs"
                  >
                    Confirm Discard
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => setConfirmCancel(true)}
                    className="h-9 rounded-full px-3 text-xs text-destructive"
                  >
                    <Trash2 className="mr-1 size-3.5" />
                    Cancel
                  </Button>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {/* Setup Form (only editable when no session is currently running/paused) */}
        {!activeSession ? (
          <form onSubmit={(e) => void handleStart(e)} className="space-y-4">
            {/* Activity Type Pills */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Activity Type
              </p>
              <div className="flex flex-wrap gap-1.5">
                {FOCUS_ACTIVITY_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setActivityType(type)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                      activityType === type
                        ? "bg-[#393746] text-white shadow-xs dark:bg-primary dark:text-primary-foreground"
                        : "bg-muted/70 text-foreground hover:bg-pastel-lavender/60",
                    )}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Subject Presets */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">
                Quick Subjects (click to fill or type your own below):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_SUBJECTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setSubject(sample);
                      if (!title) setTitle(sample);
                    }}
                    className="rounded-full bg-pastel-cream px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-pastel-blue/60"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="focus-title" className="text-xs">
                  Session Title (optional)
                </Label>
                <Input
                  id="focus-title"
                  placeholder={`e.g. ${activityType} Focus Block`}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-9 rounded-xl text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="focus-subject" className="text-xs">
                  Subject / Topic (optional)
                </Label>
                <Input
                  id="focus-subject"
                  placeholder="e.g. Java Programming, Algorithms, Romans 8"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="h-9 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="focus-notes" className="text-xs">
                  Optional Notes
                </Label>
                <Input
                  id="focus-notes"
                  placeholder="What do you want to accomplish?"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="h-9 rounded-xl text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="focus-tags" className="text-xs">
                  Optional Tags (comma-separated)
                </Label>
                <Input
                  id="focus-tags"
                  placeholder="exam, deep-focus, chapter-review"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  className="h-9 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Profile:
                </span>
                {(
                  [
                    { value: "female", label: femaleName },
                    { value: "male", label: maleName },
                    { value: "both", label: "Both" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAssignedTo(opt.value)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      assignedTo === opt.value
                        ? "bg-pastel-pink text-[#5C2941] ring-1 ring-[#E2A5C0]"
                        : "bg-muted/70 text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setVisibility((v) =>
                      v === "shared" ? "private" : "shared",
                    )
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-border/70 bg-background px-3 text-xs font-medium"
                >
                  {visibility === "shared" ? (
                    <Users className="size-3.5 text-[#1F4A3A]" />
                  ) : (
                    <Lock className="size-3.5 text-[#5C2941]" />
                  )}
                  {visibility === "shared" ? "Shared" : "Private"}
                </button>
              </div>

              <Button
                type="submit"
                disabled={busy}
                className="h-10 rounded-full bg-[#393746] px-6 text-xs font-semibold text-white shadow-xs hover:opacity-90 dark:bg-primary dark:text-primary-foreground"
              >
                <Play className="mr-1.5 size-4" />
                Start Focus Session
              </Button>
            </div>
          </form>
        ) : null}

        {error ? (
          <p className="rounded-2xl bg-pastel-pink/75 px-3.5 py-2 text-xs font-medium text-[#6B2532]">
            {error}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
