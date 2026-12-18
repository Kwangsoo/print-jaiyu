import { publicUser } from "@/lib/account-profile";
import { apiError, apiUser } from "@/lib/api-user";

export async function GET() {
  const user = await apiUser();
  if (!user) {
    return apiError("Sign in again.", 401);
  }

  return Response.json({ user: publicUser(user) });
}
