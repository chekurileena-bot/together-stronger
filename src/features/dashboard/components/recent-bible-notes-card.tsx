"use client";

import Link from "next/link";
import { BookMarked } from "lucide-react";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { BibleNoteRecord } from "@/lib/database/schema";

interface RecentBibleNotesCardProps {
  notes: BibleNoteRecord[];
}

export function RecentBibleNotesCard({ notes }: RecentBibleNotesCardProps) {
  return (
    <Card className="rounded-3xl border border-border/70 bg-white/90 shadow-[var(--shadow-card)] dark:bg-card">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Recent Bible Notes"
          subtitle="Latest study insights & sermon takeaways"
          icon={<BookMarked className="size-4" />}
          accentClassName="bg-pastel-blue text-[#1F3A5F]"
          action={
            <Link
              href="/bible-notes"
              className="inline-flex h-8 items-center justify-center rounded-xl bg-pastel-blue px-3 text-xs font-semibold text-[#1F3A5F] transition-opacity hover:opacity-90"
            >
              Open Notes
            </Link>
          }
        />

        {notes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-white/75 p-4 text-xs text-muted-foreground dark:bg-card/60">
            No Bible notes recorded yet. Open Bible Notes to save your first
            study reflection.
          </div>
        ) : (
          <div className="space-y-2.5">
            {notes.slice(0, 4).map((note) => (
              <Link
                key={note.id}
                href="/bible-notes"
                className="block rounded-2xl border border-border/60 bg-white/80 p-3 transition-colors hover:bg-pastel-cream/70 dark:bg-background/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {note.title}
                  </p>
                  <Badge className="rounded-full bg-pastel-blue text-[10px] text-[#1F3A5F]">
                    {note.category}
                  </Badge>
                </div>
                <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                  {note.passage ? `${note.passage} · ` : ""}
                  {note.content}
                </p>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
