import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_SESSION_COOKIE,
  isAdminAuthConfigured,
  sanitizeNextPath,
  verifyAdminSessionAsync,
} from "@/lib/admin-auth";
import { LoginForm } from "@/components/admin/LoginForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign In",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next);
  const configured = isAdminAuthConfigured();

  let initialError: string | undefined;
  if (params.error === "unavailable") {
    initialError =
      "Authentication service is temporarily unavailable. Verify the backend API and PostgreSQL are reachable, then try again.";
  }

  if (configured && params.error !== "unavailable") {
    const cookieStore = await cookies();
    const session = await verifyAdminSessionAsync(cookieStore.get(ADMIN_SESSION_COOKIE)?.value);
    if (session.ok) {
      redirect(nextPath);
    }
    if (session.status === 503) {
      initialError =
        "Authentication service is temporarily unavailable. Verify the backend API and PostgreSQL are reachable, then try again.";
    }
  }

  return <LoginForm nextPath={nextPath} configured={configured} initialError={initialError} />;
}
