"use client";

import { useState, useSyncExternalStore } from "react";
import {
  BookHeart,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Heart,
  Lock,
  Pencil,
  Plus,
  Share2,
  Sparkles,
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
import type { ProfileId, SavedVerseRecord } from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import { getBibleLocalDateIso, shiftBibleDateIso } from "../bible-books";
import {
  buildVerseShareText,
  extractBookFromVerse,
  filterSavedVerses,
  getDistinctVerseBooks,
  isAutomaticPromiseRecord,
  resolveEffectiveDailyPromise,
} from "../promise-logic";
import { isBibleRecordRelevantToProfile } from "../reading-logic";
import { VerseFormDialog } from "./verse-form-dialog";

const emptySubscribe = () => () => {};

type PromiseScopeTab = "all" | "favorites" | "promises";

export function BiblePromiseWorkspace() {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;

  const clientToday = useSyncExternalStore(
    emptySubscribe,
    () => getBibleLocalDateIso(),
    () => "",
  );
  const effectiveToday = clientToday || "2026-12-24";

  const [dateOverride, setDateOverride] = useState<string | null>(null);
  const selectedDate = dateOverride ?? effectiveToday;

  const [scopeTab, setScopeTab] = useState<PromiseScopeTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [bookFilter, setBookFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [profileFilter, setProfileFilter] = useState<
    "all" | ProfileId | "both"
  >("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingVerse, setEditingVerse] = useState<SavedVerseRecord | null>(
    null,
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  const { data: versesData, isLoading } = useLiveQuery<SavedVerseRecord[]>(
    () => bibleRepository.savedVerses.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const relevantVerses = versesData.filter((v) =>
    isBibleRecordRelevantToProfile(v, activeProfileId),
  );
  const { verse: dailyPromise, isAutomatic: isDailyPromiseAuto } =
    resolveEffectiveDailyPromise(relevantVerses, selectedDate);
  const bookOptions = getDistinctVerseBooks(relevantVerses);

  const filteredVerses = filterSavedVerses(relevantVerses, {
    query: searchQuery,
    book: bookFilter,
    date: dateFilter,
    favoritesOnly: scopeTab === "favorites",
    promisesOnly: scopeTab === "promises",
    profileFilter,
  });

  const favoritesCount = relevantVerses.filter(
    (v) => v.isFavorite !== false,
  ).length;
  const promisesCount = relevantVerses.filter((v) => v.isPromise).length;

  async function handleToggleFavorite(verse: SavedVerseRecord) {
    if (isAutomaticPromiseRecord(verse)) {
      await bibleRepository.savedVerses.create(
        {
          reference: verse.reference,
          text: verse.text,
          translation: verse.translation || "WEB",
          category: verse.category || "Promise",
          book: verse.book || extractBookFromVerse(verse),
          date: verse.date ?? selectedDate,
          isPromise: true,
          isFavorite: true,
          notes: verse.notes ?? "",
          assignedTo: "both",
        },
        { profileId: activeProfileId, visibility: "shared" },
      );
      setShareStatus(`Saved ${verse.reference} to your Favourites.`);
      return;
    }

    const nextFav = verse.isFavorite === false;
    await bibleRepository.savedVerses.update(
      verse.id,
      { isFavorite: nextFav },
      activeProfileId,
    );
  }

  async function handleDeleteVerse(verseId: string) {
    await bibleRepository.deleteVerseAndUnlinkNotes(verseId);
    setConfirmDeleteId(null);
  }

  async function handleShareVerse(verse: SavedVerseRecord) {
    const shareText = buildVerseShareText(verse);
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: `Bible Promise · ${verse.reference}`,
          text: shareText,
        });
        setShareStatus(`Shared ${verse.reference}.`);
        return;
      }
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
      ) {
        await navigator.clipboard.writeText(shareText);
        setShareStatus(`Copied ${verse.reference} to clipboard.`);
        return;
      }
      setShareStatus("Sharing is not supported in this browser environment.");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setShareStatus("Could not share verse right now.");
    }
  }

  function renderProfileLabel(assignedTo?: ProfileId | "both") {
    if (assignedTo === "female") return settings.profiles.female.displayName;
    if (assignedTo === "male") return settings.profiles.male.displayName;
    return "Both";
  }

  return (
    <PlannerShell
      selectedDate={selectedDate}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      className="gap-6"
    >
      {/* Header */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border/70 bg-gradient-to-br from-pastel-lavender/60 via-white/90 to-pastel-peach/45 p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
            Faith · Daily Bible Promise
          </Badge>
          <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
            Daily Bible Promise &amp; Saved Verses
          </h1>
          <p className="text-sm text-muted-foreground">
            Record your chosen Scripture promises, reflections, and favourite
            verses offline in your shared sanctuary.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setEditingVerse(null);
            setDialogOpen(true);
          }}
          className="rounded-2xl bg-pastel-lavender text-[#3B3054] hover:bg-pastel-lavender/90"
        >
          <Plus className="mr-1.5 size-4" />
          Add Bible Verse
        </Button>
      </section>

      {shareStatus ? (
        <div className="flex items-center justify-between rounded-2xl border border-border bg-pastel-mint/70 px-4 py-2.5 text-xs font-medium text-[#1D4E3B]">
          <span>{shareStatus}</span>
          <button
            type="button"
            onClick={() => setShareStatus(null)}
            className="underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Today's Daily Bible Promise spotlight */}
      <section aria-label="Selected day Bible promise">
        <Card className="rounded-3xl border border-border/70 bg-gradient-to-br from-pastel-cream/90 via-white/95 to-pastel-lavender/45 shadow-[var(--shadow-card)] dark:from-card dark:to-secondary/20">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054]">
                  <BookHeart className="size-4" />
                </span>
                <div>
                  <h2 className="font-heading text-lg font-semibold text-foreground">
                    Promise for {selectedDate}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Peaceful daily meditation and personal reflection
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDateOverride(shiftBibleDateIso(selectedDate, -1))
                  }
                  aria-label="Previous day promise"
                  className="rounded-xl"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Input
                  type="date"
                  aria-label="Select promise date"
                  value={selectedDate}
                  onChange={(e) => setDateOverride(e.target.value)}
                  className="h-9 w-36 rounded-xl bg-white/90 text-xs dark:bg-card"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setDateOverride(effectiveToday)}
                  className="rounded-xl text-xs"
                >
                  Today
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDateOverride(shiftBibleDateIso(selectedDate, 1))
                  }
                  aria-label="Next day promise"
                  className="rounded-xl"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>

            {isLoading ? (
              <LoadingState variant="card" />
            ) : dailyPromise ? (
              <div className="space-y-4 rounded-3xl border border-border/60 bg-white/85 p-5 dark:bg-card/85">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="rounded-full bg-pastel-lavender px-3 py-1 text-xs font-semibold text-[#3B3054]">
                      {dailyPromise.reference}
                    </Badge>
                    <Badge variant="outline" className="rounded-full text-[11px]">
                      {dailyPromise.translation}
                    </Badge>
                    <Badge variant="outline" className="rounded-full text-[11px]">
                      {dailyPromise.category}
                    </Badge>
                    {isDailyPromiseAuto ? (
                      <Badge className="rounded-full bg-pastel-mint text-[11px] text-[#1D4E3B]">
                        <Sparkles className="mr-1 size-3" />
                        Daily WEB Promise · Auto
                      </Badge>
                    ) : null}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <CalendarDays className="size-3.5" />
                    {dailyPromise.date ?? dailyPromise.createdAt.slice(0, 10)}
                  </span>
                </div>

                <blockquote className="font-heading text-xl leading-relaxed text-foreground sm:text-2xl">
                  &ldquo;{dailyPromise.text}&rdquo;
                </blockquote>

                {dailyPromise.notes ? (
                  <div className="rounded-2xl bg-pastel-cream/75 p-3.5 text-sm leading-relaxed text-foreground/90 dark:bg-background/60">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Personal Reflection
                    </p>
                    <p className="mt-1">{dailyPromise.notes}</p>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <Badge variant="outline" className="rounded-full text-[11px]">
                    {renderProfileLabel(dailyPromise.assignedTo)}
                  </Badge>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleToggleFavorite(dailyPromise)}
                      className={cn(
                        "rounded-xl text-xs",
                        dailyPromise.isFavorite !== false &&
                          "border-primary/30 bg-pastel-pink/60 text-[#6B2532]",
                      )}
                    >
                      <Heart
                        className={cn(
                          "mr-1.5 size-3.5",
                          dailyPromise.isFavorite !== false && "fill-current",
                        )}
                      />
                      {isDailyPromiseAuto
                        ? "Save to Favourites"
                        : dailyPromise.isFavorite !== false
                          ? "Favourited"
                          : "Favourite"}
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleShareVerse(dailyPromise)}
                      className="rounded-xl text-xs"
                    >
                      <Share2 className="mr-1.5 size-3.5" />
                      Share
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingVerse(dailyPromise);
                        setDialogOpen(true);
                      }}
                      className="rounded-xl text-xs"
                    >
                      <Pencil className="mr-1.5 size-3.5" />
                      {isDailyPromiseAuto ? "Add Reflection" : "Edit"}
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-dashed border-border bg-white/75 p-6 text-center dark:bg-card/60">
                <Sparkles className="mx-auto size-6 text-muted-foreground" />
                <h3 className="mt-2 font-heading text-lg font-semibold text-foreground">
                  No daily Bible promise added yet
                </h3>
                <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-muted-foreground">
                  Together Stronger lets you save your own verified Bible
                  verses and translations without bundling copyrighted texts.
                </p>
                <Button
                  type="button"
                  onClick={() => {
                    setEditingVerse(null);
                    setDialogOpen(true);
                  }}
                  className="mt-4 rounded-2xl bg-pastel-lavender text-[#3B3054]"
                >
                  <Plus className="mr-1.5 size-4" />
                  Add Promise for {selectedDate}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Filters & Saved / Favourite Verses section */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 rounded-3xl border border-border/70 bg-white/85 p-4 shadow-[var(--shadow-card)] dark:bg-card lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `All Saved (${relevantVerses.length})` },
                { id: "favorites", label: `Favourites (${favoritesCount})` },
                { id: "promises", label: `Daily Promises (${promisesCount})` },
              ] as Array<{ id: PromiseScopeTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScopeTab(tab.id)}
                className={cn(
                  "rounded-2xl border px-3.5 py-1.5 text-xs font-semibold transition-all",
                  scopeTab === tab.id
                    ? "border-primary bg-pastel-pink/75 text-[#6B2532]"
                    : "border-border bg-white/80 text-muted-foreground hover:text-foreground dark:bg-background",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by Bible book"
              value={bookFilter}
              onChange={(e) => setBookFilter(e.target.value)}
              className="h-9 rounded-xl border border-input bg-white/90 px-3 text-xs dark:bg-background"
            >
              <option value="all">All books</option>
              {bookOptions.map((book) => (
                <option key={book} value={book}>
                  {book}
                </option>
              ))}
            </select>

            <Input
              type="date"
              aria-label="Filter by date"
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
              aria-label="Filter by profile"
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
          </div>
        </div>

        {filteredVerses.length === 0 ? (
          <EmptyState
            icon={<BookHeart className="size-5" />}
            title="No matching verses found"
            description="Adjust your filters or save a new Bible promise to build your shared verse collection."
            action={
              <Button
                type="button"
                onClick={() => {
                  setEditingVerse(null);
                  setDialogOpen(true);
                }}
                className="rounded-2xl bg-pastel-lavender text-[#3B3054]"
              >
                <Plus className="mr-1.5 size-4" />
                Save New Verse
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredVerses.map((verse) => {
              const isFav = verse.isFavorite !== false;
              const isConfirming = confirmDeleteId === verse.id;
              const verseDate = verse.date ?? verse.createdAt.slice(0, 10);

              return (
                <Card
                  key={verse.id}
                  className="rounded-3xl border border-border/70 bg-white/90 shadow-[var(--shadow-card)] dark:bg-card"
                >
                  <CardContent className="flex h-full flex-col justify-between gap-3 p-5">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
                            {verse.reference}
                          </Badge>
                          <Badge
                            variant="outline"
                            className="rounded-full text-[11px]"
                          >
                            {extractBookFromVerse(verse)}
                          </Badge>
                          {verse.isPromise ? (
                            <Badge className="rounded-full bg-pastel-cream text-[11px] text-foreground">
                              Daily Promise
                            </Badge>
                          ) : null}
                          {verse.visibility === "private" ? (
                            <Badge
                              variant="outline"
                              className="rounded-full bg-pastel-pink/70 text-[11px] text-[#6B2532]"
                            >
                              <Lock className="mr-1 size-3" />
                              Private
                            </Badge>
                          ) : null}
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          {verseDate}
                        </span>
                      </div>

                      <blockquote className="font-heading text-base leading-relaxed text-foreground">
                        &ldquo;{verse.text}&rdquo;
                      </blockquote>

                      {verse.notes ? (
                        <p className="rounded-2xl bg-pastel-cream/65 p-3 text-xs leading-relaxed text-muted-foreground dark:bg-background/60">
                          {verse.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3">
                      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span>{verse.translation}</span>
                        <span>·</span>
                        <span>{renderProfileLabel(verse.assignedTo)}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleToggleFavorite(verse)}
                          aria-label={
                            isFav
                              ? `Unfavourite ${verse.reference}`
                              : `Favourite ${verse.reference}`
                          }
                          className={cn(
                            "rounded-xl px-2 text-xs",
                            isFav
                              ? "text-[#9A3A50]"
                              : "text-muted-foreground",
                          )}
                        >
                          <Heart
                            className={cn("size-4", isFav && "fill-current")}
                          />
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleShareVerse(verse)}
                          aria-label={`Share ${verse.reference}`}
                          className="rounded-xl px-2 text-xs text-muted-foreground"
                        >
                          <Share2 className="size-3.5" />
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingVerse(verse);
                            setDialogOpen(true);
                          }}
                          aria-label={`Edit ${verse.reference}`}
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
                              onClick={() => void handleDeleteVerse(verse.id)}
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
                            onClick={() => setConfirmDeleteId(verse.id)}
                            aria-label={`Delete ${verse.reference}`}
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
      </section>

      {dialogOpen ? (
        <VerseFormDialog
          key={editingVerse?.id ?? `new-verse-${selectedDate}`}
          open={dialogOpen}
          defaultDate={selectedDate}
          editingVerse={editingVerse}
          onClose={() => {
            setDialogOpen(false);
            setEditingVerse(null);
          }}
        />
      ) : null}
    </PlannerShell>
  );
}
