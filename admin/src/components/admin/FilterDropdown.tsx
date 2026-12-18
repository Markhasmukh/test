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
          className="h-10 w-full appearance-none rounded-full bg-[#E3ECEB] pl-4 pr-9 text-[12.5px] font-semibold text-[#243332] transition-colors hover:bg-[#D7E4E2] focus:outline-none focus:ring-2 focus:ring-[#3D5251]/15 cursor-pointer"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#3D5251]"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
