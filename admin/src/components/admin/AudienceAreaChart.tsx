"use client";

import { useState } from "react";
import type { TrafficPoint } from "@/types/admin";
import { cn, formatNumber } from "@/lib/utils";

interface AudienceAreaChartProps {
  data: TrafficPoint[];
  height?: number;
  dark?: boolean;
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

export function AudienceAreaChart({
  data,
  height = 230,
  dark = false,
}: AudienceAreaChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length === 0) return null;

  const svgWidth = 680;
  const svgHeight = height;
  const padLeft = 44;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 28;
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

  const primaryStroke = "#D49E35";
  const secondaryStroke = dark ? "#A9C4C1" : "#3D5251";
  const gridStroke = dark ? "rgba(255,255,255,0.12)" : "#DCE6E4";
  const axisFill = dark ? "#B8C9C7" : "#6C7E7C";
  const pointBg = dark ? "#3D5251" : "#FFFFFF";

  return (
    <div className="relative select-none">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
        <div className="flex items-center gap-4">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 font-semibold",
              dark ? "text-white" : "text-ink"
            )}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-[#D49E35]" aria-hidden="true" />
            Page Views
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 font-semibold",
              dark ? "text-[#C5D6D4]" : "text-ink"
            )}
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: secondaryStroke }}
              aria-hidden="true"
            />
            Visitors
          </span>
        </div>
        {activeItem && (
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-full px-3 py-1 text-[11px] font-bold tabular-nums",
              dark
                ? "bg-[#314342] text-white"
                : "bg-[#E3ECEB] text-[#243332]"
            )}
          >
            <span>{activeItem.label}</span>
            <span className="text-[#D49E35]">
              {formatNumber(activeItem.pageViews)} views
            </span>
            <span className={dark ? "text-[#B8C9C7]" : "text-[#3D5251]"}>
              {formatNumber(activeItem.uniqueVisitors)} vis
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
            <linearGradient id="goldAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D49E35" stopOpacity={dark ? "0.28" : "0.22"} />
              <stop offset="100%" stopColor="#D49E35" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="pineAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={secondaryStroke} stopOpacity="0.18" />
              <stop offset="100%" stopColor={secondaryStroke} stopOpacity="0.01" />
            </linearGradient>
          </defs>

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
                  stroke={gridStroke}
                  strokeDasharray={t === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill={axisFill}
                  className="text-[10px]"
                >
                  {val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : val}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#goldAreaGrad)" />
          <path d={visitorAreaPath} fill="url(#pineAreaGrad)" />

          <path
            d={viewPath}
            fill="none"
            stroke={primaryStroke}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d={visitorPath}
            fill="none"
            stroke={secondaryStroke}
            strokeWidth="2"
            strokeLinecap="round"
          />

          {hoverIdx !== null && (
            <line
              x1={activeX}
              y1={padTop}
              x2={activeX}
              y2={padTop + plotH}
              stroke="#D49E35"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.65"
            />
          )}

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
                    fill={axisFill}
                    className="text-[10px]"
                  >
                    {item.label}
                  </text>
                )}
                <circle
                  cx={x}
                  cy={yV}
                  r={isActive ? 5 : 3}
                  fill={pointBg}
                  stroke={primaryStroke}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <circle
                  cx={x}
                  cy={yU}
                  r={isActive ? 4.5 : 2.5}
                  fill={pointBg}
                  stroke={secondaryStroke}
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
