import { getCachedHomeCategoryArticles, getCachedHomeContent } from "@/cache";
import { withApiErrors } from "@/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return withApiErrors("home", async () => {
    const [content, categories] = await Promise.all([
      getCachedHomeContent(),
      getCachedHomeCategoryArticles(5),
    ]);
    return Response.json({ ...content, categories });
  });
}
