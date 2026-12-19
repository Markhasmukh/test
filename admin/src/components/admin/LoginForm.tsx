"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Lock, Loader2, ShieldCheck } from "lucide-react";

export function LoginForm({
  nextPath,
  configured,
  initialError,
}: {
  nextPath: string;
  configured: boolean;
  initialError?: string;
}) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    !configured
      ? "Admin authentication is not configured on the server. Set ADMIN_API_TOKEN (or MEDIA_ADMIN_TOKEN) to at least 32 characters."
      : (initialError ?? null)
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!configured || submitting) return;

    const trimmed = token.trim();
    if (!trimmed) {
      setError("Enter your Studio Admin Access Token.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: trimmed }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        authenticated?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.authenticated) {
        setError(data.error?.message || `Sign-in failed (${res.status}).`);
        return;
      }
      setToken("");
      router.replace(nextPath);
      router.refresh();
    } catch {
      setError("Could not reach the admin authentication endpoint.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#E4ECEB] px-4 py-12 text-ink">
      <div className="w-full max-w-md overflow-hidden rounded-[22px] bg-white shadow-[0_18px_48px_-16px_rgba(36,51,50,0.28)]">
        <div className="bg-[#3D5251] px-7 py-6 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#314342] text-[#D49E35]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#D49E35]">
                Klientyora Studio
              </p>
              <h1 className="text-[20px] font-bold leading-tight">
                Admin Sign In
              </h1>
            </div>
          </div>
          <p className="mt-3 text-[12.5px] leading-relaxed text-[#BFD0CE]">
            Authentication is required to access editorial tools, admin APIs, and the S3 media library.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-7">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[14px] border border-[#C95D4E]/35 bg-[#FBECE9] px-3.5 py-2.5 text-[12.5px] text-[#8E3528]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="admin-access-token"
              className="block text-[11.5px] font-bold uppercase tracking-wider text-[#3D5251]"
            >
              Studio Access Token
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C7E7C]"
                aria-hidden="true"
              />
              <input
                id="admin-access-token"
                name="token"
                type="password"
                autoComplete="current-password"
                disabled={!configured || submitting}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste server-configured admin token"
                className="h-11 w-full rounded-full border border-[#CEDCDA] bg-[#F5F8F8] pl-10 pr-4 text-[13px] text-[#243332] placeholder:text-[#869997] focus:border-[#D49E35] focus:bg-white focus:outline-none disabled:opacity-60"
              />
            </div>
            <p className="text-[11px] text-[#6C7E7C]">
              Exchanged server-side for a signed, HttpOnly session cookie (12-hour expiry). The token is never stored in the browser.
            </p>
          </div>

          <button
            type="submit"
            disabled={!configured || submitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#D49E35] text-[12.5px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing In...
              </>
            ) : (
              "Sign In to Studio"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
