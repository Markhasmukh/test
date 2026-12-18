import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  eyebrow: string;
  eyebrowColor?: string;
  title: string;
  description: string;
  actions?: ReactNode;
  statsStrip?: Array<{
    label: string;
    value: string | number;
    dotColor?: string;
  }>;
  className?: string;
}

export function PageHeader({
  eyebrow,
  eyebrowColor = "#3D5251",
  title,
  description,
  actions,
  statsStrip,
  className,
}: PageHeaderProps) {
  const pillAccent = eyebrowColor === "#ff7931ff" ? "#3D5251" : eyebrowColor;
  return (
    <section
      className={cn(
        "relative rounded-[18px] bg-white px-5 py-4.5 sm:px-6 sm:py-5 shadow-[0_8px_28px_-10px_rgba(36,51,50,0.14)]",
        className
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-[#3D5251] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#D49E35]"
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: pillAccent === "#3D5251" ? "#D49E35" : pillAccent }}
                aria-hidden="true"
              />
              {eyebrow}
            </span>
            {statsStrip && statsStrip.length > 0 && (
              <div className="hidden sm:flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#6C7E7C]">
                {statsStrip.map((item) => (
                  <span
                    key={item.label}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#E3ECEB] px-3 py-1"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: item.dotColor ?? "#D49E35" }}
                    />
                    <span className="font-bold text-[#243332] tabular-nums">
                      {item.value}
                    </span>
                    <span className="text-[#566A68]">{item.label}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
          <h1 className="mt-2.5 text-[22px] sm:text-[25px] font-extrabold tracking-tight text-[#243332] leading-tight">
            {title}
          </h1>
          <p className="mt-1 text-[13px] text-[#6C7E7C] max-w-2xl">
            {description}
          </p>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </section>
  );
}
