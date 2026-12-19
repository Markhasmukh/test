import { DEFAULT_HOMEPAGE_CONFIG } from "@/admin/defaults";
import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { getAdminSetting, saveHomepageConfig } from "@/admin/repository";
import { homepageConfigSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("homepage get", request, async () => {
    const config = await getAdminSetting("homepage", DEFAULT_HOMEPAGE_CONFIG);
    return adminJson({ config });
  });
}

export async function PUT(request: Request) {
  return withAdminRoute("homepage update", request, async () => {
    const input = homepageConfigSchema.parse(await parseJsonBody(request));
    const config = await saveHomepageConfig(input);
    return adminJson({ config });
  });
}
