"use client";

import { useState, useSyncExternalStore } from "react";
import {
  BookOpenText,
  CalendarDays,
  Clock,
  Link2,
  Lock,
  Pencil,
  Plus,
  Tag,
  Trash2,
} from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import type {
  BibleNoteRecord,
  ProfileId,
  SavedVerseRecord,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import { BIBLE_NOTE_CATEGORIES, getBibleLocalDateIso } from "../bible-books";
import { filterBibleNotes, getRecentBibleNotes } from "../notes-logic";
import { isBibleRecordRelevantToProfile } from "../reading-logic";
import { BibleNoteDialog } from "./bible-note-dialog";
import { BibleNoteReaderDialog } from "./bible-note-reader-dialog";

const emptySubscribe = () => () => {};

export function BibleNotesWorkspace() {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;

  const clientToday = useSyncExternalStore(
    emptySubscribe,
    () => getBibleLocalDateIso(),
    () => "",
  );
  const effectiveToday = clientToday || "2026-12-24";

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [profileFilter, setProfileFilter] = useState<
    "all" | ProfileId | "both"
  >("all");
  const [linkedVerseFilter, setLinkedVerseFilter] = useState("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<BibleNoteRecord | null>(null);
  const [readingNote, setReadingNote] = useState<BibleNoteRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { data: notesData, isLoading } = useLiveQuery<BibleNoteRecord[]>(
    () => bibleRepository.bibleNotes.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const { data: savedVersesData } = useLiveQuery<SavedVerseRecord[]>(
    () => bibleRepository.savedVerses.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const verseById = new Map(savedVersesData.map((v) => [v.id, v]));

  const relevantNotes = notesData.filter((n) =>
    isBibleRecordRelevantToProfile(n, activeProfileId),
  );
  const recentNotes = getRecentBibleNotes(relevantNotes, 4);
  const filteredNotes = filterBibleNotes(relevantNotes, {
    query: searchQuery,
    category: categoryFilter,
    date: dateFilter,
    profileFilter,
    linkedVerseId: linkedVerseFilter,
  });

  async function handleDeleteNote(noteId: string) {
    await bibleRepository.bibleNotes.delete(noteId);
    setConfirmDeleteId(null);
  }

  function renderProfileLabel(assignedTo?: ProfileId | "both") {
    if (assignedTo === "female") return settings.profiles.female.displayName;
    if (assignedTo === "male") return settings.profiles.male.displayName;
    return "Both";
  }

  return (
    <PlannerShell
      selectedDate={effectiveToday}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      className="gap-6"
    >
      {/* Header */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border/70 bg-gradient-to-br from-pastel-blue/55 via-white/90 to-pastel-cream/85 p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Badge className="rounded-full bg-pastel-blue text-[#1F3A5F]">
            Faith · Bible Notes
          </Badge>
          <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
            Bible Study Notes &amp; Reflections
          </h1>
          <p className="text-sm text-muted-foreground">
            Organize sermon notes, passage reflections, questions, and insights
            linked directly to your saved verses.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setEditingNote(null);
            setDialogOpen(true);
          }}
          className="rounded-2xl bg-pastel-blue text-[#1F3A5F] hover:bg-pastel-blue/90"
        >
          <Plus className="mr-1.5 size-4" />
          New Bible Note
        </Button>
      </section>

      {/* Recently updated strip */}
      {recentNotes.length > 0 ? (
        <section aria-label="Recently updated Bible notes" className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Clock className="size-3.5" />
            Recently Updated
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentNotes.map((note) => (
              <button
                key={note.id}
                type="button"
                onClick={() => setReadingNote(note)}
                className="rounded-2xl border border-border/70 bg-white/85 p-3.5 text-left shadow-xs transition-all hover:border-primary/40 hover:bg-pastel-cream/65 dark:bg-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge className="rounded-full bg-pastel-blue/70 text-[10px] text-[#1F3A5F]">
                    {note.category}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">
                    {note.date}
                  </span>
                </div>
                <p className="mt-2 line-clamp-1 font-heading text-sm font-semibold text-foreground">
                  {note.title}
                </p>
                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                  {note.passage}
                </p>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Category & filter bar */}
      <Card className="rounded-3xl border-border/70 bg-white/85 shadow-[var(--shadow-card)] dark:bg-card">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap gap-1.5">
            {["all", ...BIBLE_NOTE_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                  categoryFilter === cat
                    ? "border-primary bg-pastel-blue text-[#1F3A5F]"
                    : "border-border bg-white/80 text-muted-foreground hover:text-foreground dark:bg-background",
                )}
              >
                {cat === "all" ? `All Categories (${relevantNotes.length})` : cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              aria-label="Filter notes by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-9 w-36 rounded-xl bg-white/90 text-xs dark:bg-background"
            />
            {dateFilter ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setDateFilter("")}
                className="rounded-xl text-xs"
              >
                Clear date
              </Button>
            ) : null}

            <select
              aria-label="Filter notes by profile"
              value={profileFilter}
              onChange={(e) =>
                setProfileFilter(e.target.value as "all" | ProfileId | "both")
              }
              className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
            >
              <option value="all">All profiles</option>
              <option value="both">Both</option>
              <option value="female">
                {settings.profiles.female.displayName}
              </option>
              <option value="male">{settings.profiles.male.displayName}</option>
            </select>

            <select
              aria-label="Filter by linked saved verse"
              value={linkedVerseFilter}
              onChange={(e) => setLinkedVerseFilter(e.target.value)}
              className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
            >
              <option value="all">All linked verses</option>
              {savedVersesData.map((v) => (
                <option key={v.id} value={v.id}>
                  Linked: {v.reference}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Notes list */}
      {isLoading ? (
        <LoadingState variant="list" />
      ) : filteredNotes.length === 0 ? (
        <EmptyState
          icon={<BookOpenText className="size-5" />}
          title="No Bible notes match your filters"
          description="Create a study note, sermon summary, or reflection tied to any Bible chapter and verse."
          action={
            <Button
              type="button"
              onClick={() => {
                setEditingNote(null);
                setDialogOpen(true);
              }}
              className="rounded-2xl bg-pastel-blue text-[#1F3A5F]"
            >
              <Plus className="mr-1.5 size-4" />
              Write First Note
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredNotes.map((note) => {
            const linkedVerse = note.linkedVerseId
              ? verseById.get(note.linkedVerseId)
              : undefined;
            const isConfirming = confirmDeleteId === note.id;

            return (
              <Card
                key={note.id}
                className="rounded-3xl border border-border/70 bg-white/90 shadow-[var(--shadow-card)] dark:bg-card"
              >
                <CardContent className="flex h-full flex-col justify-between gap-3 p-5">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge className="rounded-full bg-pastel-blue text-[#1F3A5F]">
                          {note.category}
                        </Badge>
                        {note.passage ? (
                          <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
                            {note.passage}
                          </Badge>
                        ) : null}
                        {note.visibility === "private" ? (
                          <Badge
                            variant="outline"
                            className="rounded-full bg-pastel-pink/70 text-[11px] text-[#6B2532]"
                          >
                            <Lock className="mr-1 size-3" />
                            Private
                          </Badge>
                        ) : null}
                      </div>

                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <CalendarDays className="size-3" />
                        {note.date}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setReadingNote(note)}
                      className="text-left"
                    >
                      <h3 className="font-heading text-lg font-semibold text-foreground hover:underline">
                        {note.title}
                      </h3>
                    </button>

                    <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                      {note.content}
                    </p>

                    {linkedVerse ? (
                      <div className="flex items-center gap-1.5 rounded-2xl bg-pastel-lavender/35 px-3 py-2 text-xs text-[#3B3054]">
                        <Link2 className="size-3.5 shrink-0" />
                        <span className="truncate">
                          Linked verse: {linkedVerse.reference}
                        </span>
                      </div>
                    ) : null}

                    {note.tags.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Tag className="size-3 text-muted-foreground" />
                        {note.tags.map((tag) => (
                          <Badge
                            key={tag}
                            variant="outline"
                            className="rounded-full bg-pastel-cream/70 text-[10px]"
                          >
                            #{tag}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3">
                    <Badge variant="outline" className="rounded-full text-[11px]">
                      {renderProfileLabel(note.assignedTo)}
                    </Badge>

                    <div className="flex flex-wrap items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setReadingNote(note)}
                        className="rounded-xl text-xs"
                      >
                        <BookOpenText className="mr-1 size-3.5" />
                        Read
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingNote(note);
                          setDialogOpen(true);
                        }}
                        aria-label={`Edit ${note.title}`}
                        className="rounded-xl px-2 text-xs text-muted-foreground"
                      >
                        <Pencil className="size-3.5" />
                      </Button>

                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => void handleDeleteNote(note.id)}
                            className="rounded-xl text-xs"
                          >
                            Confirm
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-xl text-xs"
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteId(note.id)}
                          aria-label={`Delete ${note.title}`}
                          className="rounded-xl px-2 text-xs text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {dialogOpen ? (
        <BibleNoteDialog
          key={editingNote?.id ?? `new-note-${effectiveToday}`}
          open={dialogOpen}
          defaultDate={effectiveToday}
          savedVerses={savedVersesData}
          editingNote={editingNote}
          onClose={() => {
            setDialogOpen(false);
            setEditingNote(null);
          }}
        />
      ) : null}

      <BibleNoteReaderDialog
        note={readingNote}
        linkedVerse={
          readingNote?.linkedVerseId
            ? verseById.get(readingNote.linkedVerseId) ?? null
            : null
        }
        profileLabel={
          readingNote ? renderProfileLabel(readingNote.assignedTo) : "Both"
        }
        onClose={() => setReadingNote(null)}
        onEdit={(note) => {
          setEditingNote(note);
          setDialogOpen(true);
        }}
      />
    </PlannerShell>
  );
}
