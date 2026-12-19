import { adminJson, parseJsonBody, withAdminRoute } from "@/admin/http";
import { createSubscriber, listSubscribers } from "@/admin/repository";
import { adminSubscriberInputSchema } from "@/admin/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminRoute("subscribers list", request, async () => {
    const items = await listSubscribers();
    return adminJson({ items });
  });
}

export async function POST(request: Request) {
  return withAdminRoute("subscriber create", request, async () => {
    const input = adminSubscriberInputSchema.parse(await parseJsonBody(request));
    const subscriber = await createSubscriber(input);
    return adminJson({ subscriber }, 201);
  });
}
