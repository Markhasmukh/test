import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ChartCardProps {
  title: string;
  subtitle?: string;
  badge?: string;
  accentColor?: string;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  subtitle,
  badge,
  accentColor = "#D49E35",
  actions,
  children,
  footer,
  className,
}: ChartCardProps) {
  const dotColor = accentColor === "#315BFF" ? "#D49E35" : accentColor;
  return (
    <section
      className={cn(
        "relative rounded-[18px] bg-white p-5 sm:p-6 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]",
        className
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: dotColor }}
              aria-hidden="true"
            />
            <h2 className="text-[17px] sm:text-[18px] font-extrabold tracking-tight text-[#243332]">
              {title}
            </h2>
            {badge && (
              <span className="rounded-full bg-[#E3ECEB] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.11em] text-[#3D5251]">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="mt-1 pl-4 text-[12px] text-[#6C7E7C]">{subtitle}</p>
          )}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      <div className="mt-4">{children}</div>
      {footer && (
        <div className="mt-4 border-t border-dashed border-[#CEDCDA] pt-3.5">{footer}</div>
      )}
    </section>
  );
}
