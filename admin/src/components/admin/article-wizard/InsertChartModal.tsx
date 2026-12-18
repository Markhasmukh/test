"use client";

import { useEffect, useRef, useState } from "react";
import { ChartColumnIncreasing, Plus, Trash2, X } from "lucide-react";

interface ChartRow {
  label: string;
  value: number;
}

interface InsertChartModalProps {
  open: boolean;
  onClose: () => void;
  onInsertChart: (dataUrl: string, title: string) => void;
}

const CHART_THEMES = [
  { label: "Klientyora Teal", primary: "#314342", accent: "#D49E35" },
  { label: "Cobalt Blue", primary: "#1D4ED8", accent: "#0F766E" },
  { label: "Forest & Ink", primary: "#15803D", accent: "#334155" },
  { label: "Crimson & Slate", primary: "#DC2626", accent: "#475569" },
] as const;

export function InsertChartModal({
  open,
  onClose,
  onInsertChart,
}: InsertChartModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [title, setTitle] = useState("Quarterly Adoption Share (%)");
  const [chartType, setChartType] = useState<"vertical" | "horizontal">(
    "vertical"
  );
  const [themeIdx, setThemeIdx] = useState(0);
  const [rows, setRows] = useState<ChartRow[]>([
    { label: "Q1", value: 42 },
    { label: "Q2", value: 58 },
    { label: "Q3", value: 74 },
    { label: "Q4", value: 91 },
  ]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!open || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = 900;
    const height = 460;
    canvas.width = width;
    canvas.height = height;

    const theme = CHART_THEMES[themeIdx] ?? CHART_THEMES[0];
    const cleanRows = rows.filter((r) => r.label.trim());
    const maxVal = Math.max(10, ...cleanRows.map((r) => Math.max(0, r.value)));

    // Crisp white editorial background
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "#DCE5E4";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, width - 2, height - 2);

    // Title
    ctx.fillStyle = "#111C1B";
    ctx.font = "bold 24px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(title.trim() || "Editorial Data Chart", 42, 48);

    ctx.fillStyle = "#5B6D6B";
    ctx.font = "500 14px system-ui, sans-serif";
    ctx.fillText("Klientyora Data Visualization", 42, 72);

    if (cleanRows.length === 0) return;

    if (chartType === "vertical") {
      const padLeft = 72;
      const padRight = 48;
      const padTop = 104;
      const padBottom = 68;
      const plotW = width - padLeft - padRight;
      const plotH = height - padTop - padBottom;

      // Grid lines
      ctx.font = "12px system-ui, sans-serif";
      for (let step = 0; step <= 4; step++) {
        const y = padTop + (plotH * step) / 4;
        const tickVal = Math.round(maxVal * (1 - step / 4));
        ctx.strokeStyle = "#E8EFEE";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();

        ctx.fillStyle = "#455655";
        ctx.textAlign = "right";
        ctx.fillText(String(tickVal), padLeft - 12, y + 4);
      }

      const slotW = plotW / cleanRows.length;
      const barW = Math.min(72, Math.max(24, slotW * 0.52));

      cleanRows.forEach((row, idx) => {
        const barH = Math.max(4, (Math.max(0, row.value) / maxVal) * plotH);
        const x = padLeft + slotW * idx + (slotW - barW) / 2;
        const y = padTop + plotH - barH;

        ctx.fillStyle = idx % 2 === 0 ? theme.primary : theme.accent;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, [6, 6, 0, 0]);
        ctx.fill();

        ctx.fillStyle = "#111C1B";
        ctx.font = "bold 14px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(String(row.value), x + barW / 2, y - 10);

        ctx.fillStyle = "#374847";
        ctx.font = "600 13px system-ui, sans-serif";
        ctx.fillText(
          row.label.slice(0, 14),
          x + barW / 2,
          padTop + plotH + 24
        );
      });
    } else {
      const padLeft = 160;
      const padRight = 72;
      const padTop = 104;
      const padBottom = 38;
      const plotW = width - padLeft - padRight;
      const plotH = height - padTop - padBottom;

      const slotH = plotH / cleanRows.length;
      const barH = Math.min(36, Math.max(18, slotH * 0.55));

      cleanRows.forEach((row, idx) => {
        const barW = Math.max(6, (Math.max(0, row.value) / maxVal) * plotW);
        const y = padTop + slotH * idx + (slotH - barH) / 2;

        ctx.fillStyle = "#111C1B";
        ctx.font = "600 14px system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(row.label.slice(0, 18), padLeft - 14, y + barH / 2 + 5);

        ctx.fillStyle = idx % 2 === 0 ? theme.primary : theme.accent;
        ctx.beginPath();
        ctx.roundRect(padLeft, y, barW, barH, [0, 6, 6, 0]);
        ctx.fill();

        ctx.fillStyle = "#111C1B";
        ctx.font = "bold 14px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(String(row.value), padLeft + barW + 10, y + barH / 2 + 5);
      });
    }
  }, [open, title, chartType, themeIdx, rows]);

  if (!open) return null;

  function handleInsert() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    onInsertChart(dataUrl, title.trim() || "Data Chart");
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0B1120]/65 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Insert Chart"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[12px] border border-[#A9BDBB] bg-white text-[#111C1B] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#D8E3E1] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#314342] text-[#F4D078]">
              <ChartColumnIncreasing className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-[15px] font-bold text-[#111C1B]">
                Insert Data Chart
              </h2>
              <p className="text-[12px] text-[#455655]">
                Configure values below to insert a clean editorial chart image.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chart builder"
            className="rounded-lg p-1.5 text-[#455655] hover:bg-[#EDF3F2] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-4 overflow-y-auto p-5 lg:grid-cols-[290px_1fr]">
          {/* Controls */}
          <div className="space-y-3">
            <div>
              <label className="block text-[12px] font-bold text-[#111C1B] mb-1">
                Chart Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-9 w-full rounded-[7px] border border-[#8DA5A3] bg-white px-2.5 text-[13px] font-medium text-[#111C1B] focus:outline-none focus:border-[#314342]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setChartType("vertical")}
                className={`rounded-md border px-2.5 py-1.5 text-[12px] font-semibold cursor-pointer ${
                  chartType === "vertical"
                    ? "border-[#314342] bg-[#314342] text-white"
                    : "border-[#CBD8D6] bg-white text-[#243332]"
                }`}
              >
                Column Chart
              </button>
              <button
                type="button"
                onClick={() => setChartType("horizontal")}
                className={`rounded-md border px-2.5 py-1.5 text-[12px] font-semibold cursor-pointer ${
                  chartType === "horizontal"
                    ? "border-[#314342] bg-[#314342] text-white"
                    : "border-[#CBD8D6] bg-white text-[#243332]"
                }`}
              >
                Bar Chart
              </button>
            </div>

            <div>
              <label className="block text-[12px] font-bold text-[#111C1B] mb-1">
                Palette
              </label>
              <select
                value={themeIdx}
                onChange={(e) => setThemeIdx(Number(e.target.value))}
                className="h-9 w-full rounded-[7px] border border-[#8DA5A3] bg-white px-2.5 text-[13px] font-medium text-[#111C1B]"
              >
                {CHART_THEMES.map((t, i) => (
                  <option key={t.label} value={i}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#111C1B]">
                  Data Series
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRows((prev) => [
                      ...prev,
                      { label: `Item ${prev.length + 1}`, value: 50 },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#3D5251] hover:underline cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Add Row
                </button>
              </div>
              {rows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={row.label}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, label: e.target.value } : r
                        )
                      )
                    }
                    placeholder="Label"
                    className="h-8 min-w-0 flex-1 rounded border border-[#A9BDBB] px-2 text-[12.5px]"
                  />
                  <input
                    type="number"
                    value={row.value}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r, i) =>
                          i === idx
                            ? { ...r, value: Number(e.target.value) || 0 }
                            : r
                        )
                      )
                    }
                    className="h-8 w-20 rounded border border-[#A9BDBB] px-2 text-[12.5px] tabular-nums"
                  />
                  {rows.length > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove row"
                      className="rounded p-1 text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Live Preview */}
          <div className="flex items-center justify-center rounded-[10px] border border-[#D8E3E1] bg-[#F5F8F8] p-3">
            <canvas
              ref={canvasRef}
              className="w-full max-w-[440px] rounded border border-[#D8E3E1] bg-white shadow-sm"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#D8E3E1] bg-white px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#A9BDBB] bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#374847] hover:bg-[#EDF3F2] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleInsert}
            className="rounded-lg bg-[#314342] px-4 py-1.5 text-[12.5px] font-bold text-white hover:bg-[#243332] cursor-pointer"
          >
            Insert Chart into Article
          </button>
        </div>
      </div>
    </div>
  );
}
