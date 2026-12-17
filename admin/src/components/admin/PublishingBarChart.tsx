"use client";

import { useState } from "react";
import type { TrafficPoint } from "@/types/admin";
import { cn } from "@/lib/utils";

interface PublishingBarChartProps {
  data: TrafficPoint[];
  targetPerBucket?: number;
}

export function PublishingBarChart({
  data,
  targetPerBucket = 5,
}: PublishingBarChartProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const maxVal = Math.max(...data.map((d) => d.publishedCount), targetPerBucket, 4);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-[12px]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span className="h-2.5 w-2.5 rounded-sm bg-violet" aria-hidden="true" />
            Articles Published
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-muted">
            <span
              className="h-0.5 w-4 border-t-2 border-dashed border-amber"
              aria-hidden="true"
            />
            Target ({targetPerBucket})
          </span>
        </div>
        {hovered !== null && data[hovered] && (
          <span className="rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet tabular-nums">
            {data[hovered].label}: {data[hovered].publishedCount} articles
          </span>
        )}
      </div>

      <div className="relative flex h-[196px] items-end gap-2 border-b border-border pt-6 pb-1">
        {/* Editorial target line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-amber/75"
          style={{
            bottom: `${Math.min(92, (targetPerBucket / maxVal) * 86)}%`,
          }}
        />

        {data.map((item, idx) => {
          const pct = Math.max(8, Math.round((item.publishedCount / maxVal) * 100));
          const metTarget = item.publishedCount >= targetPerBucket;
          return (
            <div
              key={item.label}
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
              className="group relative flex flex-1 flex-col items-center justify-end h-full"
            >
              <span
                className={cn(
                  "mb-1 text-[10px] font-bold tabular-nums transition-opacity",
                  hovered === idx ? "opacity-100 text-ink" : "opacity-75 text-muted"
                )}
              >
                {item.publishedCount}
              </span>
              <div className="flex w-full max-w-[30px] flex-1 items-end">
                <div
                  className={cn(
                    "w-full rounded-t-md transition-all duration-200",
                    metTarget
                      ? "bg-violet group-hover:bg-cobalt"
                      : "bg-violet/65 group-hover:bg-violet"
                  )}
                  style={{ height: `${pct}%` }}
                  title={`${item.label}: ${item.publishedCount} published`}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        {data.map((item, idx) => (
          <span
            key={item.label}
            className="flex-1 truncate text-center text-[10px] font-medium text-muted"
          >
            {data.length <= 8 || idx % 2 === 0 || idx === data.length - 1
              ? item.label
              : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
