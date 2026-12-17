import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StatCardProps {
  label: string;
  value: string | number;
  delta?: string;
  deltaTone?: "positive" | "negative" | "neutral";
  context?: string;
  icon: LucideIcon;
  accentColor: string;
  variant?: "accent-bar" | "tinted" | "clean-spark";
  sparkline?: number[];
  className?: string;
}

function MiniSparkline({ points, color }: { points: number[]; color: string }) {
  if (points.length < 2) return null;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = Math.max(1, max - min);
  const width = 72;
  const height = 26;
  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * width;
    const y = height - ((p - min) / range) * (height - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(" ")}
      />
    </svg>
  );
}

export function StatCard({
  label,
  value,
  delta,
  deltaTone = "positive",
  context,
  icon: Icon,
  accentColor,
  variant = "accent-bar",
  sparkline,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border p-4 transition-shadow hover:shadow-[0_10px_24px_-14px_rgba(17,24,39,0.2)]",
        variant === "tinted" ? "bg-gradient-to-br from-white to-cobalt-soft/55" : "bg-white",
        className
      )}
    >
      {variant === "accent-bar" && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3px]"
          style={{ backgroundColor: accentColor }}
        />
      )}

      <div className="flex items-start justify-between gap-2">
        <span className="text-[12px] font-semibold text-muted">{label}</span>
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
          style={{
            backgroundColor: `${accentColor}18`,
            color: accentColor,
          }}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-2.5 flex items-end justify-between gap-2">
        <div>
          <p className="text-[26px] font-bold leading-none tracking-tight text-ink tabular-nums">
            {value}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
            {delta && (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tabular-nums",
                  deltaTone === "positive" && "bg-emerald-50 text-success",
                  deltaTone === "negative" && "bg-rose-50 text-danger",
                  deltaTone === "neutral" && "bg-slate-100 text-slate-600"
                )}
              >
                {deltaTone === "positive" && (
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                )}
                {deltaTone === "negative" && (
                  <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                )}
                {delta}
              </span>
            )}
            {context && <span className="text-muted truncate">{context}</span>}
          </div>
        </div>
        {sparkline && <MiniSparkline points={sparkline} color={accentColor} />}
      </div>
    </div>
  );
}
