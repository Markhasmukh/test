"use client";

import { useState, type ReactNode } from "react";
import { CheckCircle2, MinusCircle, Plus, Sparkles, AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CheckStatus } from "@/types/admin";

export const editorInputClass =
  "min-w-0 h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] font-medium text-[#243332] placeholder:text-[#6C7E7C] transition-colors focus:bg-[#DBE7E5] focus:outline-none focus:ring-2 focus:ring-[#3D5251]/20";

export const editorTextareaClass =
  "min-w-0 w-full rounded-[16px] bg-[#E3ECEB] px-4 py-3 text-[13px] leading-relaxed text-[#243332] placeholder:text-[#6C7E7C] break-words [overflow-wrap:anywhere] transition-colors focus:bg-[#DBE7E5] focus:outline-none focus:ring-2 focus:ring-[#3D5251]/20";

export const editorSelectClass =
  "min-w-0 h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] font-semibold text-[#243332] transition-colors hover:bg-[#DAE5E3] focus:outline-none focus:ring-2 focus:ring-[#3D5251]/20 cursor-pointer";

export function StageSectionCard({
  badge,
  badgeTone = "pine",
  title,
  subtitle,
  actions,
  children,
  className,
}: {
  badge: string;
  badgeTone?: "pine" | "gold" | "teal";
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const pillStyle =
    badgeTone === "gold"
      ? "bg-[#FBF4E4] text-[#9A6F18]"
      : badgeTone === "teal"
        ? "bg-[#E5F2EE] text-[#266B62]"
        : "bg-[#3D5251] text-[#D49E35]";

  return (
    <section
      className={cn(
        "overflow-hidden rounded-[20px] bg-white shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[#CEDCDA] bg-[#F7FAFA] px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={cn(
                "rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.11em]",
                pillStyle
              )}
            >
              {badge}
            </span>
            <h2 className="text-[17px] sm:text-[18px] font-extrabold tracking-tight text-[#243332]">
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className="mt-1.5 text-[12.5px] text-[#6C7E7C]">{subtitle}</p>
          )}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      <div className="p-5 sm:p-6 space-y-4">{children}</div>
    </section>
  );
}

export function StatusPill({ status }: { status: CheckStatus }) {
  if (status === "complete") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F2EE] px-2.5 py-0.5 text-[10.5px] font-bold text-[#266B62] whitespace-nowrap">
        <CheckCircle2 className="h-3 w-3" />
        Complete
      </span>
    );
  }
  if (status === "needs_attention") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FBECE9] px-2.5 py-0.5 text-[10.5px] font-bold text-[#B84739] whitespace-nowrap">
        <AlertTriangle className="h-3 w-3" />
        Needs Attention
      </span>
    );
  }
  if (status === "recommended") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF4E4] px-2.5 py-0.5 text-[10.5px] font-bold text-[#9A6F18] whitespace-nowrap">
        <Sparkles className="h-3 w-3" />
        Recommended
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#EDF2F2] px-2.5 py-0.5 text-[10.5px] font-bold text-[#6C7E7C] whitespace-nowrap">
      <MinusCircle className="h-3 w-3" />
      Not Applicable
    </span>
  );
}

export function ChipListInput({
  label,
  values,
  onChange,
  placeholder,
  emptyLabel = "None added yet.",
  chipTone = "sage",
}: {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  emptyLabel?: string;
  chipTone?: "sage" | "gold";
}) {
  const [draftValue, setDraftValue] = useState("");

  function commitValue() {
    const trimmed = draftValue.trim();
    if (!trimmed) return;
    if (!values.includes(trimmed)) {
      onChange([...values, trimmed]);
    }
    setDraftValue("");
  }

  return (
    <div className="space-y-2">
      <label className="block text-[12px] font-bold text-[#243332]">{label}</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={draftValue}
          onChange={(e) => setDraftValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitValue();
            }
          }}
          placeholder={placeholder}
          className={cn(editorInputClass, "flex-1")}
        />
        <button
          type="button"
          onClick={commitValue}
          className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-[#3D5251] px-4 text-[12px] font-bold text-white hover:bg-[#314342] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5 text-[#D49E35]" />
          Add
        </button>
      </div>
      {values.length === 0 ? (
        <p className="text-[11.5px] text-[#6C7E7C]">{emptyLabel}</p>
      ) : (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {values.map((val, idx) => (
            <span
              key={`${val}-${idx}`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold",
                chipTone === "gold"
                  ? "bg-[#FBF4E4] text-[#9A6F18]"
                  : "bg-[#E3ECEB] text-[#3D5251]"
              )}
            >
              <span className="max-w-[260px] truncate">{val}</span>
              <button
                type="button"
                onClick={() => onChange(values.filter((_, i) => i !== idx))}
                aria-label={`Remove ${val}`}
                className="rounded-full p-0.5 hover:bg-black/10 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function SwitchCard({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[16px] bg-[#F5F8F8] px-4 py-3">
      <div className="min-w-0">
        <p className="text-[12.5px] font-bold text-[#243332]">{label}</p>
        <p className="text-[11px] text-[#6C7E7C]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer",
          checked ? "bg-[#D49E35]" : "bg-[#CEDCDA]"
        )}
      >
        <span
          className={cn(
            "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
            checked ? "translate-x-6" : "translate-x-1"
          )}
        />
      </button>
    </div>
  );
}
