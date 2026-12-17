"use client";

import { useEffect, useState } from "react";
import { formatIST } from "@/lib/time";

function relative(iso: string, now: number) {
  const diff = now - new Date(iso).getTime();
  // Scheduled/future times (or a reader's clock that is behind): exact time.
  if (diff < 0) return formatIST(iso);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} minute${min === 1 ? "" : "s"} ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hour${hr === 1 ? "" : "s"} ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day} day${day === 1 ? "" : "s"} ago`;
  return formatIST(iso);
}

/**
 * Shows "2 hours ago" in the reader's browser (refreshing every minute).
 * Pages are built ahead of time, so the server renders the exact time.
 */
export function TimeAgo({ iso, className }: { iso: string; className?: string }) {
  const [label, setLabel] = useState(() => formatIST(iso));
  useEffect(() => {
    const tick = () => setLabel(relative(iso, Date.now()));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [iso]);
  return (
    <time dateTime={iso} title={formatIST(iso)} className={className}>
      {label}
    </time>
  );
}
