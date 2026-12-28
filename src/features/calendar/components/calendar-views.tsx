"use client";

import { CheckCircle2, Clock, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  getMonthGridCells,
  getWeekGridDates,
  parseCalendarDateIso,
  type CalendarCategory,
  type CalendarItem,
  type CalendarViewMode,
} from "../logic";

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function getCategoryPillClasses(
  category: CalendarCategory,
  overdue: boolean,
  completed: boolean,
): string {
  if (overdue && !completed) {
    return "border-destructive/30 bg-pastel-pink/90 text-[#6B2532]";
  }
  if (completed) {
    return "border-border/70 bg-pastel-mint/75 text-[#224737] opacity-85";
  }
  switch (category) {
    case "Study":
      return "border-transparent bg-pastel-blue text-[#263F59]";
    case "Bible":
      return "border-transparent bg-pastel-lavender text-[#3B3054]";
    case "Prayer":
      return "border-transparent bg-pastel-pink text-[#5D2940]";
    case "Health":
      return "border-transparent bg-pastel-mint text-[#224737]";
    case "Important":
      return "border-transparent bg-pastel-peach text-[#5C3A21]";
    case "Work":
      return "border-transparent bg-pastel-cream text-[#4B3F28]";
    default:
      return "border-border/60 bg-white/90 text-foreground dark:bg-card";
  }
}

interface CalendarViewsProps {
  view: CalendarViewMode;
  anchorDate: string;
  selectedDate: string;
  todayIso: string;
  itemsByDate: Map<string, CalendarItem[]>;
  onSelectDate: (dateIso: string) => void;
  onSelectItem: (item: CalendarItem) => void;
}

