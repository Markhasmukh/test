import { DEFAULT_SITE_SETTINGS } from "@/admin/defaults";
import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { getAdminSetting, saveAdminSetting } from "@/admin/repository";
import { siteSettingsSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("settings get", request, async () => {
    const settings = await getAdminSetting("site", DEFAULT_SITE_SETTINGS);
    return adminJson({ settings });
  });
}

export async function PUT(request: Request) {
  return withAdminRoute("settings update", request, async () => {
    const input = siteSettingsSchema.parse(await parseJsonBody(request));
    const settings = await saveAdminSetting("site", { ...DEFAULT_SITE_SETTINGS, ...input });
    return adminJson({ settings });
  });
}
