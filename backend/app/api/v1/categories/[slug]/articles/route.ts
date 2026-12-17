import { NextResponse } from "next/server";
import { z } from "zod";
import { getCachedCategoryArticles, getCachedCategoryBySlug } from "@/cache";

const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
  subtopic: z.string().trim().max(120).optional(),
});

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = paginationSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: { code: "INVALID_QUERY", message: "Pagination parameters are invalid." } }, { status: 400 });
  try {
    const category = await getCachedCategoryBySlug(slug);
    if (!category) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Category not found." } }, { status: 404 });
    const page = await getCachedCategoryArticles(slug, parsed.data);
    return NextResponse.json({ data: page.items, meta: { limit: page.limit, offset: page.offset, hasMore: page.hasMore } }, {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch {
    return NextResponse.json({ error: { code: "CATEGORY_UNAVAILABLE", message: "Category articles are temporarily unavailable." } }, { status: 500 });
  }
}
