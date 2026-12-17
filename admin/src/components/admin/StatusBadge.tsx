import type { ArticleStatus, AuthorStatus } from "@/types/admin";
import { cn } from "@/lib/utils";

type BadgeTone = ArticleStatus | AuthorStatus | "live" | "ended" | "active_sub" | "unsubscribed" | "invited";

const STATUS_STYLES: Record<
  BadgeTone,
  { label: string; wrapper: string; dot: string }
> = {
  published: {
    label: "Published",
    wrapper: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-success",
  },
  draft: {
    label: "Draft",
    wrapper: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
  },
  scheduled: {
    label: "Scheduled",
    wrapper: "bg-cobalt-soft text-cobalt border-cobalt/20",
    dot: "bg-cobalt",
  },
  in_review: {
    label: "In Review",
    wrapper: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-warning",
  },
  archived: {
    label: "Archived",
    wrapper: "bg-slate-100/70 text-slate-500 border-slate-200/80",
    dot: "bg-slate-400",
  },
  active: {
    label: "Active",
    wrapper: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-success",
  },
  guest: {
    label: "Guest",
    wrapper: "bg-violet-50 text-violet-700 border-violet-200",
    dot: "bg-violet",
  },
  inactive: {
    label: "Inactive",
    wrapper: "bg-slate-100 text-slate-500 border-slate-200",
    dot: "bg-slate-400",
  },
  live: {
    label: "Live",
    wrapper: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-danger animate-pulse",
  },
  ended: {
    label: "Ended",
    wrapper: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
  },
  active_sub: {
    label: "Active",
    wrapper: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-success",
  },
  unsubscribed: {
    label: "Unsubscribed",
    wrapper: "bg-slate-100 text-slate-500 border-slate-200",
    dot: "bg-slate-400",
  },
  invited: {
    label: "Invited",
    wrapper: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-warning",
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: BadgeTone;
  className?: string;
}) {
  const cfg = STATUS_STYLES[status] ?? STATUS_STYLES.draft;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap",
        cfg.wrapper,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", cfg.dot)} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
