import { deleteAdminProduct, getAdminProduct } from "@/lib/admin-products";
import { apiAdmin, apiError } from "@/lib/api-user";

type Context = { params: Promise<{ productId: string }> };

export async function GET(_request: Request, context: Context) {
  const admin = await apiAdmin();
  if (admin instanceof Response) {
    return admin;
  }

  const { productId } = await context.params;
  const result = await getAdminProduct(productId ?? "");
  if (!result.ok) {
    return apiError(result.message, result.status);
  }
  return Response.json({ product: result.product });
}

export async function DELETE(_request: Request, context: Context) {
  const admin = await apiAdmin();
  if (admin instanceof Response) {
    return admin;
  }

  const { productId } = await context.params;
  const result = await deleteAdminProduct(productId ?? "");
  if (!result.ok) {
    return apiError(result.message, result.status);
  }
  return Response.json({ ok: true });
}
