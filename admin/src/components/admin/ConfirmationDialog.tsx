"use client";

import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConfirmationDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "primary";
  details?: Array<{ label: string; value: string }>;
}

export function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  details,
}: ConfirmationDialogProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#243332]/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div
        className="w-full max-w-md rounded-[20px] bg-white p-6 shadow-[0_24px_50px_-14px_rgba(36,51,50,0.32)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                variant === "danger"
                  ? "bg-[#FBECE9] text-[#C95D4E]"
                  : "bg-[#FBF4E4] text-[#D49E35]"
              )}
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="confirm-dialog-title"
                className="text-[16px] font-bold text-ink"
              >
                {title}
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1 text-muted hover:bg-slate-100 hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {details && details.length > 0 && (
          <dl className="mt-4 divide-y divide-border rounded-xl border border-border bg-canvas/70 px-3.5 py-1 text-[12px]">
            {details.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3 py-2">
                <dt className="font-medium text-muted">{item.label}</dt>
                <dd className="font-semibold text-ink text-right truncate max-w-[240px]">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-full bg-[#E3ECEB] px-5 text-[12.5px] font-bold text-[#3D5251] hover:bg-[#D4E2E0] cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={cn(
              "h-9 rounded-full px-5 text-[12.5px] font-bold text-white transition-colors cursor-pointer",
              variant === "danger"
                ? "bg-[#C95D4E] hover:bg-[#B24C3E]"
                : "bg-[#D49E35] hover:bg-[#BA8726]"
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
