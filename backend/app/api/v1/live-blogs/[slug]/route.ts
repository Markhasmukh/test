import { getCachedLiveBlogBySlug } from "@/cache";
import { notFound, withApiErrors } from "@/http";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return withApiErrors(`live blog ${slug}`, async () => {
    const blog = await getCachedLiveBlogBySlug(slug);
    return blog ? Response.json(blog) : notFound("Live blog");
  });
}
