"use client";

import { CalendarDays, Link2, Lock, Pencil, Tag, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { BibleNoteRecord, SavedVerseRecord } from "@/lib/database/schema";

interface BibleNoteReaderDialogProps {
  note: BibleNoteRecord | null;
  linkedVerse?: SavedVerseRecord | null;
  profileLabel: string;
  onClose: () => void;
  onEdit: (note: BibleNoteRecord) => void;
}

export function BibleNoteReaderDialog({
  note,
  linkedVerse,
  profileLabel,
  onClose,
  onEdit,
}: BibleNoteReaderDialogProps) {
  if (!note) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Reading note: ${note.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-2xl rounded-3xl border border-border bg-popover p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="rounded-full bg-pastel-blue text-[#1F3A5F]">
                {note.category}
              </Badge>
              {note.passage ? (
                <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
                  {note.passage}
                </Badge>
              ) : null}
              <Badge variant="outline" className="rounded-full text-[11px]">
                {profileLabel}
              </Badge>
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
            <h2 className="font-heading text-2xl font-semibold text-foreground">
              {note.title}
            </h2>
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="size-3.5" />
              {note.date}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close note reader"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-border bg-white/80 dark:bg-card"
          >
            <X className="size-4" />
          </button>
        </div>

        {linkedVerse ? (
          <div className="mt-4 rounded-2xl border border-border/60 bg-pastel-lavender/40 p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#3B3054]">
              <Link2 className="size-3.5" />
              Linked Verse · {linkedVerse.reference}
            </p>
            <blockquote className="mt-1.5 font-heading text-base leading-relaxed text-foreground">
              &ldquo;{linkedVerse.text}&rdquo;
            </blockquote>
          </div>
        ) : null}

        <div className="mt-5 whitespace-pre-wrap rounded-2xl bg-white/80 p-5 text-sm leading-7 text-foreground dark:bg-card/80">
          {note.content}
        </div>

        {note.tags.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <Tag className="size-3.5 text-muted-foreground" />
            {note.tags.map((tag) => (
              <Badge
                key={tag}
                variant="outline"
                className="rounded-full bg-pastel-cream/75 text-[11px]"
              >
                #{tag}
              </Badge>
            ))}
          </div>
        ) : null}

        <div className="mt-6 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onClose();
              onEdit(note);
            }}
            className="rounded-2xl"
          >
            <Pencil className="mr-1.5 size-4" />
            Edit Note
          </Button>
          <Button
            type="button"
            onClick={onClose}
            className="rounded-2xl bg-pastel-blue text-[#1F3A5F]"
          >
            Done Reading
          </Button>
        </div>
      </div>
    </div>
  );
}
