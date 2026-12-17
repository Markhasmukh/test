"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FilterOption {
  value: string;
  label: string;
}

interface FilterDropdownProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  ariaLabel?: string;
  className?: string;
}

export function FilterDropdown({
  label,
  value,
  onChange,
  options,
  ariaLabel,
  className,
}: FilterDropdownProps) {
  return (
    <div className={cn("relative inline-flex items-center", className)}>
      {label && (
        <span className="mr-2 text-[12px] font-medium text-muted whitespace-nowrap">
          {label}
        </span>
      )}
      <div className="relative w-full">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={ariaLabel ?? label ?? "Filter"}
          className="h-9 w-full appearance-none rounded-lg border border-border bg-white pl-3 pr-8 text-[13px] font-medium text-ink transition-colors hover:border-slate-300 focus:border-cobalt focus:outline-none cursor-pointer"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
