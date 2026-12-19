"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

type LoginStep = "credentials" | "totp_verify" | "totp_setup";

interface TotpSetupInfo {
  email: string;
  secretBase32: string;
  secretFormatted: string;
  otpauthUri: string;
  issuer: string;
}

function SixDigitInput({
  value,
  disabled,
  onChange,
  onComplete,
}: {
  value: string;
  disabled: boolean;
  onChange: (next: string) => void;
  onComplete: (code: string) => void;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  function updateAt(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = digits.map((d, i) => (i === index ? "" : d)).join("");
      onChange(next);
      return;
    }

    if (cleaned.length > 1) {
      const filled = cleaned.slice(0, 6);
      onChange(filled);
      const focusIdx = Math.min(filled.length, 5);
      refs.current[focusIdx]?.focus();
      if (filled.length === 6) {
        onComplete(filled);
      }
      return;
    }

    const nextDigits = [...digits];
    nextDigits[index] = cleaned;
    const next = nextDigits.join("");
    onChange(next);
    if (index < 5) {
      refs.current[index + 1]?.focus();
    }
    if (next.length === 6 && /^\d{6}$/.test(next)) {
      onComplete(next);
    }
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      e.preventDefault();
      const nextDigits = [...digits];
      nextDigits[index - 1] = "";
      onChange(nextDigits.join(""));
      refs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      refs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      refs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    onChange(pasted);
    refs.current[Math.min(pasted.length, 5)]?.focus();
    if (pasted.length === 6) {
      onComplete(pasted);
    }
  }

  return (
    <div className="grid grid-cols-6 gap-2" role="group" aria-label="6-digit verification code">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${index + 1}`}
          disabled={disabled}
          value={digit}
          onChange={(e) => updateAt(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          className="h-12 w-full rounded-xl border border-white/55 bg-white/15 text-center text-[20px] font-bold text-white tabular-nums transition focus:border-white focus:bg-white/25 focus:outline-none focus-visible:outline-none disabled:opacity-60"
        />
      ))}
    </div>
  );
}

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
  const [step, setStep] = useState<LoginStep>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [code, setCode] = useState("");
  const [setupInfo, setSetupInfo] = useState<TotpSetupInfo | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    !configured ? "Server auth secret is not configured." : (initialError ?? null)
  );
  const verifyingCodeRef = useRef(false);

  async function handleCredentialsSubmit(e: FormEvent) {
    e.preventDefault();
    if (!configured || submitting) return;

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setError("Enter your email and password.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, password, rememberMe }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: "totp_required" | "totp_setup_required";
        email?: string;
        secretBase32?: string;
        secretFormatted?: string;
        otpauthUri?: string;
        issuer?: string;
        error?: { message?: string };
      };

      if (!res.ok || !data.status) {
        setError(data.error?.message || "Invalid email or password.");
        return;
      }

      setPassword("");
      setCode("");
      setEmail(data.email ?? trimmedEmail);

      if (data.status === "totp_setup_required" && data.secretBase32 && data.otpauthUri) {
        setSetupInfo({
          email: data.email ?? trimmedEmail,
          secretBase32: data.secretBase32,
          secretFormatted: data.secretFormatted ?? data.secretBase32,
          otpauthUri: data.otpauthUri,
          issuer: data.issuer ?? "Klientyora Studio",
        });
        setStep("totp_setup");
      } else {
        setSetupInfo(null);
        setStep("totp_verify");
      }
    } catch {
      setError("Unable to connect. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitTotpCode(candidate: string) {
    if (!configured || submitting || verifyingCodeRef.current) return;
    const cleaned = candidate.replace(/\D/g, "");
    if (!/^\d{6}$/.test(cleaned)) {
      setError("Enter all 6 digits.");
      return;
    }

    verifyingCodeRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleaned }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        authenticated?: boolean;
        error?: { code?: string; message?: string };
      };

      if (!res.ok || !data.authenticated) {
        if (data.error?.code === "INVALID_CHALLENGE") {
          setStep("credentials");
          setSetupInfo(null);
          setCode("");
        } else {
          setCode("");
        }
        setError(data.error?.message || "Invalid 6-digit code.");
        return;
      }

      setSetupInfo(null);
      setCode("");
      router.replace(nextPath);
      router.refresh();
    } catch {
      setError("Unable to connect. Try again.");
    } finally {
      verifyingCodeRef.current = false;
      setSubmitting(false);
    }
  }

  function handleTotpSubmit(e: FormEvent) {
    e.preventDefault();
    void submitTotpCode(code);
  }

  function handleBackToLogin() {
    setStep("credentials");
    setSetupInfo(null);
    setCode("");
    setError(null);
    setCopiedKey(false);
  }

  async function handleCopyKey() {
    if (!setupInfo) return;
    try {
      await navigator.clipboard.writeText(setupInfo.secretBase32);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      setError("Copy failed. Select the key manually.");
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#27184A] px-4 py-10">
      <Image
        src="/images/login-bg.jpg"
        alt=""
        fill
        priority
        className="pointer-events-none object-cover object-center select-none"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#2A1454]/15 via-transparent to-[#24103B]/25"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[380px] rounded-[22px] border border-white/55 bg-gradient-to-b from-white/[0.18] via-[#B45BA8]/[0.20] to-white/[0.18] px-8 py-10 sm:px-10 sm:py-11 text-white shadow-[0_26px_70px_-18px_rgba(24,8,48,0.58)] backdrop-blur-[14px]">
        {step === "credentials" && (
          <>
            <h1 className="text-center text-[30px] font-bold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(20,8,40,0.25)]">
              Login
            </h1>

            <form onSubmit={(e) => void handleCredentialsSubmit(e)} className="mt-9 space-y-6">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200/50 bg-[#7A1C3A]/55 px-3.5 py-2.5 text-[12.5px] leading-snug text-white backdrop-blur-sm"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-200" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="border-b border-white/80 pb-2 transition-colors focus-within:border-white">
                <label
                  htmlFor="login-email"
                  className="block text-[12.5px] font-medium text-white/95"
                >
                  Email
                </label>
                <div className="relative mt-1 flex items-center">
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={!configured || submitting}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@klientyora.com"
                    className="glass-input w-full bg-transparent pr-7 text-[14px] text-white placeholder:text-white/50 focus:outline-none focus-visible:outline-none disabled:opacity-60"
                  />
                  <Mail className="pointer-events-none absolute right-0 h-4 w-4 text-white/80" aria-hidden="true" />
                </div>
              </div>

              <div className="border-b border-white/80 pb-2 transition-colors focus-within:border-white">
                <label
                  htmlFor="login-password"
                  className="block text-[12.5px] font-medium text-white/95"
                >
                  Password
                </label>
                <div className="relative mt-1 flex items-center">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    disabled={!configured || submitting}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••"
                    className="glass-input w-full bg-transparent pr-8 text-[14px] text-white placeholder:text-white/50 focus:outline-none focus-visible:outline-none disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-0 text-white/80 transition hover:text-white focus-visible:outline-white cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center pt-0.5">
                <label className="inline-flex items-center gap-2.5 text-[12.5px] font-medium text-white/95 cursor-pointer select-none">
                  <span className="relative flex h-4 w-4 items-center justify-center">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      disabled={!configured || submitting}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span className="flex h-4 w-4 items-center justify-center rounded-[4px] border border-white/85 bg-white/15 transition peer-checked:bg-white peer-checked:border-white peer-focus-visible:ring-2 peer-focus-visible:ring-white/80">
                      {rememberMe && (
                        <Check className="h-3 w-3 stroke-[3] text-[#351A57]" aria-hidden="true" />
                      )}
                    </span>
                  </span>
                  Remember Me
                </label>
              </div>

              <button
                type="submit"
                disabled={!configured || submitting}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-[14px] font-bold text-[#2F1A4B] shadow-[0_10px_28px_-8px_rgba(20,8,40,0.45)] transition hover:bg-white/92 active:scale-[0.99] focus-visible:outline-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Signing in…
                  </>
                ) : (
                  "Log in"
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-[11.5px] text-white/75">
              Admin access only · Protected by 2FA
            </p>
          </>
        )}

        {step === "totp_verify" && (
          <>
            <div className="flex flex-col items-center text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/50 bg-white/15">
                <ShieldCheck className="h-5 w-5 text-white" aria-hidden="true" />
              </span>
              <h1 className="mt-4 text-[25px] font-bold tracking-tight text-white">
                Two-Factor Auth
              </h1>
              <p className="mt-1.5 text-[12.5px] text-white/85">
                Enter the 6-digit code for <span className="font-semibold text-white">{email}</span>
              </p>
            </div>

            <form onSubmit={handleTotpSubmit} className="mt-7 space-y-5">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200/50 bg-[#7A1C3A]/55 px-3.5 py-2.5 text-[12.5px] leading-snug text-white backdrop-blur-sm"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-200" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <SixDigitInput
                value={code}
                disabled={submitting}
                onChange={setCode}
                onComplete={(completed) => void submitTotpCode(completed)}
              />

              <button
                type="submit"
                disabled={submitting || code.length !== 6}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-[14px] font-bold text-[#2F1A4B] shadow-[0_10px_28px_-8px_rgba(20,8,40,0.45)] transition hover:bg-white/92 active:scale-[0.99] focus-visible:outline-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Verifying…
                  </>
                ) : (
                  "Verify"
                )}
              </button>
            </form>

            <button
              type="button"
              onClick={handleBackToLogin}
              className="mt-5 inline-flex w-full items-center justify-center gap-1.5 text-[12.5px] font-medium text-white/85 transition hover:text-white focus-visible:outline-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to login
            </button>
          </>
        )}

        {step === "totp_setup" && setupInfo && (
          <>
            <div className="flex flex-col items-center text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/50 bg-white/15">
                <Smartphone className="h-5 w-5 text-white" aria-hidden="true" />
              </span>
              <h1 className="mt-4 text-[25px] font-bold tracking-tight text-white">
                Set Up 2FA
              </h1>
              <p className="mt-1.5 text-[12.5px] text-white/85">
                Add this key to your authenticator app, then enter the 6-digit code.
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-white/40 bg-white/12 p-3 text-center">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/75">
                Setup Key ({setupInfo.issuer})
              </p>
              <div className="mt-1.5 flex items-center justify-center gap-2">
                <code className="select-all font-mono text-[13px] font-bold tracking-wider text-white">
                  {setupInfo.secretFormatted}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyKey()}
                  aria-label="Copy setup key"
                  className="rounded-lg bg-white/15 p-1.5 text-white transition hover:bg-white/25 focus-visible:outline-white cursor-pointer"
                >
                  {copiedKey ? (
                    <Check className="h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
              <a
                href={setupInfo.otpauthUri}
                className="mt-2 inline-block text-[11.5px] font-medium text-white/90 underline underline-offset-2 hover:text-white"
              >
                Open in Authenticator App
              </a>
            </div>

            <form onSubmit={handleTotpSubmit} className="mt-5 space-y-5">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200/50 bg-[#7A1C3A]/55 px-3.5 py-2.5 text-[12.5px] leading-snug text-white backdrop-blur-sm"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-200" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <SixDigitInput
                value={code}
                disabled={submitting}
                onChange={setCode}
                onComplete={(completed) => void submitTotpCode(completed)}
              />

              <button
                type="submit"
                disabled={submitting || code.length !== 6}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-[14px] font-bold text-[#2F1A4B] shadow-[0_10px_28px_-8px_rgba(20,8,40,0.45)] transition hover:bg-white/92 active:scale-[0.99] focus-visible:outline-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Activating…
                  </>
                ) : (
                  "Enable & Log in"
                )}
              </button>
            </form>

            <button
              type="button"
              onClick={handleBackToLogin}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 text-[12.5px] font-medium text-white/85 transition hover:text-white focus-visible:outline-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to login
            </button>
          </>
        )}
      </div>
    </div>
  );
}
