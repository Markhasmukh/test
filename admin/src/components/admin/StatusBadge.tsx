import type { ArticleStatus, AuthorStatus } from "@/types/admin";
import { cn } from "@/lib/utils";

type BadgeTone = ArticleStatus | AuthorStatus | "live" | "ended" | "active_sub" | "unsubscribed" | "invited";

const STATUS_STYLES: Record<
  BadgeTone,
  { label: string; wrapper: string; dot: string }
> = {
  published: {
    label: "Published",
    wrapper: "bg-[#E5F2EE] text-[#266B62] border-[#C6E1DA]",
    dot: "bg-[#2F7D75]",
  },
  draft: {
    label: "Draft",
    wrapper: "bg-[#E8EFEE] text-[#4C5F5D] border-[#D3DFDD]",
    dot: "bg-[#7A8E8C]",
  },
  scheduled: {
    label: "Scheduled",
    wrapper: "bg-[#FBF4E4] text-[#9A6F18] border-[#ECCF8E]",
    dot: "bg-[#D49E35]",
  },
  in_review: {
    label: "In Review",
    wrapper: "bg-[#FFF5DF] text-[#9C6C14] border-[#EED093]",
    dot: "bg-[#D49E35]",
  },
  archived: {
    label: "Archived",
    wrapper: "bg-[#EDF2F2] text-[#6C7E7C] border-[#D3DFDD]",
    dot: "bg-[#8B9D9B]",
  },
  active: {
    label: "Active",
    wrapper: "bg-[#E5F2EE] text-[#266B62] border-[#C6E1DA]",
    dot: "bg-[#2F7D75]",
  },
  guest: {
    label: "Guest",
    wrapper: "bg-[#FBF4E4] text-[#9A6F18] border-[#ECCF8E]",
    dot: "bg-[#D49E35]",
  },
  inactive: {
    label: "Inactive",
    wrapper: "bg-[#EDF2F2] text-[#6C7E7C] border-[#D3DFDD]",
    dot: "bg-[#8B9D9B]",
  },
  live: {
    label: "Live",
    wrapper: "bg-[#FBECE9] text-[#B84739] border-[#F0C8C2]",
    dot: "bg-[#C95D4E] animate-pulse",
  },
  ended: {
    label: "Ended",
    wrapper: "bg-[#E8EFEE] text-[#566A68] border-[#D3DFDD]",
    dot: "bg-[#7A8E8C]",
  },
  active_sub: {
    label: "Active",
    wrapper: "bg-[#E5F2EE] text-[#266B62] border-[#C6E1DA]",
    dot: "bg-[#2F7D75]",
  },
  unsubscribed: {
    label: "Unsubscribed",
    wrapper: "bg-[#EDF2F2] text-[#6C7E7C] border-[#D3DFDD]",
    dot: "bg-[#8B9D9B]",
  },
  invited: {
    label: "Invited",
    wrapper: "bg-[#FBF4E4] text-[#9A6F18] border-[#ECCF8E]",
    dot: "bg-[#D49E35]",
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
