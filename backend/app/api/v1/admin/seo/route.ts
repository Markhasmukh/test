import { DEFAULT_SEO_CONFIG } from "@/admin/defaults";
import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { getAdminSetting, saveAdminSetting } from "@/admin/repository";
import { seoConfigSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("seo get", request, async () => {
    const config = await getAdminSetting("seo", DEFAULT_SEO_CONFIG);
    return adminJson({ config });
  });
}

export async function PUT(request: Request) {
  return withAdminRoute("seo update", request, async () => {
    const input = seoConfigSchema.parse(await parseJsonBody(request));
    const config = await saveAdminSetting("seo", { ...DEFAULT_SEO_CONFIG, ...input });
    return adminJson({ config });
  });
}
