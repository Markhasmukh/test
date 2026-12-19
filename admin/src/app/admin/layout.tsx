import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionAsync } from "@/lib/admin-auth";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Dashboard",
    template: "%s | Klientyora Studio",
  },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const session = await verifyAdminSessionAsync(cookieStore.get(ADMIN_SESSION_COOKIE)?.value);
  if (!session.ok) {
    redirect(session.status === 503 ? "/login?error=unavailable" : "/login");
  }
  return <AdminShell>{children}</AdminShell>;
}
