"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  WIZARD_STEPS,
  type StepVisualState,
  type WizardStepNumber,
} from "./wizardTypes";

interface StepSidebarProps {
  currentStep: WizardStepNumber;
  stepStates: Record<WizardStepNumber, StepVisualState>;
  onSelectStep: (step: WizardStepNumber) => void;
}

export function StepSidebar({
  currentStep,
  stepStates,
  onSelectStep,
}: StepSidebarProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const completedCount = WIZARD_STEPS.filter(
    (s) => stepStates[s.number] === "completed"
  ).length;
  const activeDef = WIZARD_STEPS.find((s) => s.number === currentStep)!;
  const progressPct = Math.round((completedCount / WIZARD_STEPS.length) * 100);

  return (
    <aside className="lg:w-[228px] shrink-0">
      {/* Mobile / Tablet Compact Step Bar (< lg) */}
      <div className="lg:hidden rounded-[12px] border border-[#D3DFDD] bg-white">
        <button
          type="button"
          onClick={() => setMobileExpanded((v) => !v)}
          aria-expanded={mobileExpanded}
          className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[#3D5251] text-[11px] font-bold text-[#D49E35] tabular-nums">
              {activeDef.code}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                Step {activeDef.code} of 09 · {completedCount}/9 done
              </p>
              <p className="truncate text-[13px] font-bold text-[#243332]">
                {activeDef.shortTitle}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-[8px] bg-[#F5F8F8] px-2.5 py-1 text-[11.5px] font-semibold text-[#3D5251] shrink-0">
            Steps
            {mobileExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </span>
        </button>

        {mobileExpanded && (
          <nav
            aria-label="Article creation steps"
            className="border-t border-[#E4ECEB] p-2"
          >
            <StepList
              stepStates={stepStates}
              onSelectStep={(step) => {
                onSelectStep(step);
                setMobileExpanded(false);
              }}
            />
          </nav>
        )}
      </div>

      {/* Desktop Compact Vertical Step Navigation (lg+) */}
      <div className="hidden lg:block lg:sticky lg:top-[72px] rounded-[14px] border border-[#D3DFDD] bg-white p-2.5 shadow-[0_6px_20px_-12px_rgba(36,51,50,0.12)]">
        <div className="px-2 pt-1 pb-2.5 border-b border-[#E4ECEB]">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#6C7E7C]">
            <span>Article Steps</span>
            <span className="text-[#3D5251] tabular-nums">
              {completedCount}/9
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E4ECEB]">
            <div
              className="h-full rounded-full bg-[#D49E35] transition-all duration-300"
              style={{ width: `${Math.max(6, progressPct)}%` }}
            />
          </div>
        </div>

        <nav aria-label="Article creation steps" className="mt-2">
          <StepList stepStates={stepStates} onSelectStep={onSelectStep} />
        </nav>
      </div>
    </aside>
  );
}

function StepList({
  stepStates,
  onSelectStep,
}: {
  stepStates: Record<WizardStepNumber, StepVisualState>;
  onSelectStep: (step: WizardStepNumber) => void;
}) {
  return (
    <ol className="space-y-0.5">
      {WIZARD_STEPS.map((step) => {
        const state = stepStates[step.number];
        const isCurrent = state === "current";
        const isCompleted = state === "completed";

        return (
          <li key={step.number}>
            <button
              type="button"
              onClick={() => onSelectStep(step.number)}
              aria-current={isCurrent ? "step" : undefined}
              title={step.title}
              data-step-number={step.number}
              data-step-state={state}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors cursor-pointer",
                isCurrent
                  ? "bg-[#3D5251] text-white"
                  : isCompleted
                    ? "text-[#243332] hover:bg-[#F3F7F6]"
                    : "text-[#566A68] hover:bg-[#F5F8F8] hover:text-[#243332]"
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold tabular-nums transition-colors",
                  isCurrent
                    ? "bg-[#D49E35] text-white"
                    : isCompleted
                      ? "bg-[#E5F2EE] text-[#2B8A5E]"
                      : "bg-[#EDF2F2] text-[#6C7E7C]"
                )}
              >
                {isCompleted ? (
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                ) : (
                  step.code
                )}
              </span>

              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block truncate text-[12.5px] leading-snug",
                    isCurrent
                      ? "font-bold text-white"
                      : isCompleted
                        ? "font-semibold text-[#243332]"
                        : "font-medium"
                  )}
                >
                  {step.shortTitle}
                </span>
              </span>

              {isCurrent && (
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D49E35]"
                  aria-hidden="true"
                />
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
