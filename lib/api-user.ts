import { freshSession } from "@/lib/session";

export async function apiUser() {
  return freshSession();
}

export async function apiAdmin() {
  const user = await freshSession();
  if (!user) {
    return apiError("Sign in again.", 401);
  }
  if (user.role !== "admin") {
    return apiError("This catalog is for shop staff.", 403);
  }
  return user;
}

export function apiError(message: string, status: number) {
  return Response.json({ message }, { status });
}
