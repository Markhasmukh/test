import { cn } from "@/lib/utils";

export function LoadingState({
  rows = 5,
  label = "Loading editorial workspace...",
  className,
}: {
  rows?: number;
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn(
        "rounded-lg border border-border bg-white p-5 space-y-3 shadow-sm",
        className
      )}
    >
      <div className="flex items-center justify-between gap-4 pb-2 border-b border-border">
        <div className="h-4 w-44 animate-pulse rounded bg-slate-200" />
        <div className="h-8 w-28 animate-pulse rounded-lg bg-slate-200" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 py-1.5">
          <div className="h-10 w-14 animate-pulse rounded-lg bg-slate-200 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-3/5 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-2/5 animate-pulse rounded bg-slate-100" />
          </div>
          <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
