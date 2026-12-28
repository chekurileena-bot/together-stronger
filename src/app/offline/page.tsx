import Link from "next/link";
import { HardDrive, RefreshCw, WifiOff } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function OfflinePage() {
  return (
    <AppShell className="items-center justify-center gap-6">
      <Card className="w-full max-w-md rounded-3xl border border-border/70 bg-white/85 text-center shadow-[var(--shadow-card)] backdrop-blur-sm">
        <CardHeader className="space-y-3">
          <div className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-pastel-peach text-[#543824] shadow-[var(--shadow-soft)]">
            <WifiOff className="size-5" />
          </div>
          <CardTitle className="text-2xl">You are offline</CardTitle>
          <CardDescription>
            This page hasn&apos;t been cached yet, or your device is currently
            disconnected from the internet.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-2xl bg-pastel-cream/90 p-3.5 text-left text-xs leading-relaxed text-muted-foreground">
            <HardDrive className="mt-0.5 size-4 shrink-0 text-primary" />
            <p>
              All your Together Stronger records and photos live locally inside
              this browser&apos;s IndexedDB database and remain safe on this
              device.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2.5">
            <Link
              href="/workspace"
              className="inline-flex h-10 items-center justify-center rounded-2xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Open Workspace
            </Link>
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-2xl border border-border bg-white px-4 text-sm font-medium text-foreground hover:bg-pastel-cream"
            >
              <RefreshCw className="mr-1.5 size-3.5" />
              Try Home
            </Link>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
