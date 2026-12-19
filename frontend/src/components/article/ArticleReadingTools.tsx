"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Info,
  Pause,
  Play,
  Printer,
  Send,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ANALYTICS_EVENTS,
  NARRATION_COMPLETE_EVENT,
  trackEvent,
} from "@/lib/analytics";

/* ------------------------------------------------------------------ */
/* Shared                                                               */
/* ------------------------------------------------------------------ */

const SAVED_KEY = "klientyora:saved-articles";
const VOICE_KEY = "klientyora:narration-voice";
const SPEED_KEY = "klientyora:narration-speed";

/** One spoken sentence and the pause that follows it (ms). */
export interface NarrationPiece {
  text: string;
  pauseMs: number;
}

/** Average speaking pace at 1x, used for the time estimate. */
const WORDS_PER_MINUTE = 160;
/** Slightly under 1 sounds less rushed on most engines. */
const BASE_RATE = 0.96;
const SPEEDS = [0.85, 1, 1.15, 1.3] as const;

function formatTime(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Ranks English voices by how natural they usually sound. Neural/"Natural"
 * voices (Edge), Google voices (Chrome, Android), Siri and Premium/Enhanced
 * voices (Apple) come first; old robotic desktop voices come last.
 */
function voiceScore(v: SpeechSynthesisVoice) {
  const name = v.name.toLowerCase();
  let score = 0;
  if (/natural|neural/.test(name)) score += 50;
  if (/premium|enhanced|siri/.test(name)) score += 40;
  if (/google/.test(name)) score += 30;
  if (/online/.test(name)) score += 10;
  if (/\b(ava|samantha|allison|jenny|aria|guy|sonia|ryan|libby|emma|andrew|brian)\b/.test(name)) score += 8;
  if (/\b(david|zira|mark|hazel|george)\b/.test(name) && !/natural|online/.test(name)) score -= 10;
  if (v.lang === "en-US") score += 6;
  else if (v.lang === "en-GB") score += 5;
  else if (v.lang.startsWith("en")) score += 3;
  return score;
}

function englishVoices(): SpeechSynthesisVoice[] {
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith("en"))
    .sort((a, b) => voiceScore(b) - voiceScore(a));
}

const ICON_BTN =
  "flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer";

/** Google "G" mark for the preferred-source button. */
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4 sm:h-[18px] sm:w-[18px]" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* AI Narration: reads the article aloud, sentence by sentence, with    */
/* natural pauses, using the most natural English voice on the device   */
/* ------------------------------------------------------------------ */

