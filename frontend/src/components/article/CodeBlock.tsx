"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { ANALYTICS_EVENTS, trackEvent } from "@/lib/analytics";

interface CodeBlockProps {
  language: string;
  filename?: string;
  code: string;
  articleId?: string;
  articleSlug?: string;
  categorySlug?: string;
}

export function CodeBlock({
  language,
  filename,
  code,
  articleId,
  articleSlug,
  categorySlug,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      if (articleSlug) {
        trackEvent(ANALYTICS_EVENTS.articleEngagement, {
          article_id: articleId,
          article_slug: articleSlug,
          category_slug: categorySlug,
          engagement_type: "code_copy",
          code_language: language,
        });
      }
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="my-6 overflow-hidden border border-slate-800 bg-[#0B1120] text-slate-100 shadow-lg">
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#0F172A] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <span className=" bg-white/10 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-blue-300">
            {language}
          </span>
          {filename && (
            <span className="font-mono text-slate-400">{filename}</span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/20 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed font-mono text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}
