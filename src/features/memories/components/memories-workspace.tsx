"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  Calendar,
  Camera,
  Clock,
  Grid,
  Heart,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingState } from "@/components/shared/loading-state";
import { LocalPhotoStrip } from "@/components/shared/local-photo-strip";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  attachPhotosToMemories,
  filterMemories,
  getMemoryLocalDateIso,
  groupMemoriesIntoMonthlyCollections,
  MEMORY_CATEGORIES,
  type MemoryProfileFilter,
  type MemoryWithPhotos,
} from "@/features/memories/logic";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { getDatabase } from "@/lib/database/db";
import { memoriesRepository } from "@/lib/database/repositories/memories.repository";
import type {
  MemoryPhotoRecord,
  MemoryRecord,
  ProfileId,
  ProfileRecord,
  RecordVisibility,
} from "@/lib/database/schema";
import {
  compressPhotoFile,
  validatePhotoFile,
  type CompressedPhotoData,
} from "@/lib/database/storage/image-service";
import { cn } from "@/lib/utils";

function subscribeNoop() {
  return () => {};
}

interface PendingMemoryPhoto {
  id: string;
  fileName: string;
  caption: string;
  compressed: CompressedPhotoData;
}

interface MemoriesRawData {
  profiles: ProfileRecord[];
  memories: MemoryRecord[];
  memoryPhotos: MemoryPhotoRecord[];
}

const EMPTY_DATA: MemoriesRawData = {
  profiles: [],
  memories: [],
  memoryPhotos: [],
};

