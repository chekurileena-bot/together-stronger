import Link from "next/link";
import { ArrowLeft, Calendar, HeartHandshake } from "lucide-react";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-pastel-cream px-4 py-12 text-center text-foreground">
      <div className="w-full max-w-md rounded-3xl border border-border/80 bg-white/90 p-8 shadow-[var(--shadow-card)] dark:bg-card">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054]">
          <HeartHandshake className="size-7" />
        </span>
        <h1 className="mt-4 font-heading text-2xl font-semibold text-foreground">
          Page Not Found
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          That page isn&apos;t in Together Stronger. Your local IndexedDB
          records remain safely stored on this device.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-2xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
          >
            <ArrowLeft className="mr-1.5 size-4" />
            Dashboard
          </Link>
          <Link
            href="/calendar"
            className="inline-flex h-10 items-center justify-center rounded-2xl border border-border bg-pastel-cream px-4 text-sm font-medium text-foreground hover:bg-pastel-lavender/40"
          >
            <Calendar className="mr-1.5 size-4" />
            Calendar
          </Link>
        </div>
      </div>
    </main>
  );
}
