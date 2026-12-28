import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  accentClassName?: string;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  accentClassName = "bg-pastel-cream text-foreground",
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/80 bg-pastel-cream/55 px-4 py-6 text-center dark:bg-card/40",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex size-10 items-center justify-center rounded-2xl shadow-xs",
          accentClassName,
        )}
      >
        {icon}
      </span>
      <div className="max-w-xs space-y-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
