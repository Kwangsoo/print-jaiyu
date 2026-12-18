import { cancelAccountOrder } from "@/lib/account-orders";
import { apiError, apiUser } from "@/lib/api-user";

type Context = { params: Promise<{ orderId: string }> };

export async function POST(request: Request, context: Context) {
  const user = await apiUser();
  if (!user) {
    return apiError("Sign in again.", 401);
  }

  const { orderId } = await context.params;
  const body = await request.json().catch(() => null);
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const result = await cancelAccountOrder(
    user,
    orderId ?? "",
    typeof record.reason === "string" ? record.reason : "",
    typeof record.detail === "string" ? record.detail : "",
  );
  if (!result.ok) {
    return apiError(result.message, 400);
  }

  return Response.json({ message: result.message });
}
