import { getCachedCategoriesWithCounts } from "@/cache";
import { withApiErrors } from "@/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return withApiErrors("categories", async () =>
    Response.json({ data: await getCachedCategoriesWithCounts() })
  );
}
