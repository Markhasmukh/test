import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatCardTone =
  | "navy"
  | "cobalt"
  | "emerald"
  | "amber"
  | "violet"
  | "teal"
  | "cyan"
  | "coral";

export interface StatCardProps {
  label: string;
  value: string | number;
  delta?: string;
  deltaTone?: "positive" | "negative" | "neutral";
  context?: string;
  icon: LucideIcon;
  accentColor?: string;
  tone?: StatCardTone;
  sparkline?: number[];
  progressPct?: number;
  className?: string;
}

const TONE_MAP: Record<
  StatCardTone,
  {
    accent: string;
    cardBg: string;
    border: string;
    titleColor: string;
    valueColor: string;
    mutedColor: string;
    iconBg: string;
    iconColor: string;
    dark?: boolean;
  }
> = {
  navy: {
    accent: "#D49E35",
    cardBg: "bg-[#3D5251]",
    border: "border-transparent",
    titleColor: "text-[#BFD0CE]",
    valueColor: "text-white",
    mutedColor: "text-[#9FB5B2]",
    iconBg: "rgba(212, 158, 53, 0.22)",
    iconColor: "#D49E35",
    dark: true,
  },
  cobalt: {
    accent: "#E3ECEB",
    cardBg: "bg-[#314342]",
    border: "border-transparent",
    titleColor: "text-[#BFD0CE]",
    valueColor: "text-white",
    mutedColor: "text-[#9FB5B2]",
    iconBg: "#D49E35",
    iconColor: "#FFFFFF",
    dark: true,
  },
  emerald: {
    accent: "#2F7D75",
    cardBg: "bg-white",
    border: "border-transparent",
    titleColor: "text-[#6C7E7C]",
    valueColor: "text-[#243332]",
    mutedColor: "text-[#6C7E7C]",
    iconBg: "#E3ECEB",
    iconColor: "#3D5251",
  },
  amber: {
    accent: "#D49E35",
    cardBg: "bg-white",
    border: "border-transparent",
    titleColor: "text-[#6C7E7C]",
    valueColor: "text-[#243332]",
    mutedColor: "text-[#6C7E7C]",
    iconBg: "#FBF4E4",
    iconColor: "#D49E35",
  },
  violet: {
    accent: "#3D5251",
    cardBg: "bg-[#F6FAF9]",
    border: "border-[#D9E4E2]",
    titleColor: "text-[#5B6E6C]",
    valueColor: "text-[#243332]",
    mutedColor: "text-[#6C7E7C]",
    iconBg: "#3D5251",
    iconColor: "#D49E35",
  },
  teal: {
    accent: "#3D5251",
    cardBg: "bg-white",
    border: "border-transparent",
    titleColor: "text-[#6C7E7C]",
    valueColor: "text-[#243332]",
    mutedColor: "text-[#6C7E7C]",
    iconBg: "#E3ECEB",
    iconColor: "#2F7D75",
  },
  cyan: {
    accent: "#D49E35",
    cardBg: "bg-[#FBF4E4]/75",
    border: "border-[#ECDAA8]",
    titleColor: "text-[#7A6128]",
    valueColor: "text-[#243332]",
    mutedColor: "text-[#8C7440]",
    iconBg: "#D49E35",
    iconColor: "#FFFFFF",
  },
  coral: {
    accent: "#C95D4E",
    cardBg: "bg-white",
    border: "border-transparent",
    titleColor: "text-[#6C7E7C]",
    valueColor: "text-[#243332]",
    mutedColor: "text-[#6C7E7C]",
    iconBg: "#FBECE9",
    iconColor: "#C95D4E",
  },
};

function MiniSparkline({ points, color }: { points: number[]; color: string }) {
  if (points.length < 2) return null;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = Math.max(1, max - min);
  const width = 76;
  const height = 28;
  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * width;
    const y = height - ((p - min) / range) * (height - 5) - 2.5;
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
        strokeWidth="2.2"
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
  tone = "emerald",
  sparkline,
  progressPct,
  className,
}: StatCardProps) {
  const style = TONE_MAP[tone];
  const barColor = accentColor ?? style.accent;

  return (
    <div
      className={cn(
        "relative flex flex-col justify-between rounded-[16px] border p-4.5 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.14)] transition-transform duration-150 hover:-translate-y-0.5",
        style.cardBg,
        style.border,
        className
      )}
    >

      <div className="flex items-start justify-between gap-2.5">
        <span className={cn("text-[11px] font-bold uppercase tracking-[0.11em]", style.titleColor)}>
          {label}
        </span>
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
          style={{
            backgroundColor: style.iconBg,
            color: style.iconColor,
          }}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p
            className={cn(
              "text-[26px] font-extrabold leading-none tracking-tight tabular-nums",
              style.valueColor
            )}
          >
            {value}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            {delta && (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-bold tabular-nums",
                  style.dark
                    ? "bg-[#D49E35]/20 text-[#F4D078]"
                    : deltaTone === "positive"
                      ? "bg-[#E3ECEB] text-[#2F7D75]"
                      : deltaTone === "negative"
                        ? "bg-[#FBECE9] text-[#C95D4E]"
                        : "bg-[#E3ECEB] text-[#243332]"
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
            {context && (
              <span className={cn("truncate font-medium", style.mutedColor)}>
                {context}
              </span>
            )}
          </div>
        </div>
        {sparkline && <MiniSparkline points={sparkline} color={barColor} />}
      </div>

      {progressPct !== undefined && (
        <div
          className={cn(
            "mt-3 h-1.5 w-full overflow-hidden rounded-full",
            style.dark ? "bg-white/15" : "bg-black/8"
          )}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.max(8, Math.min(100, progressPct))}%`,
              backgroundColor: barColor,
            }}
          />
        </div>
      )}
    </div>
  );
}
