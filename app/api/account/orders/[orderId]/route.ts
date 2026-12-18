import { getAccountOrder } from "@/lib/account-orders";
import { apiError, apiUser } from "@/lib/api-user";

type Context = { params: Promise<{ orderId: string }> };

export async function GET(_request: Request, context: Context) {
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

  return Response.json({ order: result.order });
}
