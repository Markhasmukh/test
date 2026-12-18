import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface WizardFieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  rightLabel?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function WizardField({
  label,
  htmlFor,
  hint,
  error,
  required,
  rightLabel,
  children,
  className,
}: WizardFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="block text-[13.5px] font-semibold text-[#111C1B]"
        >
          {label}
          {required && (
            <span className="ml-1 font-bold text-[#C81E1E]" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {rightLabel}
      </div>
      {children}
      {error ? (
        <p className="text-[12.5px] font-semibold text-[#B91C1C]">{error}</p>
      ) : hint ? (
        <p className="text-[12.5px] leading-snug text-[#455655]">{hint}</p>
      ) : null}
    </div>
  );
}
