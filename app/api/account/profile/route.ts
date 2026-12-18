import { publicUser } from "@/lib/account-profile";
import { updateProfile } from "@/lib/account-store";
import { apiError, apiUser } from "@/lib/api-user";

export async function GET() {
  const user = await apiUser();
  if (!user) {
    return apiError("Sign in again.", 401);
  }

  return Response.json({
    user: publicUser(user),
    preferences: user.preferences,
    addresses: user.addresses,
  });
}

export async function PATCH(request: Request) {
  const user = await apiUser();
  if (!user) {
    return apiError("Sign in again.", 401);
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return apiError("The profile could not be read.", 400);
  }

  const record = body as Record<string, unknown>;
  const result = await updateProfile({
    name: typeof record.name === "string" ? record.name : user.name,
    phone: typeof record.phone === "string" ? record.phone : user.phone,
  });
  if (!result.ok) {
    return apiError(result.message, 400);
  }

  return Response.json({ message: result.message });
}
