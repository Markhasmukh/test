"use client";

import {
  CheckCircle2,
  Compass,
  Eye,
  FileText,
  Megaphone,
  SearchCheck,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { EditorStageKey, StageStatusSummary } from "@/types/admin";

export const EDITOR_STAGES: Array<{
  key: EditorStageKey;
  step: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "strategy", step: "01", label: "Editorial Strategy", shortLabel: "Strategy", icon: Compass },
  { key: "content", step: "02", label: "Article Content", shortLabel: "Content", icon: FileText },
  { key: "search_ai", step: "03", label: "Search & AI Opt.", shortLabel: "Search & AI", icon: SearchCheck },
  { key: "experience_conversion", step: "04", label: "Experience & CRO", shortLabel: "SXO & CRO", icon: Eye },
  { key: "distribution_sem", step: "05", label: "Distribution & SEM", shortLabel: "SEM", icon: Megaphone },
  { key: "review_publish", step: "06", label: "Review & Publish", shortLabel: "Publish", icon: ShieldCheck },
];

export function StageStepper({
  activeStage,
  onSelectStage,
  summaries,
}: {
  activeStage: EditorStageKey;
  onSelectStage: (stage: EditorStageKey) => void;
  summaries: Record<EditorStageKey, StageStatusSummary>;
}) {
  return (
    <nav
      aria-label="Article workflow stages"
      className="rounded-[20px] bg-white p-2 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]"
    >
      <ol className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
        {EDITOR_STAGES.map((stage) => {
          const Icon = stage.icon;
          const active = activeStage === stage.key;
          const sum = summaries[stage.key];
          const allDone = !sum.hasAttention;
          return (
            <li key={stage.key}>
              <button
                type="button"
                onClick={() => onSelectStage(stage.key)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-[14px] px-3 py-2.5 text-left transition-all cursor-pointer",
                  active
                    ? "bg-[#3D5251] text-white shadow-sm"
                    : "bg-[#F5F8F8] text-[#243332] hover:bg-[#E3ECEB]"
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                      active
                        ? "bg-[#D49E35] text-white"
                        : allDone
                          ? "bg-[#E5F2EE] text-[#266B62]"
                          : "bg-white text-[#3D5251]"
                    )}
                  >
                    {allDone && !active ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "text-[9.5px] font-bold uppercase tracking-[0.12em]",
                        active ? "text-[#F4D078]" : "text-[#6C7E7C]"
                      )}
                    >
                      Stage {stage.step}
                    </p>
                    <p className="truncate text-[12px] font-bold leading-tight">
                      {stage.shortLabel}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums",
                    active
                      ? "bg-[#314342] text-[#F4D078]"
                      : allDone
                        ? "bg-[#E5F2EE] text-[#266B62]"
                        : "bg-white text-[#566A68]"
                  )}
                >
                  {sum.completeCount}/{sum.totalCount}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
