"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-pastel-cream px-4 py-12 text-center text-foreground">
      <div className="w-full max-w-md rounded-3xl border border-destructive/25 bg-white/95 p-8 shadow-[var(--shadow-card)] dark:bg-card">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-pastel-pink text-[#5D2940]">
          <AlertTriangle className="size-7" />
        </span>
        <h1 className="mt-4 font-heading text-xl font-semibold text-foreground">
          Something Went Wrong
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error.message || "An unexpected client error occurred."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center justify-center rounded-2xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
          >
            <RotateCcw className="mr-1.5 size-4" />
            Try Again
          </button>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-2xl border border-border bg-pastel-cream px-4 text-sm font-medium text-foreground"
          >
            Return Home
          </Link>
        </div>
      </div>
    </main>
  );
}
