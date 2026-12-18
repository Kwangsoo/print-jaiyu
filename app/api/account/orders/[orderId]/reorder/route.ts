import { getAccountOrder, reorderHref } from "@/lib/account-orders";
import { apiError, apiUser } from "@/lib/api-user";

type Context = { params: Promise<{ orderId: string }> };

export async function POST(_request: Request, context: Context) {
  const user = await apiUser();
  if (!user) {
    return apiError("Sign in again.", 401);
  }

  const { orderId } = await context.params;
  const result = await getAccountOrder(user, orderId ?? "");
  if (!result.ok) {
    if (result.missing) {
      return apiError("That order was not found.", 404);
    }
    const message =
      "message" in result && typeof result.message === "string"
        ? result.message
        : "Orders could not be loaded.";
    return apiError(message, 500);
  }

  const href = reorderHref(result.order);
  if (!href) {
    return apiError("This product is no longer offered.", 409);
  }

  return Response.json({ href });
}
