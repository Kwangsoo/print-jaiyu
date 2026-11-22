import { cookies } from "next/headers";
import { createAuthClient } from "@/lib/supabase";

const accessCookie = "staff_access";

export type StaffSession = {
  email: string;
};

export function staffEmails() {
  return (process.env.STAFF_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isStaffEmail(email: string | undefined) {
  if (!email) {
    return false;
  }
  return staffEmails().includes(email.trim().toLowerCase());
}

export async function getStaffSession(): Promise<StaffSession | null> {
  const accessToken = (await cookies()).get(accessCookie)?.value;
  if (!accessToken) {
    return null;
  }

  const supabase = createAuthClient();
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase.auth.getUser(accessToken);
  const email = data.user?.email;
  if (error || !email || !isStaffEmail(email)) {
    return null;
  }

  return { email: email.trim().toLowerCase() };
}

export async function setStaffSession(accessToken: string, maxAge: number) {
  const store = await cookies();
  store.set(accessCookie, accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function clearStaffSession() {
  const store = await cookies();
  store.delete(accessCookie);
}
