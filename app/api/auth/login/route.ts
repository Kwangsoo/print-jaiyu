import { publicUser } from "@/lib/account-profile";
import { signInWithPassword } from "@/lib/session";
import { apiError } from "@/lib/api-user";

export async function POST(request: Request) {
  const body = await readJson(request);
  const email = typeof body?.email === "string" ? body.email : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const remember = body?.remember === true;
  if (!email || !password) {
    return apiError("Enter the email and password.", 400);
  }

  const result = await signInWithPassword(email.trim().toLowerCase(), password, remember);
  if (!result.ok) {
    return apiError(result.message, 401);
  }

  return Response.json({ user: publicUser(result.user) });
}

async function readJson(request: Request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
