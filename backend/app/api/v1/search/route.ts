import { NextResponse } from "next/server";
import { articleSearchParamsSchema } from "@/schemas/content";
import { searchArticles } from "@/queries/articles";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const parsed = articleSearchParamsSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: { code: "INVALID_QUERY", message: "Search parameters are invalid." } }, { status: 400 });

  try {
    const { q, limit, offset, category, tag } = parsed.data;
    // `limit` is already bounded to 1–50 by the schema. The header dropdown
    // asks for 6 itself; the /search page asks for more.
    const result = await searchArticles({ query: q, limit, offset, category, tag });
    return NextResponse.json({
      data: result.items.map((article) => ({
        ...article,
        displayDate: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(article.publishedAt)),
        readingTime: article.readingMinutes ? `${article.readingMinutes} min read` : "",
      })),
      meta: { limit: result.limit, offset: result.offset, hasMore: result.hasMore },
    }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch {
    return NextResponse.json({ error: { code: "SEARCH_UNAVAILABLE", message: "Search is temporarily unavailable." } }, { status: 500 });
  }
}
