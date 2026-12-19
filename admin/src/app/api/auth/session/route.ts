import { authenticateAdminRequestAsync } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const result = await authenticateAdminRequestAsync(request);
  if (!result.ok) {
    return Response.json(
      {
        authenticated: false,
        error: { code: result.code, message: result.message },
      },
      { status: result.status, headers: NO_STORE }
    );
  }
  return Response.json(
    {
      authenticated: true,
      role: result.role,
      user: result.user ?? null,
      expiresAt: result.expiresAt,
    },
    { status: 200, headers: NO_STORE }
  );
}
