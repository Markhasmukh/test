import { cn } from "@/lib/utils";

interface EmptySectionProps {
  message?: string;
  className?: string;
  /** For sections on dark backgrounds. */
  dark?: boolean;
}

/**
 * Placeholder shown inside a section that has no articles yet, so the
 * section (and the page layout) always stays in place.
 */
export function EmptySection({ message = "No articles here yet. New stories will appear soon.", className, dark = false }: EmptySectionProps) {
  return (
    <div
      role="status"
      className={cn(
        "rounded-2xl border-2 border-dashed p-10 text-center",
        dark ? "border-white/40 bg-white/5" : "border-ink/40 bg-slate-50",
        className
      )}
    >
      <p className={cn("text-sm font-medium", dark ? "text-white/80" : "text-slate-700")}>{message}</p>
    </div>
  );
}
