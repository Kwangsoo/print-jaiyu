import { setAdminProductStatus } from "@/lib/admin-products";
import { apiAdmin, apiError } from "@/lib/api-user";

type Context = { params: Promise<{ productId: string }> };

export async function PATCH(request: Request, context: Context) {
  const admin = await apiAdmin();
  if (admin instanceof Response) {
    return admin;
  }

  let isActive = false;
  try {
    const body = (await request.json()) as { isActive?: unknown };
    isActive = body.isActive === true;
  } catch {
    return apiError("The product could not be read.", 400);
  }

  const { productId } = await context.params;
  const result = await setAdminProductStatus(productId ?? "", isActive);
  if (!result.ok) {
    return apiError(result.message, result.status);
  }
  return Response.json({ ok: true });
}
