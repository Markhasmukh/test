"use client";

import { useState } from "react";
import { AlertCircle, Check, Loader2, Mail } from "lucide-react";
import {
  ANALYTICS_EVENTS,
  normalizeNewsletterLocation,
  trackEvent,
} from "@/lib/analytics";

interface NewsletterResponse {
  ok?: boolean;
  configured?: boolean;
  message?: string;
}

interface NewsletterBannerProps {
  id?: string;
}

export function NewsletterBanner({ id = "newsletter" }: NewsletterBannerProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "unconfigured" | "error"
  >("idle");
  const [feedback, setFeedback] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = email.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(trimmed)) {
      setStatus("error");
      setFeedback("Please enter a valid email address.");
      return;
    }

    setStatus("loading");
    setFeedback("");

    let res: Response;
    try {
      res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, source: "newsletter_banner" }),
      });
    } catch {
      // Offline, or the request never reached the server.
      setStatus("error");
      setFeedback("We couldn't reach the server. Check your connection and try again.");
      return;
    }

    // The server may answer with a non-JSON error page (e.g. when the API is
    // down), so read the body defensively instead of letting it throw.
    let data: NewsletterResponse = {};
    try {
      data = (await res.json()) as NewsletterResponse;
    } catch {
      data = {};
    }

    if (res.ok && data.ok) {
      setStatus("success");
      setFeedback("You're subscribed! Look out for the next Klientyora weekly edition.");
      setEmail("");
      trackEvent(ANALYTICS_EVENTS.newsletterSignup, {
        form_location: normalizeNewsletterLocation(id),
        signup_status: "subscribed",
      });
    } else if (res.status === 429) {
      // Rate limited: too many sign-up attempts from this connection.
      setStatus("error");
      setFeedback("Too many attempts. Please wait a few minutes and try again.");
    } else if (res.status === 400) {
      // The server rejected the email itself.
      setStatus("error");
      setFeedback("Please enter a valid email address.");
    } else if (data.configured === false || res.status === 503 || res.status >= 500) {
      // Sign-ups aren't switched on yet, or the service is down. Never show
      // setup details (env var names) to readers.
      setStatus("unconfigured");
      setFeedback("Newsletter sign-ups are opening soon. Please check back in a little while.");
    } else {
      setStatus("error");
      setFeedback("Something went wrong. Please try again.");
    }
  }

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 my-12"
    >
      <div className="relative overflow-hidden rounded-3xl border-2 border-ink bg-ink px-6 py-8 sm:px-10 sm:py-10 text-white shadow-card">

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          {/* Left: Gradient Email Icon + Heading + Description */}
          <div className="flex items-start sm:items-center gap-5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-vermilion">
              <Mail className="h-6 w-6 text-white" aria-hidden="true" />
            </div>
            <div>
              <h2
                id={`${id}-heading`}
                className="text-xl sm:text-[26px] font-extrabold tracking-tight leading-tight text-white"
              >
                Get the Best of Klientyora
                <br className="hidden sm:inline" /> in{" "}
                <span className="text-[#FF8A6B]">
                  Your Inbox
                </span>
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-300 max-w-md leading-relaxed">
                Weekly insights on AI, development, open source, startups and
                digital business — no spam, ever.
              </p>
            </div>
          </div>

          {/* Right: Pill Input + Subscribe Button + 3 Benefits */}
          <div className="w-full lg:max-w-[460px]">
            <form onSubmit={handleSubmit} noValidate>
              <label htmlFor={`${id}-email`} className="sr-only">
                Email address
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-0 rounded-2xl sm:rounded-full bg-white p-1.5 shadow-lg">
                <div className="flex flex-1 items-center gap-2.5 px-3 py-2 sm:py-0">
                  <Mail
                    className="h-4 w-4 text-slate-400 shrink-0"
                    aria-hidden="true"
                  />
                  <input
                    id={`${id}-email`}
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (status !== "idle") setStatus("idle");
                    }}
                    placeholder="Enter your email address"
                    className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-full bg-vermilion hover:bg-vermilion-dark px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-70 transition-opacity shrink-0 cursor-pointer"
                >
                  {status === "loading" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <span>Subscribe Free</span>
                  )}
                </button>
              </div>
            </form>

            {/* Benefits */}
            <div className="mt-3 flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-1.5 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Weekly roundup
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Exclusive insights
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                No spam
              </span>
            </div>

            {/* Honest Validation / Integration Status Feedback */}
            {feedback && (
              <div
                role="status"
                aria-live="polite"
                className={`mt-3 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  status === "success"
                    ? "bg-emerald-500/15 text-emerald-200 border border-emerald-400/30"
                    : status === "unconfigured"
                      ? "bg-amber-500/15 text-amber-200 border border-amber-400/30"
                      : "bg-rose-500/15 text-rose-200 border border-rose-400/30"
                }`}
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{feedback}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
