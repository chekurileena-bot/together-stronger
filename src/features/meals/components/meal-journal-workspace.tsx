"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  Calendar,
  Camera,
  Clock,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  Utensils,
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
  attachPhotosToMeals,
  computeMealJournalSummary,
  filterMeals,
  getMealLocalDateIso,
  MEAL_CATEGORIES,
  mealCategoryToType,
  mealTypeToCategory,
  type MealProfileFilter,
} from "@/features/meals/logic";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { getDatabase } from "@/lib/database/db";
import { mealsRepository } from "@/lib/database/repositories/meals.repository";
import type {
  MealPhotoRecord,
  MealRecord,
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

interface PendingMealPhoto {
  id: string;
  fileName: string;
  caption: string;
  compressed: CompressedPhotoData;
}

interface MealRawData {
  profiles: ProfileRecord[];
  meals: MealRecord[];
  mealPhotos: MealPhotoRecord[];
}

const EMPTY_DATA: MealRawData = {
  profiles: [],
  meals: [],
  mealPhotos: [],
};

export function MealJournalWorkspace() {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;
  const clientToday = useSyncExternalStore(
    subscribeNoop,
    () => getMealLocalDateIso(),
    () => "",
  );
  const todayIso = clientToday || "2026-12-26";

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<string>(todayIso);
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [profileScope, setProfileScope] = useState<MealProfileFilter>("all");

  // Form state
  const [formOpen, setFormOpen] = useState(true);
  const [editingMeal, setEditingMeal] = useState<MealRecord | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>("Breakfast");
  const [dateInput, setDateInput] = useState(todayIso);
  const [timeInput, setTimeInput] = useState("08:30");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">("both");
  const [visibility, setVisibility] = useState<RecordVisibility>("shared");
  const [pendingPhotos, setPendingPhotos] = useState<PendingMealPhoto[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const liveState = useLiveQuery<MealRawData>(
    async () => {
      const db = getDatabase();
      const [profiles, meals, mealPhotos] = await Promise.all([
        db.profiles.toArray(),
        db.meals.toArray(),
        db.mealPhotos.toArray(),
      ]);
      return { profiles, meals, mealPhotos };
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

  const summary = useMemo(
    () =>
      computeMealJournalSummary(
        liveState.data.meals,
        liveState.data.mealPhotos,
        todayIso,
        activeProfileId,
      ),
    [liveState.data, todayIso, activeProfileId],
  );

  const filteredMeals = useMemo(() => {
    const filtered = filterMeals(
      liveState.data.meals,
      {
        query: searchQuery,
        date: dateFilter,
        category: categoryFilter,
        profileScope,
      },
      activeProfileId,
    );
    return attachPhotosToMeals(
      filtered,
      liveState.data.mealPhotos,
      activeProfileId,
    );
  }, [
    liveState.data,
    searchQuery,
    dateFilter,
    categoryFilter,
    profileScope,
    activeProfileId,
  ]);

  const resetForm = () => {
    setEditingMeal(null);
    setTitle("");
    setCategory("Breakfast");
    setDateInput(dateFilter || todayIso);
    setTimeInput("12:30");
    setDescription("");
    setNotes("");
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
      const next: PendingMealPhoto[] = [];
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
        err instanceof Error ? err.message : "Failed to prepare image.",
      );
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleSaveMeal(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Please enter a meal name.");
      return;
    }

    setFormError(null);
    const cleanDate = (dateInput || todayIso).slice(0, 10);
    const mealPayload = {
      date: cleanDate,
      time: timeInput || undefined,
      mealType: mealCategoryToType(category),
      category,
      title: title.trim(),
      description: description.trim() || undefined,
      notes: notes.trim() || undefined,
      assignedTo,
    };

    if (editingMeal) {
      await mealsRepository.meals.update(
        editingMeal.id,
        { ...mealPayload, visibility },
        activeProfileId,
      );
      for (const p of pendingPhotos) {
        await mealsRepository.saveCompressedMealPhoto({
          mealId: editingMeal.id,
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

    await mealsRepository.createMealWithPhotos(
      mealPayload,
      pendingPhotos.map((p) => ({
        fileName: p.fileName,
        compressed: p.compressed,
        caption: p.caption || undefined,
      })),
      { profileId: activeProfileId, visibility },
    );
    resetForm();
  }

  function startEditMeal(meal: MealRecord) {
    setEditingMeal(meal);
    setFormOpen(true);
    setTitle(meal.title);
    setCategory(meal.category || mealTypeToCategory(meal.mealType));
    setDateInput(meal.date.slice(0, 10));
    setTimeInput(meal.time ?? "12:30");
    setDescription(meal.description ?? "");
    setNotes(meal.notes ?? "");
    setAssignedTo(meal.assignedTo ?? "both");
    setVisibility(meal.visibility);
    setPendingPhotos([]);
    setFormError(null);
  }

  async function handleDeleteMeal(mealId: string) {
    await mealsRepository.deleteMealWithPhotos(mealId);
    setConfirmDeleteId(null);
  }

  async function handleDeleteMealPhoto(photo: MealPhotoRecord) {
    try {
      await mealsRepository.deleteMealPhoto(photo.id, activeProfileId);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not delete meal picture.",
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
          title="Simple Meal Journal"
          subtitle="Record what you ate, attach meal pictures, add personal notes, and browse together"
          icon={<Utensils className="size-4" />}
          accentClassName="bg-pastel-peach text-[#5C3A21]"
          action={
            <Button
              type="button"
              size="sm"
              onClick={() => setFormOpen((prev) => !prev)}
              className="rounded-full bg-[#393746] text-xs text-white hover:opacity-90 dark:bg-primary dark:text-primary-foreground"
            >
              <Plus className="mr-1.5 size-3.5" />
              {formOpen ? "Hide Meal Form" : "Add Meal"}
            </Button>
          }
        />

        {/* Compact Summary Strip (Strictly meal logging counts — zero calorie/nutrition data) */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-3xl border border-border/60 bg-pastel-peach/55 shadow-sm dark:bg-card">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Today&apos;s Meals
              </p>
              <p className="mt-1 font-heading text-2xl font-bold">
                {summary.todayCount}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Logged on {todayIso}
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/60 bg-pastel-cream/85 shadow-sm dark:bg-card">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Last 7 Days
              </p>
              <p className="mt-1 font-heading text-2xl font-bold">
                {summary.weeklyCount}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Trend: {summary.weeklyDirection} (
                {summary.weeklyPercentChange > 0 ? "+" : ""}
                {summary.weeklyPercentChange}%)
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/60 bg-pastel-mint/55 shadow-sm dark:bg-card">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                This Month
              </p>
              <p className="mt-1 font-heading text-2xl font-bold">
                {summary.monthlyCount}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Entries recorded in {todayIso.slice(0, 7)}
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/60 bg-pastel-pink/55 shadow-sm dark:bg-card">
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Meal Pictures
              </p>
              <p className="mt-1 font-heading text-2xl font-bold">
                {summary.totalPhotos}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Stored offline in IndexedDB
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Add / Edit Meal Card */}
        {formOpen ? (
          <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-semibold">
                  {editingMeal ? `Edit Meal: ${editingMeal.title}` : "Add Meal Entry"}
                </h2>
                {editingMeal ? (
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

              <form onSubmit={(e) => void handleSaveMeal(e)} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="meal-title" className="text-xs">
                      Meal Name *
                    </Label>
                    <Input
                      id="meal-title"
                      placeholder="e.g. Homemade Avocado Toast & Chai"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="meal-date" className="text-xs">
                      Date
                    </Label>
                    <Input
                      id="meal-date"
                      type="date"
                      value={dateInput}
                      onChange={(e) => setDateInput(e.target.value)}
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="meal-time" className="text-xs">
                      Time
                    </Label>
                    <Input
                      id="meal-time"
                      type="time"
                      value={timeInput}
                      onChange={(e) => setTimeInput(e.target.value)}
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                </div>

                {/* Meal categories */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-medium text-muted-foreground">
                    Category:
                  </span>
                  {MEAL_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                        category === cat
                          ? "bg-pastel-peach text-[#5C3A21] ring-1 ring-[#F0C8AE]"
                          : "bg-muted/70 text-foreground hover:bg-pastel-peach/40",
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="meal-description" className="text-xs">
                      Optional Description
                    </Label>
                    <Input
                      id="meal-description"
                      placeholder="Short description of what you ate"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="meal-notes" className="text-xs">
                      Personal Notes
                    </Label>
                    <Input
                      id="meal-notes"
                      placeholder="e.g. Loved the spice level, save recipe!"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                </div>

                {/* Assignment, Visibility & Multi-Photo Upload */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      For:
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

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-pastel-cream px-3.5 text-xs font-medium text-foreground hover:bg-pastel-peach/60">
                      <Camera className="size-3.5" />
                      <span>
                        {photoBusy ? "Compressing..." : "Add Meal Pictures"}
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
                      {editingMeal ? "Save Changes" : "Save Meal"}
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
                              placeholder="Optional caption"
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
                            aria-label="Remove attached photo"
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
                  placeholder="Search meal names, descriptions or notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 rounded-full pl-9 text-xs"
                />
              </div>

              <div className="flex items-center gap-1.5">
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
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="h-8 w-auto rounded-full text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {["All", ...MEAL_CATEGORIES].map((cat) => (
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

        {/* Meals List */}
        {liveState.isLoading ? (
          <LoadingState variant="list" />
        ) : filteredMeals.length === 0 ? (
          <EmptyState
            icon={<Utensils className="size-5" />}
            accentClassName="bg-pastel-peach text-[#5C3A21]"
            title="No meal entries match this view"
            description="Record what you ate and attach meal photos above, or switch dates to browse previous meals."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredMeals.map(({ meal, photos }) => (
              <Card
                key={meal.id}
                className="rounded-3xl border border-border/70 bg-card/90 shadow-sm"
              >
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge className="rounded-full bg-pastel-peach text-[11px] font-semibold text-[#5C3A21]">
                          {meal.category || mealTypeToCategory(meal.mealType)}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Calendar className="size-3" />
                          {meal.date.slice(0, 10)}
                        </span>
                        {meal.time ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <Clock className="size-3" />
                            {meal.time}
                          </span>
                        ) : null}
                        <Badge
                          variant="secondary"
                          className="rounded-full text-[10px]"
                        >
                          {meal.visibility === "private"
                            ? "Private"
                            : meal.assignedTo === "female"
                              ? femaleName
                              : meal.assignedTo === "male"
                                ? maleName
                                : "Shared"}
                        </Badge>
                      </div>
                      <h3 className="font-heading text-base font-semibold text-foreground">
                        {meal.title}
                      </h3>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${meal.title}`}
                        onClick={() => startEditMeal(meal)}
                        className="size-8 rounded-full"
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      {confirmDeleteId === meal.id ? (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => void handleDeleteMeal(meal.id)}
                          className="h-7 rounded-full px-2.5 text-[11px]"
                        >
                          Confirm
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${meal.title}`}
                          onClick={() => setConfirmDeleteId(meal.id)}
                          className="size-8 rounded-full text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {meal.description ? (
                    <p className="text-xs text-foreground/90">{meal.description}</p>
                  ) : null}
                  {meal.notes ? (
                    <p className="rounded-2xl bg-pastel-cream/70 px-3 py-2 text-xs text-muted-foreground dark:bg-muted/40">
                      {meal.notes}
                    </p>
                  ) : null}

                  <LocalPhotoStrip
                    photos={photos}
                    activeProfileId={activeProfileId}
                    onDeletePhoto={handleDeleteMealPhoto}
                  />
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PlannerShell>
  );
}