export function CalendarViews({
  view,
  anchorDate,
  selectedDate,
  todayIso,
  itemsByDate,
  onSelectDate,
  onSelectItem,
}: CalendarViewsProps) {
  if (view === "month") {
    const cells = getMonthGridCells(anchorDate);

    return (
      <div className="overflow-hidden rounded-3xl border border-border/80 bg-white/85 shadow-[var(--shadow-soft)] dark:bg-card/85">
        <div className="grid grid-cols-7 border-b border-border/70 bg-pastel-cream/75 dark:bg-muted/40">
          {WEEKDAY_HEADERS.map((day) => (
            <div
              key={day}
              className="py-2.5 text-center text-[11px] font-semibold tracking-wider text-muted-foreground uppercase sm:text-xs"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((cell) => {
            const cellItems = itemsByDate.get(cell.dateIso) ?? [];
            const isSelected = cell.dateIso === selectedDate;
            const isToday = cell.dateIso === todayIso;

            return (
              <div
                key={cell.dateIso}
                onClick={() => onSelectDate(cell.dateIso)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectDate(cell.dateIso);
                  }
                }}
                className={cn(
                  "min-h-[84px] cursor-pointer border-r border-b border-border/55 p-1.5 text-left transition-colors last:border-r-0 sm:min-h-[112px] sm:p-2",
                  !cell.inCurrentMonth && "bg-muted/25 opacity-60",
                  isSelected && "bg-pastel-lavender/35 ring-2 ring-primary/60 ring-inset",
                  !isSelected && "hover:bg-pastel-cream/55 dark:hover:bg-muted/30",
                )}
              >
                <div className="mb-1 flex items-center justify-between gap-1">
                  <span
                    className={cn(
                      "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                      isToday
                        ? "bg-primary text-primary-foreground"
                        : "text-foreground",
                    )}
                  >
                    {cell.dayNumber}
                  </span>
                  {cellItems.length > 0 ? (
                    <span className="rounded-full bg-pastel-blue/75 px-1.5 py-0.5 text-[10px] font-semibold text-[#263F59]">
                      {cellItems.length}
                    </span>
                  ) : null}
                </div>

                <div className="space-y-1">
                  {cellItems.slice(0, 3).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectDate(cell.dateIso);
                        onSelectItem(item);
                      }}
                      className={cn(
                        "flex w-full items-center gap-1 truncate rounded-lg border px-1.5 py-0.5 text-left text-[10px] font-medium transition-opacity hover:opacity-85 sm:text-[11px]",
                        getCategoryPillClasses(
                          item.category,
                          item.overdue,
                          item.completed,
                        ),
                      )}
                      title={`${item.title} (${item.statusLabel})`}
                    >
                      {item.isImportant ? (
                        <Star className="size-2.5 shrink-0" />
                      ) : null}
                      {item.completed ? (
                        <CheckCircle2 className="size-2.5 shrink-0" />
                      ) : null}
                      <span className="truncate">{item.title}</span>
                    </button>
                  ))}
                  {cellItems.length > 3 ? (
                    <p className="px-1 text-[10px] font-medium text-muted-foreground">
                      +{cellItems.length - 3} more
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (view === "week") {
    const weekDates = getWeekGridDates(anchorDate);
    return (
      <div className="grid gap-3 md:grid-cols-7">
        {weekDates.map((dateIso) => {
          const dt = parseCalendarDateIso(dateIso);
          const dayItems = itemsByDate.get(dateIso) ?? [];
          const isSelected = dateIso === selectedDate;
          const isToday = dateIso === todayIso;

          return (
            <div
              key={dateIso}
              onClick={() => onSelectDate(dateIso)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectDate(dateIso);
                }
              }}
              className={cn(
                "flex min-h-[210px] cursor-pointer flex-col rounded-3xl border border-border/80 bg-white/85 p-3 shadow-[var(--shadow-soft)] transition-all dark:bg-card/85",
                isSelected && "ring-2 ring-primary/65",
              )}
            >
              <div className="mb-2.5 flex items-center justify-between border-b border-border/60 pb-2">
                <div>
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                    {dt.toLocaleDateString(undefined, { weekday: "short" })}
                  </p>
                  <p
                    className={cn(
                      "font-heading text-base font-semibold",
                      isToday ? "text-primary" : "text-foreground",
                    )}
                  >
                    {dt.toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                </div>
                {isToday ? (
                  <Badge className="rounded-full bg-pastel-pink text-[10px] text-[#5D2940]">
                    Today
                  </Badge>
                ) : null}
              </div>

              <div className="flex-1 space-y-1.5">
                {dayItems.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    Nothing scheduled
                  </p>
                ) : (
                  dayItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectDate(dateIso);
                        onSelectItem(item);
                      }}
                      className={cn(
                        "w-full rounded-xl border px-2.5 py-1.5 text-left text-xs transition-opacity hover:opacity-85",
                        getCategoryPillClasses(
                          item.category,
                          item.overdue,
                          item.completed,
                        ),
                      )}
                    >
                      {item.startTime ? (
                        <span className="mb-0.5 flex items-center gap-1 text-[10px] opacity-80">
                          <Clock className="size-2.5" />
                          {item.startTime}
                        </span>
                      ) : null}
                      <p className="line-clamp-2 font-medium">{item.title}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // Daily View
  const dayItems = itemsByDate.get(selectedDate) ?? [];
  const dt = parseCalendarDateIso(selectedDate);

  return (
    <div className="rounded-3xl border border-border/80 bg-white/85 p-5 shadow-[var(--shadow-soft)] dark:bg-card/85">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
        <div>
          <h2 className="font-heading text-xl font-semibold text-foreground">
            {dt.toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </h2>
          <p className="text-xs text-muted-foreground">
            {dayItems.length} scheduled{" "}
            {dayItems.length === 1 ? "activity" : "activities"} on this date
          </p>
        </div>
        {selectedDate === todayIso ? (
          <Badge className="rounded-full bg-pastel-mint text-[#224737]">
            Today
          </Badge>
        ) : null}
      </div>

      {dayItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-pastel-cream/60 p-8 text-center text-sm text-muted-foreground dark:bg-muted/30">
          No activities scheduled for {selectedDate}. Use &ldquo;Add Event&rdquo;
          to create a personal event or add tasks, habits, or readings.
        </div>
      ) : (
        <div className="space-y-2.5">
          {dayItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem(item)}
              className={cn(
                "flex w-full items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all hover:shadow-xs",
                getCategoryPillClasses(
                  item.category,
                  item.overdue,
                  item.completed,
                ),
              )}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-semibold uppercase dark:bg-black/20">
                    {item.category}
                  </span>
                  <span className="text-[11px] font-medium opacity-85">
                    {item.statusLabel}
                  </span>
                </div>
                <p className="font-heading text-sm font-semibold sm:text-base">
                  {item.title}
                </p>
                {item.description ? (
                  <p className="line-clamp-2 text-xs opacity-85">
                    {item.description}
                  </p>
                ) : null}
              </div>
              <div className="shrink-0 text-right text-xs font-medium">
                {item.startTime ? (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" />
                    {item.startTime}
                    {item.endTime ? ` - ${item.endTime}` : ""}
                  </span>
                ) : (
                  <span>All Day</span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
