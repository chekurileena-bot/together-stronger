import { cn } from "@/lib/utils";

interface LoadingStateProps {
  variant?: "card" | "list" | "chart";
  className?: string;
}

export function LoadingState({
  variant = "card",
  className,
}: LoadingStateProps) {
  if (variant === "list") {
    return (
      <div className={cn("space-y-2.5", className)} aria-busy="true">
        {[1, 2, 3].map((row) => (
          <div
            key={row}
            className="h-14 w-full animate-pulse rounded-2xl bg-pastel-cream/80 dark:bg-muted/30"
          />
        ))}
      </div>
    );
  }

  if (variant === "chart") {
    return (
      <div
        className={cn(
          "h-56 w-full animate-pulse rounded-2xl bg-pastel-lavender/35 dark:bg-muted/30",
          className,
        )}
        aria-busy="true"
      />
    );
  }

  return (
    <div
      className={cn(
        "h-40 w-full animate-pulse rounded-3xl bg-white/60 dark:bg-card/50",
        className,
      )}
      aria-busy="true"
    />
  );
}
