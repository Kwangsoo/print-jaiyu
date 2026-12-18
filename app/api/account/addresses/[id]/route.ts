import type { AccountAddress } from "@/lib/account-profile";
import { deleteAddress, saveAddress } from "@/lib/account-store";
import { apiError, apiUser } from "@/lib/api-user";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const user = await apiUser();
  if (!user) {
    return apiError("Sign in again.", 401);
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return apiError("The address could not be read.", 400);
  }

  const result = await saveAddress({ ...(body as Partial<AccountAddress>), id: id ?? "" });
  if (!result.ok) {
    return apiError(result.message, 400);
  }

  return Response.json({ message: result.message });
}

export async function DELETE(_request: Request, context: Context) {
  const user = await apiUser();
  if (!user) {
    return apiError("Sign in again.", 401);
  }

  const { id } = await context.params;
  const result = await deleteAddress(id ?? "");
  if (!result.ok) {
    return apiError(result.message, 400);
  }

  return new Response(null, { status: 204 });
}
