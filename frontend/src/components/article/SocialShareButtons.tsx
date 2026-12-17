"use client";

import { useState } from "react";
import { Check, Link2, Linkedin, Share2 } from "lucide-react";

interface SocialShareButtonsProps {
  title: string;
  url: string;
}

export function SocialShareButtons({ title, url }: SocialShareButtonsProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  // Native share sheet where available (phones, Safari, Edge); otherwise
  // fall back to copying the link so the button always does something.
  async function handleShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        /* share sheet closed */
      }
      return;
    }
    await handleCopy();
  }

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Share article">
      <button
        type="button"
        onClick={handleShare}
        aria-label="Share this article"
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border-2 border-ink bg-ink px-3 text-xs font-semibold text-white transition-colors hover:bg-ink/85"
      >
        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
        Share
      </button>

      <a
        href={`https://x.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on X"
        className="inline-flex h-8 items-center justify-center rounded-full border-2 border-ink bg-white px-3 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors"
      >
        𝕏
      </a>

      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on LinkedIn"
        className="inline-flex h-8 items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors"
      >
        <Linkedin className="h-3.5 w-3.5" aria-hidden="true" />
        <span>LinkedIn</span>
      </a>

      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy article link"
        className="inline-flex h-8 items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span className="text-emerald-700">Copied</span>
          </>
        ) : (
          <>
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy Link</span>
          </>
        )}
      </button>
    </div>
  );
}
