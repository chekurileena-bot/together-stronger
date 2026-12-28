"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  ExternalLink,
  Pencil,
  Shield,
  Star,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { tasksRepository } from "@/lib/database/repositories/tasks.repository";
import type { CalendarEventRecord } from "@/lib/database/schema";
import type { CalendarItem } from "../logic";

interface CalendarDetailsModalProps {
  item: CalendarItem | null;
  femaleName: string;
  maleName: string;
  onClose: () => void;
  onEditPersonalEvent: (event: CalendarEventRecord) => void;
}

export function CalendarDetailsModal({
  item,
  femaleName,
  maleName,
  onClose,
  onEditPersonalEvent,
}: CalendarDetailsModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!item) return null;

  const assigneeLabel =
    item.assignedTo === "both"
      ? "Both Partners"
      : item.assignedTo === "female"
        ? femaleName
        : maleName;

  async function handleConfirmDelete() {
    if (!item?.editablePersonalEvent) return;
    setDeleting(true);
    try {
      await tasksRepository.calendarEvents.delete(item.editablePersonalEvent.id);
      setConfirmDelete(false);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Calendar item details"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-3xl border border-border bg-popover p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
                {item.category}
              </Badge>
              <Badge
                variant="outline"
                className="rounded-full text-[11px] font-medium"
              >
                {item.statusLabel}
              </Badge>
              {item.isImportant ? (
                <Badge className="rounded-full bg-pastel-pink text-[#5D2940]">
                  <Star className="mr-1 size-3" />
                  Important
                </Badge>
              ) : null}
            </div>
            <h2 className="font-heading text-xl font-semibold text-foreground">
              {item.title}
            </h2>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              setConfirmDelete(false);
              onClose();
            }}
            aria-label="Close details"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="space-y-3 rounded-2xl border border-border bg-card/70 p-4 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="size-4 shrink-0 text-primary" />
            <span>{item.date}</span>
            {item.startTime ? (
              <>
                <Clock className="ml-2 size-4 shrink-0 text-primary" />
                <span>
                  {item.startTime}
                  {item.endTime ? ` - ${item.endTime}` : ""}
                </span>
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <User className="size-3.5" />
              {assigneeLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 capitalize">
              <Shield className="size-3.5" />
              {item.visibility}
            </span>
          </div>

          {item.description ? (
            <p className="text-sm text-foreground">{item.description}</p>
          ) : null}

          {item.notes ? (
            <div className="rounded-xl bg-pastel-cream/70 p-3 text-xs text-foreground dark:bg-muted/40">
              <p className="mb-0.5 font-medium text-muted-foreground">Notes</p>
              <p>{item.notes}</p>
            </div>
          ) : null}
        </div>

        {confirmDelete ? (
          <div className="mt-4 rounded-2xl border border-destructive/30 bg-pastel-pink/70 p-3 text-xs text-[#6B2532]">
            <p className="font-semibold">
              Delete this personal calendar event?
            </p>
            <p className="mt-0.5">
              This action removes the event from your local browser storage.
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Keep Event
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </Button>
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          {item.editablePersonalEvent ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const target = item.editablePersonalEvent!;
                  onClose();
                  onEditPersonalEvent(target);
                }}
              >
                <Pencil className="mr-1.5 size-3.5" />
                Edit Event
              </Button>
              {!confirmDelete ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:bg-pastel-pink/50"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="mr-1.5 size-3.5" />
                  Delete
                </Button>
              ) : null}
            </div>
          ) : (
            <Link
              href={item.href}
              onClick={onClose}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
            >
              <ExternalLink className="size-3.5" />
              Open Source Record
            </Link>
          )}

          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
