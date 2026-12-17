import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ChartCardProps {
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  subtitle,
  badge,
  actions,
  children,
  footer,
  className,
}: ChartCardProps) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-border bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.03)]",
        className
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[16px] font-bold tracking-tight text-ink">
              {title}
            </h2>
            {badge && (
              <span className="rounded-full bg-cobalt-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cobalt">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="mt-0.5 text-[12px] text-muted">{subtitle}</p>
          )}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      <div className="mt-4">{children}</div>
      {footer && (
        <div className="mt-4 border-t border-border pt-3.5">{footer}</div>
      )}
    </section>
  );
}