function NarrationPlayer({
  pieces,
  articleId,
  articleSlug,
  categorySlug,
}: {
  pieces: NarrationPiece[];
  articleId?: string;
  articleSlug: string;
  categorySlug?: string;
}) {
  const [supported, setSupported] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceName, setVoiceName] = useState<string>("");
  const [speed, setSpeed] = useState<number>(1);
  // Each play/seek gets a new run id; events from older runs are ignored.
  const runId = useRef(0);
  const pauseTimer = useRef<number | undefined>(undefined);

  // Seconds before each piece (speech + pauses), for the time display.
  const offsets = useMemo(() => {
    const acc = [0];
    for (const p of pieces) {
      const speech = (wordCount(p.text) / WORDS_PER_MINUTE) * 60;
      acc.push(acc[acc.length - 1] + speech + p.pauseMs / 1000);
    }
    return acc;
  }, [pieces]);
  const totalSeconds = offsets[pieces.length] / speed;
  const elapsedSeconds = offsets[index] / speed;

  // Load voices (some browsers fill the list asynchronously) and saved prefs.
  useEffect(() => {
    if (!("speechSynthesis" in window)) {
      setSupported(false);
      return;
    }
    const savedSpeed = Number(localStorage.getItem(SPEED_KEY));
    if ((SPEEDS as readonly number[]).includes(savedSpeed)) setSpeed(savedSpeed);
    const load = () => {
      const list = englishVoices();
      setVoices(list);
      setVoiceName((current) => {
        if (current && list.some((v) => v.name === current)) return current;
        const saved = localStorage.getItem(VOICE_KEY);
        if (saved && list.some((v) => v.name === saved)) return saved;
        return list[0]?.name ?? "";
      });
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      runId.current++;
      window.clearTimeout(pauseTimer.current);
      window.speechSynthesis.cancel(); // stop talking when leaving the page
    };
  }, []);

  function stop() {
    runId.current++;
    window.clearTimeout(pauseTimer.current);
    window.speechSynthesis.cancel();
  }

  const speakFrom = useCallback(
    (start: number, voiceToUse: string, rate: number) => {
      stop();
      const myRun = runId.current;
      const synth = window.speechSynthesis;
      const voice = synth.getVoices().find((v) => v.name === voiceToUse) ?? englishVoices()[0];

      const speak = (i: number) => {
        if (myRun !== runId.current) return;
        if (i >= pieces.length) {
          setPlaying(false);
          setIndex(0);
          trackEvent(ANALYTICS_EVENTS.articleEngagement, {
            article_id: articleId,
            article_slug: articleSlug,
            category_slug: categorySlug,
            engagement_type: "narration_complete",
          });
          window.dispatchEvent(
            new CustomEvent(NARRATION_COMPLETE_EVENT, {
              detail: { slug: articleSlug },
            })
          );
          return;
        }
        setIndex(i);
        const u = new SpeechSynthesisUtterance(pieces[i].text);
        u.lang = voice?.lang ?? "en-US";
        if (voice) u.voice = voice;
        u.rate = BASE_RATE * rate;
        u.pitch = 1;
        u.onend = () => {
          if (myRun !== runId.current) return;
          // The pause after each sentence is what makes it sound read, not recited.
          pauseTimer.current = window.setTimeout(() => speak(i + 1), pieces[i].pauseMs / rate);
        };
        u.onerror = (e) => {
          if (myRun !== runId.current) return;
          setPlaying(false);
          if (e.error !== "interrupted" && e.error !== "canceled") setFailed(true);
        };
        synth.speak(u);
      };
      speak(start);
    },
    [articleId, articleSlug, categorySlug, pieces]
  );

  function toggle() {
    if (!supported) return;
    if (playing) {
      stop();
      setPlaying(false);
      return;
    }
    if (voices.length === 0 && englishVoices().length === 0) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setPlaying(true);
    trackEvent(ANALYTICS_EVENTS.articleEngagement, {
      article_id: articleId,
      article_slug: articleSlug,
      category_slug: categorySlug,
      engagement_type: "narration_play",
    });
    speakFrom(index, voiceName, speed);
  }

  function seek(next: number) {
    setIndex(next);
    if (playing) speakFrom(next, voiceName, speed);
  }

  function changeVoice(name: string) {
    setVoiceName(name);
    localStorage.setItem(VOICE_KEY, name);
    if (playing) speakFrom(index, name, speed);
  }

  function changeSpeed(next: number) {
    setSpeed(next);
    localStorage.setItem(SPEED_KEY, String(next));
    if (playing) speakFrom(index, voiceName, next);
  }

  const progress = pieces.length > 1 ? index / (pieces.length - 1) : 0;
  const SELECT =
    "h-6 sm:h-7 cursor-pointer border border-ink/60 bg-white px-1 sm:px-1.5 text-[11px] sm:text-[12px] font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink";

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 sm:gap-x-3 sm:gap-y-2 border-2 border-ink bg-white px-2.5 py-1.5 sm:px-3 sm:py-2 shadow-card">
      {/* Label + info */}
      <div className="flex items-center gap-1">
        <p className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink">AI Narration</p>
        <span className="group relative inline-flex" tabIndex={0} aria-label="About AI Narration">
          <Info className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <span
            role="tooltip"
            className="pointer-events-none absolute left-0 top-5 z-20 w-60 border-2 border-ink bg-white p-2.5 text-[12px] font-medium normal-case leading-snug text-slate-700 opacity-0 shadow-card transition-opacity group-hover:opacity-100 group-focus:opacity-100"
          >
            Read aloud by your device&apos;s own voice. Voices named &quot;Natural&quot;,
            &quot;Google&quot; or &quot;Premium&quot; sound the most human. Times are estimates.
          </span>
        </span>
      </div>

      {/* Play, progress, time */}
      <div className="flex min-w-[180px] flex-1 items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          disabled={!supported}
          aria-label={playing ? "Pause narration" : "Listen to this article"}
          className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-white transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {playing ? (
            <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
          )}
        </button>
        {(!supported || failed) && (
          <span className="text-[12px] font-medium text-crimson">
            {!supported ? "Not supported here" : "No voice available"}
          </span>
        )}
        <input
          type="range"
          min={0}
          max={Math.max(0, pieces.length - 1)}
          step={1}
          value={index}
          onChange={(e) => seek(Number(e.target.value))}
          disabled={!supported}
          aria-label="Narration position"
          aria-valuetext={`${formatTime(elapsedSeconds)} of ${formatTime(totalSeconds)}`}
          className="narration-range min-w-0 flex-1 cursor-pointer disabled:cursor-not-allowed"
          style={{ ["--progress" as string]: `${progress * 100}%` }}
        />
        <span className="shrink-0 font-mono text-[11px] sm:text-[12px] tabular-nums text-slate-600">
          {index > 0 || playing
            ? `${formatTime(elapsedSeconds)}/${formatTime(totalSeconds)}`
            : formatTime(totalSeconds)}
        </span>
      </div>

      {/* Voice + speed */}
      {supported && voices.length > 0 && (
        <div className="flex items-center gap-1.5">
          <select
            value={voiceName}
            onChange={(e) => changeVoice(e.target.value)}
            aria-label="Narration voice"
            className={cn(SELECT, "max-w-[130px] sm:max-w-[150px]")}
          >
            {voices.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name.replace(/^Microsoft\s+/, "").replace(/\s+-\s+English.*$/, "")} ({v.lang})
              </option>
            ))}
          </select>
          <select
            value={speed}
            onChange={(e) => changeSpeed(Number(e.target.value))}
            aria-label="Narration speed"
            className={SELECT}
          >
            {SPEEDS.map((x) => (
              <option key={x} value={x}>
                {x}x
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Toolbar: preferred source on Google, share, print, bookmark          */
/* ------------------------------------------------------------------ */

interface ArticleReadingToolsProps {
  articleId?: string;
  slug: string;
  categorySlug?: string;
  title: string;
  url: string;
  /** Site domain for Google's preferred-source page, e.g. "klientyora.com". */
  domain: string;
  /** The article as spoken sentences with pauses, read one after another. */
  narration: NarrationPiece[];
}

export function ArticleReadingTools({
  articleId,
  slug,
  categorySlug,
  title,
  url,
  domain,
  narration,
}: ArticleReadingToolsProps) {
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      const list: string[] = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "[]");
      setSaved(list.includes(slug));
    } catch {
      setSaved(false);
    }
  }, [slug]);

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 2200);
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        trackEvent(ANALYTICS_EVENTS.shareClick, {
          article_id: articleId,
          article_slug: slug,
          category_slug: categorySlug,
          share_method: "native",
          link_location: "reading_tools",
        });
      } catch {
        /* closed the share sheet */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      flash("Link copied");
      trackEvent(ANALYTICS_EVENTS.shareClick, {
        article_id: articleId,
        article_slug: slug,
        category_slug: categorySlug,
        share_method: "copy_link",
        link_location: "reading_tools",
      });
    } catch {
      flash("Couldn't copy the link");
    }
  }

  function handlePrint() {
    trackEvent(ANALYTICS_EVENTS.articleEngagement, {
      article_id: articleId,
      article_slug: slug,
      category_slug: categorySlug,
      engagement_type: "print",
    });
    window.print();
  }

  function toggleSaved() {
    try {
      const list: string[] = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "[]");
      const next = list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug];
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      const isSaved = next.includes(slug);
      setSaved(isSaved);
      flash(isSaved ? "Saved to your bookmarks" : "Removed from bookmarks");
      trackEvent(ANALYTICS_EVENTS.articleEngagement, {
        article_id: articleId,
        article_slug: slug,
        category_slug: categorySlug,
        engagement_type: isSaved ? "bookmark_add" : "bookmark_remove",
      });
    } catch {
      flash("Bookmarks aren't available in this browser");
    }
  }

  return (
    <div className="mb-9 print:hidden">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <a
          href={`https://www.google.com/preferences/source?q=${encodeURIComponent(domain)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 sm:h-10 shrink-0 items-center gap-1.5 sm:gap-2.5 border-2 border-ink bg-white px-2.5 sm:px-3.5 text-[12px] sm:text-[14px] font-semibold text-ink shadow-card transition-colors hover:bg-ink/5"
        >
          Add to Favourite on Google
          <GoogleG />
        </a>

        <div className="relative flex items-center gap-0.5 sm:gap-1">
          <button type="button" onClick={share} aria-label="Share this article" className={ICON_BTN}>
            <Send className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={handlePrint} aria-label="Print this article" className={ICON_BTN}>
            <Printer className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={toggleSaved}
            aria-pressed={saved}
            aria-label={saved ? "Remove bookmark" : "Bookmark this article"}
            className={ICON_BTN}
          >
            <Bookmark className={cn("h-4 w-4 sm:h-5 sm:w-5", saved && "fill-current")} aria-hidden="true" />
          </button>
          <span
            role="status"
            className={cn(
              "pointer-events-none absolute right-0 top-9 sm:top-11 whitespace-nowrap bg-ink px-2.5 py-1 text-[12px] font-semibold text-white transition-opacity",
              notice ? "opacity-100" : "opacity-0"
            )}
          >
            {notice}
          </span>
        </div>
      </div>

      <div className="mt-3">
        <NarrationPlayer
          pieces={narration}
          articleId={articleId}
          articleSlug={slug}
          categorySlug={categorySlug}
        />
      </div>
    </div>
  );
}