export function MemoriesWorkspace() {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;
  const clientToday = useSyncExternalStore(
    subscribeNoop,
    () => getMemoryLocalDateIso(),
    () => "",
  );
  const todayIso = clientToday || "2026-12-26";

  // View & filter state
  const [viewMode, setViewMode] = useState<"timeline" | "gallery">("timeline");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [profileScope, setProfileScope] = useState<MemoryProfileFilter>("all");
  const [specialsOnly, setSpecialsOnly] = useState(false);

  // Add/Edit form state
  const [formOpen, setFormOpen] = useState(true);
  const [editingMemory, setEditingMemory] = useState<MemoryRecord | null>(null);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [story, setStory] = useState("");
  const [dateInput, setDateInput] = useState(todayIso);
  const [timeInput, setTimeInput] = useState("18:00");
  const [category, setCategory] = useState<string>("Couple Moment");
  const [isSpecialMoment, setIsSpecialMoment] = useState(false);
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">("both");
  const [visibility, setVisibility] = useState<RecordVisibility>("shared");
  const [pendingPhotos, setPendingPhotos] = useState<PendingMemoryPhoto[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<MemoryWithPhotos | null>(null);

  const liveState = useLiveQuery<MemoriesRawData>(
    async () => {
      const db = getDatabase();
      const [profiles, memories, memoryPhotos] = await Promise.all([
        db.profiles.toArray(),
        db.memories.toArray(),
        db.memoryPhotos.toArray(),
      ]);
      return { profiles, memories, memoryPhotos };
    },
    [],
    EMPTY_DATA,
  );

  const femaleName =
    liveState.data.profiles.find((p) => p.id === "female")?.displayName ??
    settings.profiles.female.displayName;
  const maleName =
    liveState.data.profiles.find((p) => p.id === "male")?.displayName ??
    settings.profiles.male.displayName;

  const memoriesWithPhotos = useMemo(() => {
    const filtered = filterMemories(
      liveState.data.memories,
      liveState.data.memoryPhotos,
      {
        query: searchQuery,
        date: dateFilter,
        month: monthFilter,
        category: categoryFilter,
        profileScope,
        specialsOnly,
      },
      activeProfileId,
    );
    return attachPhotosToMemories(
      filtered,
      liveState.data.memoryPhotos,
      activeProfileId,
    );
  }, [
    liveState.data,
    searchQuery,
    dateFilter,
    monthFilter,
    categoryFilter,
    profileScope,
    specialsOnly,
    activeProfileId,
  ]);

  const collections = useMemo(
    () => groupMemoriesIntoMonthlyCollections(memoriesWithPhotos),
    [memoriesWithPhotos],
  );

  const allVisiblePhotos = useMemo(
    () => memoriesWithPhotos.flatMap((entry) => entry.photos),
    [memoriesWithPhotos],
  );

  const totalSpecials = useMemo(
    () =>
      memoriesWithPhotos.filter((m) => m.memory.isSpecialMoment).length,
    [memoriesWithPhotos],
  );

  const resetForm = () => {
    setEditingMemory(null);
    setTitle("");
    setCaption("");
    setStory("");
    setDateInput(todayIso);
    setTimeInput("18:00");
    setCategory("Couple Moment");
    setIsSpecialMoment(false);
    setAssignedTo("both");
    setVisibility("shared");
    setPendingPhotos([]);
    setFormError(null);
  };

  async function handleSelectFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setPhotoBusy(true);
    setFormError(null);
    try {
      const next: PendingMemoryPhoto[] = [];
      for (const file of Array.from(files)) {
        const check = validatePhotoFile(file);
        if (!check.valid) {
          throw new Error(check.error ?? "Invalid image file.");
        }
        const compressed = await compressPhotoFile(file);
        next.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          fileName: file.name,
          caption: "",
          compressed,
        });
      }
      setPendingPhotos((prev) => [...prev, ...next]);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to prepare memory photo.",
      );
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleSaveMemory(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Please enter a memory title.");
      return;
    }

    setFormError(null);
    const payload = {
      date: (dateInput || todayIso).slice(0, 10),
      time: timeInput || undefined,
      category,
      title: title.trim(),
      caption: caption.trim() || undefined,
      story: story.trim() || caption.trim() || title.trim(),
      isSpecialMoment,
      assignedTo,
    };

    if (editingMemory) {
      await memoriesRepository.memories.update(
        editingMemory.id,
        { ...payload, visibility },
        activeProfileId,
      );
      for (const p of pendingPhotos) {
        await memoriesRepository.saveCompressedPhoto({
          memoryId: editingMemory.id,
          fileName: p.fileName,
          compressed: p.compressed,
          caption: p.caption || undefined,
          profileId: activeProfileId,
          visibility,
        });
      }
      resetForm();
      return;
    }

    await memoriesRepository.createMemoryWithPhotos(
      payload,
      pendingPhotos.map((p) => ({
        fileName: p.fileName,
        compressed: p.compressed,
        caption: p.caption || undefined,
      })),
      { profileId: activeProfileId, visibility },
    );
    resetForm();
  }

  function startEditMemory(memory: MemoryRecord) {
    setEditingMemory(memory);
    setFormOpen(true);
    setTitle(memory.title);
    setCaption(memory.caption ?? "");
    setStory(memory.story);
    setDateInput(memory.date.slice(0, 10));
    setTimeInput(memory.time ?? "18:00");
    setCategory(memory.category || "Couple Moment");
    setIsSpecialMoment(Boolean(memory.isSpecialMoment));
    setAssignedTo(memory.assignedTo ?? "both");
    setVisibility(memory.visibility);
    setPendingPhotos([]);
    setFormError(null);
    setDetailItem(null);
  }

  async function handleDeleteMemory(memoryId: string) {
    await memoriesRepository.deleteMemoryWithPhotos(memoryId);
    setConfirmDeleteId(null);
    if (detailItem?.memory.id === memoryId) {
      setDetailItem(null);
    }
  }

  async function handleDeleteMemoryPhoto(photo: MemoryPhotoRecord) {
    try {
      await memoriesRepository.deleteMemoryPhoto(photo.id, activeProfileId);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not delete memory photo.",
      );
    }
  }

  return (
    <PlannerShell
      selectedDate={todayIso}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="space-y-6">
        <SectionHeader
          title="Memories & Photo Timeline"
          subtitle="Save daily moments, captions, special highlights, and multi-photo offline collections"
          icon={<Camera className="size-4" />}
          accentClassName="bg-pastel-pink text-[#5C2941]"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-full bg-muted/70 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("timeline")}
                  className={cn(
                    "rounded-full px-3 py-1 font-medium transition-colors",
                    viewMode === "timeline"
                      ? "bg-[#393746] text-white dark:bg-primary dark:text-primary-foreground"
                      : "text-foreground",
                  )}
                >
                  Timeline
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("gallery")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition-colors",
                    viewMode === "gallery"
                      ? "bg-[#393746] text-white dark:bg-primary dark:text-primary-foreground"
                      : "text-foreground",
                  )}
                >
                  <Grid className="size-3" />
                  Photo Gallery
                </button>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setFormOpen((prev) => !prev)}
                className="rounded-full bg-[#393746] text-xs text-white hover:opacity-90 dark:bg-primary dark:text-primary-foreground"
              >
                <Plus className="mr-1.5 size-3.5" />
                {formOpen ? "Hide Form" : "Add Memory"}
              </Button>
            </div>
          }
        />

        {/* Scrapbook summary */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-3xl border border-border/60 bg-pastel-pink/55 shadow-sm dark:bg-card">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Saved Memories
              </p>
              <p className="mt-1 font-heading text-2xl font-bold">
                {memoriesWithPhotos.length}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Across {collections.length} month(s)
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/60 bg-pastel-lavender/60 shadow-sm dark:bg-card">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Photo Gallery
              </p>
              <p className="mt-1 font-heading text-2xl font-bold">
                {allVisiblePhotos.length}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Compressed local IndexedDB Blobs
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/60 bg-pastel-peach/60 shadow-sm dark:bg-card">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Special Moments
              </p>
              <p className="mt-1 font-heading text-2xl font-bold">
                {totalSpecials}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Highlighted milestones &amp; dates
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/60 bg-pastel-mint/55 shadow-sm dark:bg-card">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Offline Viewing
              </p>
              <p className="mt-1 font-heading text-2xl font-bold">Ready</p>
              <p className="text-[11px] text-muted-foreground">
                No cloud upload required
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Add / Edit Memory Form */}
        {formOpen ? (
          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-semibold">
                  {editingMemory
                    ? `Edit Memory: ${editingMemory.title}`
                    : "Capture Daily Memory"}
                </h2>
                {editingMemory ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetForm}
                    className="rounded-full text-xs"
                  >
                    Cancel Edit
                  </Button>
                ) : null}
              </div>

              <form onSubmit={(e) => void handleSaveMemory(e)} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="memory-title" className="text-xs">
                      Memory Title *
                    </Label>
                    <Input
                      id="memory-title"
                      placeholder="e.g. Sunset Coffee Walk"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="memory-date" className="text-xs">
                      Date
                    </Label>
                    <Input
                      id="memory-date"
                      type="date"
                      value={dateInput}
                      onChange={(e) => setDateInput(e.target.value)}
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="memory-time" className="text-xs">
                      Time
                    </Label>
                    <Input
                      id="memory-time"
                      type="time"
                      value={timeInput}
                      onChange={(e) => setTimeInput(e.target.value)}
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="memory-caption" className="text-xs">
                      Short Caption
                    </Label>
                    <Input
                      id="memory-caption"
                      placeholder="Golden hour light at the park"
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="memory-story" className="text-xs">
                      Description / Story
                    </Label>
                    <Input
                      id="memory-story"
                      placeholder="Write about what happened and how it felt..."
                      value={story}
                      onChange={(e) => setStory(e.target.value)}
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                </div>

                {/* Category pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-medium text-muted-foreground">
                    Category:
                  </span>
                  {MEMORY_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                        category === cat
                          ? "bg-pastel-pink text-[#5C2941] ring-1 ring-[#E2A5C0]"
                          : "bg-muted/70 text-foreground",
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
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
                            ? "bg-pastel-blue text-[#224568] ring-1 ring-[#9EC4EC]"
                            : "bg-muted/70 text-foreground",
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => setIsSpecialMoment((s) => !s)}
                      className={cn(
                        "inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium transition-colors",
                        isSpecialMoment
                          ? "bg-pastel-peach text-[#5C3A21] ring-1 ring-[#F0C8AE]"
                          : "bg-muted/70 text-foreground",
                      )}
                    >
                      <Sparkles className="size-3.5" />
                      Special Moment
                    </button>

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

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-pastel-pink/55 px-3.5 text-xs font-medium text-[#5C2941] hover:bg-pastel-pink">
                      <Camera className="size-3.5" />
                      <span>
                        {photoBusy ? "Compressing..." : "Upload Pictures"}
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={(e) => {
                          void handleSelectFiles(e.target.files);
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                    </label>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={photoBusy}
                      className="h-9 rounded-full bg-[#393746] px-5 text-xs text-white hover:opacity-90 dark:bg-primary dark:text-primary-foreground"
                    >
                      {editingMemory ? "Update Memory" : "Save Memory"}
                    </Button>
                  </div>
                </div>

                {pendingPhotos.length > 0 ? (
                  <div className="space-y-2 rounded-2xl bg-pastel-cream/65 p-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      Attached Pictures ({pendingPhotos.length})
                    </p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {pendingPhotos.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center gap-2 rounded-xl border border-border/60 bg-background p-2 text-xs"
                        >
                          {p.compressed.thumbnailDataUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.compressed.thumbnailDataUrl}
                              alt={p.fileName}
                              className="size-10 rounded-lg object-cover"
                            />
                          ) : null}
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">{p.fileName}</p>
                            <Input
                              placeholder="Picture caption"
                              value={p.caption}
                              onChange={(e) =>
                                setPendingPhotos((prev) =>
                                  prev.map((item) =>
                                    item.id === p.id
                                      ? { ...item, caption: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                              className="mt-1 h-7 rounded-lg text-[11px]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingPhotos((prev) =>
                                prev.filter((item) => item.id !== p.id),
                              )
                            }
                            aria-label="Remove attached memory picture"
                            className="rounded-full p-1 text-destructive hover:bg-muted"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {formError ? (
                  <p className="text-xs font-medium text-destructive">
                    {formError}
                  </p>
                ) : null}
              </form>
            </CardContent>
          </Card>
        ) : null}

        {/* Filter Bar */}
        <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
          <CardContent className="space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-52 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search titles, captions, stories..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 rounded-full pl-9 text-xs"
                />
              </div>

              <Input
                type="date"
                aria-label="Filter by exact date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="h-8 w-auto rounded-full text-xs"
              />
              <Input
                type="month"
                aria-label="Filter by month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="h-8 w-auto rounded-full text-xs"
              />
              {dateFilter || monthFilter ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setDateFilter("");
                    setMonthFilter("");
                  }}
                  className="h-8 rounded-full text-xs"
                >
                  Clear Dates
                </Button>
              ) : null}
              <button
                type="button"
                onClick={() => setSpecialsOnly((s) => !s)}
                className={cn(
                  "inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium",
                  specialsOnly
                    ? "bg-pastel-peach text-[#5C3A21] ring-1 ring-[#F0C8AE]"
                    : "bg-muted/70 text-foreground",
                )}
              >
                <Heart className="size-3" />
                Specials Only
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {["All", ...MEMORY_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      categoryFilter === cat
                        ? "bg-[#393746] text-white dark:bg-primary dark:text-primary-foreground"
                        : "bg-muted/70 text-foreground",
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { value: "all", label: "All Profiles" },
                    { value: "female", label: femaleName },
                    { value: "male", label: maleName },
                    { value: "shared", label: "Both" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setProfileScope(opt.value)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      profileScope === opt.value
                        ? "bg-pastel-pink text-[#5C2941] ring-1 ring-[#E2A5C0]"
                        : "bg-muted/70 text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Timeline or Photo Gallery */}
        {liveState.isLoading ? (
          <LoadingState variant="card" />
        ) : memoriesWithPhotos.length === 0 ? (
          <EmptyState
            icon={<Camera className="size-5" />}
            accentClassName="bg-pastel-pink text-[#5C2941]"
            title="No memories captured yet"
            description="Save daily photos, special moments, and stories above to build your chronological shared timeline."
          />
        ) : viewMode === "gallery" ? (
          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <SectionHeader
                title="Memory Photo Gallery"
                subtitle={`${allVisiblePhotos.length} offline picture(s) stored in IndexedDB`}
                icon={<Grid className="size-4" />}
                accentClassName="bg-pastel-lavender text-[#3B3054]"
              />
              {allVisiblePhotos.length === 0 ? (
                <EmptyState
                  icon={<Camera className="size-4" />}
                  title="No photos attached yet"
                  description="Upload one or more pictures to your memories to browse the photo gallery."
                />
              ) : (
                <LocalPhotoStrip
                  photos={allVisiblePhotos}
                  activeProfileId={activeProfileId}
                  onDeletePhoto={handleDeleteMemoryPhoto}
                  size="lg"
                />
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {collections.map((collection) => (
              <section key={collection.monthKey} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <Badge className="rounded-full bg-pastel-lavender px-3 py-1 text-xs font-semibold text-[#3B3054]">
                      <Calendar className="mr-1.5 size-3.5" />
                      {collection.monthLabel}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {collection.entries.length} memories ·{" "}
                      {collection.photoCount} photo(s)
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {collection.entries.map((entry) => {
                    const { memory, photos } = entry;
                    return (
                      <Card
                        key={memory.id}
                        className="overflow-hidden rounded-3xl border border-border/70 bg-card/90 shadow-sm"
                      >
                        <CardContent className="space-y-3 p-5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge className="rounded-full bg-pastel-pink text-[11px] font-semibold text-[#5C2941]">
                                  {memory.category}
                                </Badge>
                                {memory.isSpecialMoment ? (
                                  <Badge className="rounded-full bg-pastel-peach text-[11px] font-semibold text-[#5C3A21]">
                                    <Sparkles className="mr-1 size-3" />
                                    Special
                                  </Badge>
                                ) : null}
                                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                  <Calendar className="size-3" />
                                  {memory.date.slice(0, 10)}
                                </span>
                                {memory.time ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                    <Clock className="size-3" />
                                    {memory.time}
                                  </span>
                                ) : null}
                              </div>
                              <button
                                type="button"
                                onClick={() => setDetailItem(entry)}
                                className="text-left font-heading text-base font-semibold text-foreground hover:underline"
                              >
                                {memory.title}
                              </button>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Edit ${memory.title}`}
                                onClick={() => startEditMemory(memory)}
                                className="size-8 rounded-full"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              {confirmDeleteId === memory.id ? (
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="sm"
                                  onClick={() =>
                                    void handleDeleteMemory(memory.id)
                                  }
                                  className="h-7 rounded-full px-2.5 text-[11px]"
                                >
                                  Confirm
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Delete ${memory.title}`}
                                  onClick={() => setConfirmDeleteId(memory.id)}
                                  className="size-8 rounded-full text-destructive"
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>

                          <LocalPhotoStrip
                            photos={photos}
                            activeProfileId={activeProfileId}
                            onDeletePhoto={handleDeleteMemoryPhoto}
                          />

                          {memory.caption ? (
                            <p className="text-xs font-medium text-foreground">
                              {memory.caption}
                            </p>
                          ) : null}
                          {memory.story ? (
                            <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                              {memory.story}
                            </p>
                          ) : null}

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[11px] text-muted-foreground">
                              {memory.visibility === "private"
                                ? "Private"
                                : memory.assignedTo === "female"
                                  ? femaleName
                                  : memory.assignedTo === "male"
                                    ? maleName
                                    : "Shared"}
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setDetailItem(entry)}
                              className="h-7 rounded-full px-3 text-[11px]"
                            >
                              Open Details
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* Memory Details Modal */}
        {detailItem ? (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
            onClick={() => setDetailItem(null)}
          >
            <div
              className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="rounded-full bg-pastel-pink text-xs text-[#5C2941]">
                      {detailItem.memory.category}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {detailItem.memory.date.slice(0, 10)}{" "}
                      {detailItem.memory.time ?? ""}
                    </span>
                  </div>
                  <h2 className="mt-1 font-heading text-xl font-bold text-foreground">
                    {detailItem.memory.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  aria-label="Close memory details"
                  className="inline-flex size-8 items-center justify-center rounded-full bg-muted text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              <LocalPhotoStrip
                photos={detailItem.photos}
                activeProfileId={activeProfileId}
                onDeletePhoto={handleDeleteMemoryPhoto}
                size="lg"
              />

              {detailItem.memory.caption ? (
                <p className="text-sm font-medium text-foreground">
                  {detailItem.memory.caption}
                </p>
              ) : null}
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                {detailItem.memory.story}
              </p>

              <div className="flex flex-wrap justify-end gap-2 border-t border-border/60 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => startEditMemory(detailItem.memory)}
                  className="rounded-full text-xs"
                >
                  <Pencil className="mr-1.5 size-3.5" />
                  Edit Memory
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => void handleDeleteMemory(detailItem.memory.id)}
                  className="rounded-full text-xs"
                >
                  <Trash2 className="mr-1.5 size-3.5" />
                  Delete Memory
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </PlannerShell>
  );
}
