"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export interface TocItem {
  id: string;
  heading: string;
}

export function ArticleTableOfContents({
  items,
  accentHex,
}: {
  items: TocItem[];
  accentHex: string;
}) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");

  useEffect(() => {
    if (items.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      { rootMargin: "-90px 0px -65% 0px", threshold: 0.1 }
    );

    for (const item of items) {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Table of contents"
      className="rounded-2xl border-2 border-ink bg-white p-5"
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
        On This Page
      </p>
      <ul className="mt-3 space-y-2 text-xs leading-snug">
        {items.map((item) => {
          const isActive = activeId === item.id;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                onClick={() => setActiveId(item.id)}
                className={cn(
                  "block border-l-2 pl-3 py-1 transition-colors",
                  isActive
                    ? "font-semibold text-slate-900"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                )}
                style={isActive ? { borderColor: accentHex } : undefined}
              >
                {item.heading}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
