"use client";

import { useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  Eye,
  History,
  Lock,
  Pencil,
  Search,
  Tag,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  computeSessionElapsedSeconds,
  filterCompletedFocusSessions,
  FOCUS_ACTIVITY_TYPES,
  formatDurationReadable,
  formatSecondsToHhMmSs,
  formatSessionClockTime,
  parseSessionTags,
  resolveActivityType,
  type FocusProfileScope,
} from "@/features/focus/logic";
import { sessionsRepository } from "@/lib/database/repositories/sessions.repository";
import type {
  FocusActivityType,
  FocusSessionRecord,
  ProfileId,
  RecordVisibility,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";

interface SessionHistoryCardProps {
  sessions: FocusSessionRecord[];
  todayIso: string;
  activeProfileId: ProfileId;
  femaleName: string;
  maleName: string;
}

export function SessionHistoryCard({
  sessions,
  todayIso,
  activeProfileId,
  femaleName,
  maleName,
}: SessionHistoryCardProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [activityFilter, setActivityFilter] = useState<"All" | FocusActivityType>("All");
  const [profileScope, setProfileScope] = useState<FocusProfileScope>("all");

  const [editingSession, setEditingSession] =
    useState<FocusSessionRecord | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubject, setEditSubject] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editTags, setEditTags] = useState("");
  const [editVisibility, setEditVisibility] =
    useState<RecordVisibility>("shared");

  const [detailSession, setDetailSession] =
    useState<FocusSessionRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      filterCompletedFocusSessions(
        sessions,
        {
          query: searchQuery,
          date: dateFilter,
          activityType: activityFilter,
          profileScope,
        },
        activeProfileId,
      ),
    [sessions, searchQuery, dateFilter, activityFilter, profileScope, activeProfileId],
  );

  function openEdit(session: FocusSessionRecord) {
    setEditingSession(session);
    setEditTitle(session.title ?? session.subject);
    setEditSubject(session.subject);
    setEditNotes(session.notes ?? "");
    setEditTags((session.tags ?? []).join(", "));
    setEditVisibility(session.visibility);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSession) return;
    await sessionsRepository.updateFocusSessionMetadata(
      editingSession.id,
      {
        title: editTitle,
        subject: editSubject,
        notes: editNotes,
        tags: parseSessionTags(editTags),
        visibility: editVisibility,
      },
      activeProfileId,
    );
    setEditingSession(null);
  }

  async function handleDelete(id: string) {
    await sessionsRepository.focusSessions.delete(id);
    setConfirmDeleteId(null);
    if (detailSession?.id === id) setDetailSession(null);
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Study Session History"
          subtitle="Completed focus & reading sessions with actual recorded timestamps (duration is read-only)"
          icon={<History className="size-4" />}
          accentClassName="bg-pastel-mint text-[#1F4A3A]"
          action={
            <Badge className="rounded-full bg-pastel-cream text-xs font-semibold text-foreground">
              {filtered.length} session(s)
            </Badge>
          }
        />

        {/* Filters */}
        <div className="space-y-2.5 rounded-2xl bg-pastel-cream/65 p-3.5 dark:bg-muted/35">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-48 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search title, subject, notes or tags..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 rounded-full bg-background pl-8 text-xs"
              />
            </div>

            <Button
              type="button"
              variant={dateFilter === todayIso ? "default" : "outline"}
              size="sm"
              onClick={() => setDateFilter(todayIso)}
              className="h-8 rounded-full text-xs"
            >
              Today
            </Button>
            <Button
              type="button"
              variant={dateFilter === "" ? "default" : "outline"}
              size="sm"
              onClick={() => setDateFilter("")}
              className="h-8 rounded-full text-xs"
            >
              All Dates
            </Button>
            <Input
              type="date"
              aria-label="Filter sessions by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-8 w-auto rounded-full bg-background text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(["All", ...FOCUS_ACTIVITY_TYPES] as const).map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => setActivityFilter(act)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                    activityFilter === act
                      ? "bg-[#393746] text-white dark:bg-primary dark:text-primary-foreground"
                      : "bg-background/80 text-foreground",
                  )}
                >
                  {act}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { value: "all", label: "All Profiles" },
                  { value: "female", label: femaleName },
                  { value: "male", label: maleName },
                  { value: "shared", label: "Shared" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setProfileScope(opt.value)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                    profileScope === opt.value
                      ? "bg-pastel-pink text-[#5C2941] ring-1 ring-[#E2A5C0]"
                      : "bg-background/80 text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Inline Edit Metadata Drawer (Preserves Recorded Duration Read-Only) */}
        {editingSession ? (
          <form
            onSubmit={(e) => void handleSaveEdit(e)}
            className="space-y-3 rounded-2xl border border-border bg-pastel-lavender/35 p-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground">
                Edit Session Details (Recorded Duration{" "}
                {formatSecondsToHhMmSs(computeSessionElapsedSeconds(editingSession))}{" "}
                Preserved)
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditingSession(null)}
                className="h-7 rounded-full text-xs"
              >
                Cancel
              </Button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="edit-session-title" className="text-xs">
                  Title
                </Label>
                <Input
                  id="edit-session-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="h-8 rounded-xl bg-background text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="edit-session-subject" className="text-xs">
                  Subject
                </Label>
                <Input
                  id="edit-session-subject"
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="h-8 rounded-xl bg-background text-xs"
                />
              </div>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Input
                placeholder="Notes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="h-8 rounded-xl bg-background text-xs"
              />
              <Input
                placeholder="Tags (comma-separated)"
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                className="h-8 rounded-xl bg-background text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setEditVisibility((v) =>
                    v === "shared" ? "private" : "shared",
                  )
                }
                className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-background px-3 text-xs font-medium"
              >
                {editVisibility === "shared" ? (
                  <Users className="size-3.5 text-[#1F4A3A]" />
                ) : (
                  <Lock className="size-3.5 text-[#5C2941]" />
                )}
                {editVisibility === "shared" ? "Shared" : "Private"}
              </button>
              <Button type="submit" size="sm" className="h-8 rounded-full text-xs">
                Save Details
              </Button>
            </div>
          </form>
        ) : null}

        {/* History List */}
        {filtered.length === 0 ? (
          <EmptyState
            icon={<History className="size-5" />}
            accentClassName="bg-pastel-lavender text-[#3B3054]"
            title="No completed focus sessions yet"
            description="Start a session above (or from the Bible Reader) and click Stop & Save to build your study history."
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((s) => {
              const secs = computeSessionElapsedSeconds(s);
              const act = resolveActivityType(s);
              return (
                <div
                  key={s.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-border/60 bg-background/85 p-3.5 text-xs sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className="rounded-full bg-pastel-blue text-[10px] font-semibold text-[#224568]">
                        {act}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Calendar className="size-3" />
                        {s.date.slice(0, 10)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock className="size-3" />
                        {formatSessionClockTime(s.startedAt)} →{" "}
                        {formatSessionClockTime(s.endedAt)}
                      </span>
                      <Badge
                        variant="secondary"
                        className="rounded-full text-[10px]"
                      >
                        {s.createdBy === "female" ? femaleName : maleName} ·{" "}
                        {s.visibility}
                      </Badge>
                    </div>
                    <p className="truncate text-sm font-semibold text-foreground">
                      {s.title || s.subject}{" "}
                      {s.title && s.subject && s.title !== s.subject ? (
                        <span className="text-xs font-normal text-muted-foreground">
                          ({s.subject})
                        </span>
                      ) : null}
                    </p>
                    {s.notes ? (
                      <p className="line-clamp-1 text-muted-foreground">
                        {s.notes}
                      </p>
                    ) : null}
                    {s.tags && s.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {s.tags.map((t) => (
                          <span
                            key={t}
                            className="inline-flex items-center gap-0.5 rounded-full bg-pastel-cream px-2 py-0.5 text-[10px] text-muted-foreground"
                          >
                            <Tag className="size-2.5" />
                            {t}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                    <div className="rounded-2xl bg-pastel-mint/55 px-3 py-1.5 text-right dark:bg-muted/40">
                      <p className="font-mono text-xs font-bold text-foreground">
                        {formatSecondsToHhMmSs(secs)}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatDurationReadable(secs)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`View ${s.title || s.subject}`}
                        onClick={() => setDetailSession(s)}
                        className="size-8 rounded-full"
                      >
                        <Eye className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${s.title || s.subject}`}
                        onClick={() => openEdit(s)}
                        className="size-8 rounded-full"
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      {confirmDeleteId === s.id ? (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => void handleDelete(s.id)}
                          className="h-7 rounded-full px-2.5 text-[11px]"
                        >
                          Confirm
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${s.title || s.subject}`}
                          onClick={() => setConfirmDeleteId(s.id)}
                          className="size-8 rounded-full text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Session Details Dialog */}
        {detailSession ? (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
            onClick={() => setDetailSession(null)}
          >
            <div
              className="w-full max-w-md space-y-3 rounded-3xl border border-border bg-card p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge className="rounded-full bg-pastel-blue text-xs text-[#224568]">
                    {resolveActivityType(detailSession)}
                  </Badge>
                  <h3 className="mt-1 font-heading text-lg font-bold">
                    {detailSession.title || detailSession.subject}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailSession(null)}
                  aria-label="Close session details"
                  className="inline-flex size-8 items-center justify-center rounded-full bg-muted"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="space-y-1.5 rounded-2xl bg-pastel-cream/70 p-3 text-xs dark:bg-muted/40">
                <p>
                  <strong>Subject:</strong> {detailSession.subject}
                </p>
                <p>
                  <strong>Date:</strong> {detailSession.date.slice(0, 10)} (
                  {formatSessionClockTime(detailSession.startedAt)} →{" "}
                  {formatSessionClockTime(detailSession.endedAt)})
                </p>
                <p>
                  <strong>Recorded Duration:</strong>{" "}
                  {formatSecondsToHhMmSs(
                    computeSessionElapsedSeconds(detailSession),
                  )}{" "}
                  (
                  {formatDurationReadable(
                    computeSessionElapsedSeconds(detailSession),
                  )}
                  )
                </p>
                <p>
                  <strong>Profile:</strong>{" "}
                  {detailSession.createdBy === "female"
                    ? femaleName
                    : maleName}{" "}
                  ({detailSession.visibility})
                </p>
              </div>
              {detailSession.notes ? (
                <p className="text-xs text-muted-foreground">
                  {detailSession.notes}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
