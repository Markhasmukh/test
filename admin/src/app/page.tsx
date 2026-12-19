import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionAsync } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function HomeRedirectPage() {
  const cookieStore = await cookies();
  const session = await verifyAdminSessionAsync(cookieStore.get(ADMIN_SESSION_COOKIE)?.value);
  redirect(session.ok ? "/admin" : session.status === 503 ? "/login?error=unavailable" : "/login");
}
