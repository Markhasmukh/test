"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Crop as CropIcon,
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ImageCropModalProps {
  open: boolean;
  imageSrc: string;
  onClose: () => void;
  onApplyCrop: (croppedDataUrl: string) => void;
}

interface NormalizedCrop {
  x: number;
  y: number;
  w: number;
  h: number;
}

const ASPECT_PRESETS: Array<{ label: string; ratio: number | null }> = [
  { label: "Freeform", ratio: null },
  { label: "16:9 Wide", ratio: 16 / 9 },
  { label: "4:3 Standard", ratio: 4 / 3 },
  { label: "3:2 Editorial", ratio: 3 / 2 },
  { label: "1:1 Square", ratio: 1 },
];

type DragMode = "move" | "nw" | "ne" | "sw" | "se" | null;

export function ImageCropModal({
  open,
  imageSrc,
  onClose,
  onApplyCrop,
}: ImageCropModalProps) {
  const transformedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sourceImgRef = useRef<HTMLImageElement | null>(null);

  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [dims, setDims] = useState({ width: 0, height: 0 });
  const [crop, setCrop] = useState<NormalizedCrop>({
    x: 0.05,
    y: 0.05,
    w: 0.9,
    h: 0.9,
  });
  const [errorMsg, setErrorMsg] = useState("");

  const dragStateRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    startCrop: NormalizedCrop;
    stageRect: DOMRect;
  } | null>(null);

  // Load source image when modal opens
  useEffect(() => {
    if (!open || !imageSrc) return;
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setAspectRatio(null);
    setErrorMsg("");
    setCrop({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });

    let cancelled = false;
    const img = new window.Image();
    if (/^https?:\/\//i.test(imageSrc)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      if (cancelled) return;
      sourceImgRef.current = img;
      setDims({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      if (cancelled) return;
      setErrorMsg(
        "This remote image blocks cross-origin editing. Upload a local file or use a Klientyora library asset to crop."
      );
    };
    img.src = imageSrc;

    return () => {
      cancelled = true;
    };
  }, [open, imageSrc]);

  // Render rotated + flipped canvas whenever transform changes
  useEffect(() => {
    const img = sourceImgRef.current;
    if (!open || !img || !img.naturalWidth) return;

    const rot90 = rotation === 90 || rotation === 270;
    const outW = rot90 ? img.naturalHeight : img.naturalWidth;
    const outH = rot90 ? img.naturalWidth : img.naturalHeight;

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();

    transformedCanvasRef.current = canvas;
    setDims({ width: outW, height: outH });

    try {
      setPreviewUrl(canvas.toDataURL("image/png"));
    } catch {
      setErrorMsg(
        "Browser security prevents exporting pixels from this external image URL."
      );
    }
  }, [open, imageSrc, rotation, flipH, flipV]);

  const applyAspectPreset = useCallback(
    (ratio: number | null) => {
      setAspectRatio(ratio);
      if (!ratio || dims.width === 0 || dims.height === 0) return;

      const maxNormW = 0.86;
      let w = maxNormW;
      let h = (w * dims.width) / (ratio * dims.height);
      if (h > 0.86) {
        h = 0.86;
        w = (h * ratio * dims.height) / dims.width;
      }
      setCrop({
        x: Math.max(0, (1 - w) / 2),
        y: Math.max(0, (1 - h) / 2),
        w: Math.min(1, w),
        h: Math.min(1, h),
      });
    },
    [dims.width, dims.height]
  );

  // Pointer drag handlers for moving & resizing the crop box
  useEffect(() => {
    function onPointerMove(e: PointerEvent) {
      const ds = dragStateRef.current;
      if (!ds || !ds.mode || dims.width === 0 || dims.height === 0) return;

      const dx = (e.clientX - ds.startX) / ds.stageRect.width;
      const dy = (e.clientY - ds.startY) / ds.stageRect.height;
      const s = ds.startCrop;
      const minSize = 0.08;

      if (ds.mode === "move") {
        setCrop({
          x: Math.max(0, Math.min(1 - s.w, s.x + dx)),
          y: Math.max(0, Math.min(1 - s.h, s.y + dy)),
          w: s.w,
          h: s.h,
        });
        return;
      }

      let x = s.x;
      let y = s.y;
      let w = s.w;
      let h = s.h;

      if (ds.mode === "se") {
        w = Math.max(minSize, Math.min(1 - s.x, s.w + dx));
        h = Math.max(minSize, Math.min(1 - s.y, s.h + dy));
      } else if (ds.mode === "sw") {
        const nextX = Math.max(0, Math.min(s.x + s.w - minSize, s.x + dx));
        w = s.x + s.w - nextX;
        x = nextX;
        h = Math.max(minSize, Math.min(1 - s.y, s.h + dy));
      } else if (ds.mode === "ne") {
        const nextY = Math.max(0, Math.min(s.y + s.h - minSize, s.y + dy));
        h = s.y + s.h - nextY;
        y = nextY;
        w = Math.max(minSize, Math.min(1 - s.x, s.w + dx));
      } else if (ds.mode === "nw") {
        const nextX = Math.max(0, Math.min(s.x + s.w - minSize, s.x + dx));
        const nextY = Math.max(0, Math.min(s.y + s.h - minSize, s.y + dy));
        w = s.x + s.w - nextX;
        h = s.y + s.h - nextY;
        x = nextX;
        y = nextY;
      }

      if (aspectRatio) {
        h = (w * dims.width) / (aspectRatio * dims.height);
        if (y + h > 1) {
          h = 1 - y;
          w = (h * aspectRatio * dims.height) / dims.width;
        }
        if (x + w > 1) {
          w = 1 - x;
          h = (w * dims.width) / (aspectRatio * dims.height);
        }
      }

      setCrop({
        x: Math.max(0, x),
        y: Math.max(0, y),
        w: Math.max(minSize, Math.min(1 - x, w)),
        h: Math.max(minSize, Math.min(1 - y, h)),
      });
    }

    function onPointerUp() {
      dragStateRef.current = null;
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [aspectRatio, dims.width, dims.height]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  function startDrag(mode: DragMode, e: React.PointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    const stageRect = stageRef.current?.getBoundingClientRect();
    if (!stageRect) return;
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
      stageRect,
    };
  }

  function handleSaveCrop() {
    const srcCanvas = transformedCanvasRef.current;
    if (!srcCanvas || dims.width === 0 || dims.height === 0) return;

    const sx = Math.max(0, Math.round(crop.x * dims.width));
    const sy = Math.max(0, Math.round(crop.y * dims.height));
    const sw = Math.max(16, Math.min(dims.width - sx, Math.round(crop.w * dims.width)));
    const sh = Math.max(
      16,
      Math.min(dims.height - sy, Math.round(crop.h * dims.height))
    );

    const outCanvas = document.createElement("canvas");
    outCanvas.width = sw;
    outCanvas.height = sh;
    const ctx = outCanvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
    try {
      const dataUrl = outCanvas.toDataURL("image/png");
      onApplyCrop(dataUrl);
      onClose();
    } catch {
      setErrorMsg(
        "Unable to crop this remote image because its server blocks CORS access."
      );
    }
  }

  const outPxW = Math.round(crop.w * dims.width);
  const outPxH = Math.round(crop.h * dims.height);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0B1120]/70 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Crop and Transform Image"
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[12px] border border-[#A9BDBB] bg-white text-[#111C1B] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#D8E3E1] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#314342] text-[#F4D078]">
              <CropIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[15px] font-bold text-[#111C1B]">
                Crop, Rotate &amp; Adjust Image
              </h2>
              <p className="text-[12px] text-[#455655]">
                Drag corners to crop or rotate/flip before inserting back into your article.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close crop dialog"
            className="rounded-lg p-1.5 text-[#455655] hover:bg-[#EDF3F2] hover:text-[#111C1B] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Transform Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4ECEB] bg-[#F8FAFA] px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11.5px] font-bold text-[#374847] mr-1">
              Ratio:
            </span>
            {ASPECT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyAspectPreset(preset.ratio)}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer",
                  aspectRatio === preset.ratio
                    ? "border-[#314342] bg-[#314342] text-white"
                    : "border-[#CBD8D6] bg-white text-[#243332] hover:bg-[#EDF3F2]"
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setRotation((r) => (((r + 270) % 360) as 0 | 90 | 180 | 270))
              }
              title="Rotate Left 90°"
              className="inline-flex items-center gap-1 rounded-md border border-[#CBD8D6] bg-white px-2 py-1 text-[11.5px] font-semibold text-[#243332] hover:bg-[#EDF3F2] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>90° L</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))
              }
              title="Rotate Right 90°"
              className="inline-flex items-center gap-1 rounded-md border border-[#CBD8D6] bg-white px-2 py-1 text-[11.5px] font-semibold text-[#243332] hover:bg-[#EDF3F2] cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>90° R</span>
            </button>
            <button
              type="button"
              onClick={() => setFlipH((v) => !v)}
              title="Flip Horizontal"
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11.5px] font-semibold cursor-pointer",
                flipH
                  ? "border-[#314342] bg-[#314342] text-white"
                  : "border-[#CBD8D6] bg-white text-[#243332] hover:bg-[#EDF3F2]"
              )}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setFlipV((v) => !v)}
              title="Flip Vertical"
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11.5px] font-semibold cursor-pointer",
                flipV
                  ? "border-[#314342] bg-[#314342] text-white"
                  : "border-[#CBD8D6] bg-white text-[#243332] hover:bg-[#EDF3F2]"
              )}
            >
              <FlipVertical2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Stage */}
        <div className="flex flex-1 items-center justify-center overflow-auto bg-[#1B2524] p-5 min-h-[300px]">
          {errorMsg ? (
            <div className="max-w-md rounded-lg border border-[#F59E0B]/40 bg-white p-4 text-center text-[13px] font-medium text-[#111C1B]">
              {errorMsg}
            </div>
          ) : previewUrl ? (
            <div
              ref={stageRef}
              className="relative inline-block max-h-[420px] select-none overflow-hidden shadow-lg"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Crop preview"
                draggable={false}
                className="block max-h-[420px] max-w-full w-auto object-contain"
              />

              {/* Translucent dark mask outside crop area using box-shadow */}
              <div
                onPointerDown={(e) => startDrag("move", e)}
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.w * 100}%`,
                  height: `${crop.h * 100}%`,
                  boxShadow: "0 0 0 9999px rgba(11, 17, 32, 0.62)",
                }}
                className="absolute cursor-move border-2 border-[#F4D078]"
              >
                {/* Rule of thirds guides */}
                <span className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/30" />
                <span className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/30" />
                <span className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/30" />
                <span className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/30" />

                {/* 4 Corner Handles */}
                <button
                  type="button"
                  aria-label="Crop handle top left"
                  onPointerDown={(e) => startDrag("nw", e)}
                  className="absolute -left-2 -top-2 h-4 w-4 rounded-sm border border-[#111C1B] bg-[#F4D078] cursor-nwse-resize"
                />
                <button
                  type="button"
                  aria-label="Crop handle top right"
                  onPointerDown={(e) => startDrag("ne", e)}
                  className="absolute -right-2 -top-2 h-4 w-4 rounded-sm border border-[#111C1B] bg-[#F4D078] cursor-nesw-resize"
                />
                <button
                  type="button"
                  aria-label="Crop handle bottom left"
                  onPointerDown={(e) => startDrag("sw", e)}
                  className="absolute -bottom-2 -left-2 h-4 w-4 rounded-sm border border-[#111C1B] bg-[#F4D078] cursor-nesw-resize"
                />
                <button
                  type="button"
                  aria-label="Crop handle bottom right"
                  onPointerDown={(e) => startDrag("se", e)}
                  className="absolute -bottom-2 -right-2 h-4 w-4 rounded-sm border border-[#111C1B] bg-[#F4D078] cursor-nwse-resize"
                />
              </div>
            </div>
          ) : (
            <p className="text-[13px] text-white/75">Loading image...</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D8E3E1] bg-white px-5 py-3">
          <span className="font-mono text-[12px] font-semibold text-[#374847]">
            {dims.width > 0
              ? `Output: ${outPxW} × ${outPxH} px`
              : "Calculating dimensions..."}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRotation(0);
                setFlipH(false);
                setFlipV(false);
                setAspectRatio(null);
                setCrop({ x: 0, y: 0, w: 1, h: 1 });
              }}
              className="rounded-lg border border-[#A9BDBB] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#243332] hover:bg-[#EDF3F2] cursor-pointer"
            >
              Reset Full Image
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#A9BDBB] bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#374847] hover:bg-[#EDF3F2] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={Boolean(errorMsg) || dims.width === 0}
              onClick={handleSaveCrop}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#314342] px-4 py-1.5 text-[12.5px] font-bold text-white hover:bg-[#243332] disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5 text-[#F4D078]" />
              <span>Apply Crop</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
