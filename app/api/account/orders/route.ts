import { listAccountOrders, parseOrderFilters } from "@/lib/account-orders";
import { apiError, apiUser } from "@/lib/api-user";

export async function GET(request: Request) {
  const user = await apiUser();
  if (!user) {
    return apiError("Sign in again.", 401);
  }

  const url = new URL(request.url);
  const scope = url.searchParams.get("scope") === "active" ? "active" : "history";
  const filters = parseOrderFilters(scope, {
    q: url.searchParams.get("q") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
    page: url.searchParams.get("page") ?? undefined,
  });
  const listed = await listAccountOrders(user, filters);
  if (!listed.ok) {
    return apiError(listed.message, 500);
  }

  return Response.json({
    orders: listed.orders,
    page: listed.page,
    pageCount: listed.pageCount,
    total: listed.total,
  });
}
