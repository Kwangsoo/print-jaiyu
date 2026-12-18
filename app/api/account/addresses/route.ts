import type { AccountAddress } from "@/lib/account-profile";
import { saveAddress } from "@/lib/account-store";
import { apiError, apiUser } from "@/lib/api-user";

export async function GET() {
  const user = await apiUser();
  if (!user) {
    return apiError("Sign in again.", 401);
  }

  return Response.json({ addresses: user.addresses });
}

export async function POST(request: Request) {
  const user = await apiUser();
  if (!user) {
    return apiError("Sign in again.", 401);
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return apiError("The address could not be read.", 400);
  }

  const result = await saveAddress(body as Partial<AccountAddress>);
  if (!result.ok) {
    return apiError(result.message, 400);
  }

  return Response.json({ message: result.message }, { status: 201 });
}
