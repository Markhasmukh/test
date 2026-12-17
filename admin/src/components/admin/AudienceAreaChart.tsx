"use client";

import { useState } from "react";
import type { TrafficPoint } from "@/types/admin";
import { formatNumber } from "@/lib/utils";

interface AudienceAreaChartProps {
  data: TrafficPoint[];
  height?: number;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function AudienceAreaChart({ data, height = 240 }: AudienceAreaChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length === 0) return null;

  const svgWidth = 680;
  const svgHeight = height;
  const padLeft = 46;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const maxVal = Math.max(...data.map((d) => d.pageViews), 100);
  const niceMax = Math.ceil((maxVal * 1.12) / 500) * 500;

  const getX = (idx: number) =>
    data.length === 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (data.length - 1)) * plotW;
  const getY = (val: number) => padTop + plotH - (val / niceMax) * plotH;

  const viewPoints = data.map((d, i) => ({ x: getX(i), y: getY(d.pageViews) }));
  const visitorPoints = data.map((d, i) => ({
    x: getX(i),
    y: getY(d.uniqueVisitors),
  }));

  const viewPath = buildSmoothPath(viewPoints);
  const visitorPath = buildSmoothPath(visitorPoints);

  const areaPath = `${viewPath} L ${viewPoints[viewPoints.length - 1].x.toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${viewPoints[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const visitorAreaPath = `${visitorPath} L ${visitorPoints[
    visitorPoints.length - 1
  ].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${visitorPoints[0].x.toFixed(
    1
  )} ${(padTop + plotH).toFixed(1)} Z`;

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const activeIdx = hoverIdx ?? data.length - 1;
  const activeItem = data[activeIdx];
  const activeX = getX(activeIdx);

  return (
    <div className="relative select-none">
      {/* Legend + active readout */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span className="h-2.5 w-2.5 rounded-full bg-cobalt" aria-hidden="true" />
            Page Views
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span className="h-2.5 w-2.5 rounded-full bg-teal" aria-hidden="true" />
            Unique Visitors
          </span>
        </div>
        {activeItem && (
          <div className="flex items-center gap-3 rounded-lg border border-border bg-canvas/80 px-2.5 py-1 text-[11px] tabular-nums">
            <span className="font-semibold text-ink">{activeItem.label}</span>
            <span className="text-cobalt font-semibold">
              {formatNumber(activeItem.pageViews)} views
            </span>
            <span className="text-teal font-semibold">
              {formatNumber(activeItem.uniqueVisitors)} visitors
            </span>
          </div>
        )}
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label="Audience page views and unique visitors trend chart"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="viewsAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#315BFF" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#315BFF" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="visitorsAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#12A594" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#12A594" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal grid lines */}
          {gridTicks.map((t) => {
            const val = Math.round(niceMax * t);
            const y = getY(val);
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="#E7EAF1"
                  strokeDasharray={t === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#778196] text-[10px]"
                >
                  {val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : val}
                </text>
              </g>
            );
          })}

          {/* Area fills */}
          <path d={areaPath} fill="url(#viewsAreaGrad)" />
          <path d={visitorAreaPath} fill="url(#visitorsAreaGrad)" />

          {/* Smooth lines */}
          <path
            d={viewPath}
            fill="none"
            stroke="#315BFF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d={visitorPath}
            fill="none"
            stroke="#12A594"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Crosshair */}
          {hoverIdx !== null && (
            <line
              x1={activeX}
              y1={padTop}
              x2={activeX}
              y2={padTop + plotH}
              stroke="#315BFF"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.55"
            />
          )}

          {/* Data points + X axis labels + hover hit columns */}
          {data.map((item, idx) => {
            const x = getX(idx);
            const yV = getY(item.pageViews);
            const yU = getY(item.uniqueVisitors);
            const isActive = hoverIdx === idx;
            const showLabel =
              data.length <= 8 || idx % 2 === 0 || idx === data.length - 1;
            const sliceW = plotW / Math.max(1, data.length - 1);

            return (
              <g key={item.label}>
                {showLabel && (
                  <text
                    x={x}
                    y={svgHeight - 8}
                    textAnchor="middle"
                    className="fill-[#778196] text-[10px]"
                  >
                    {item.label}
                  </text>
                )}
                <circle
                  cx={x}
                  cy={yV}
                  r={isActive ? 5 : 3}
                  fill="#FFFFFF"
                  stroke="#315BFF"
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <circle
                  cx={x}
                  cy={yU}
                  r={isActive ? 4.5 : 2.5}
                  fill="#FFFFFF"
                  stroke="#12A594"
                  strokeWidth={isActive ? 2.5 : 1.8}
                />
                <rect
                  x={x - sliceW / 2}
                  y={padTop}
                  width={sliceW}
                  height={plotH + padBottom}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(idx)}
                  onFocus={() => setHoverIdx(idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
