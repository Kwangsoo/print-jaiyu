import { saveAdminProduct } from "@/lib/admin-products";
import { apiAdmin, apiError } from "@/lib/api-user";

type Context = { params: Promise<{ productId: string }> };

export async function PUT(request: Request, context: Context) {
  const admin = await apiAdmin();
  if (admin instanceof Response) {
    return admin;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("The product could not be read.", 400);
  }

  const { productId } = await context.params;
  const result = await saveAdminProduct(productId ?? "", body);
  if (!result.ok) {
    return apiError(result.message, result.status);
  }
  return Response.json({ product: result.product });
}
