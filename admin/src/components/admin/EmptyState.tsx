import type { LucideIcon } from "lucide-react";
import { FileSearch } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon = FileSearch,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[18px] border border-dashed border-[#CEDCDA] bg-white px-6 py-12 text-center shadow-[0_8px_24px_-10px_rgba(36,51,50,0.10)]",
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E3ECEB] text-[#3D5251]">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-[15px] font-bold text-[#243332]">{title}</h3>
      <p className="mt-1 max-w-md text-[13px] leading-relaxed text-[#6C7E7C]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
