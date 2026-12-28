import { HardDrive, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface LocalStorageNoticeProps {
  className?: string;
}

export function LocalStorageNotice({ className }: LocalStorageNoticeProps) {
  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-3 rounded-3xl border border-border/70 bg-pastel-peach/70 p-4 text-sm text-[#543824] shadow-[var(--shadow-soft)]",
        className,
      )}
    >
      <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-[#543824]">
        <HardDrive className="size-4" />
      </span>
      <div className="space-y-1">
        <p className="flex items-center gap-1.5 font-semibold">
          <Info className="size-3.5" />
          Local Device Storage Only
        </p>
        <p className="leading-relaxed">
          Your information is stored on this device and browser. It does not
          automatically synchronize with another phone or computer.
        </p>
      </div>
    </div>
  );
}
