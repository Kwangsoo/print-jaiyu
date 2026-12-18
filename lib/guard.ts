import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ShopUser } from "@/lib/account-profile";
import { safeNextPath } from "@/lib/safe-next";
import { freshSession, readSession } from "@/lib/session";

export async function currentPath() {
  const headerStore = await headers();
  return safeNextPath(headerStore.get("x-pathname"), "/account");
}

export async function requireUser(): Promise<ShopUser> {
  const path = await currentPath();
  const state = await readSession();
  if (state === "stale") {
    redirect(`/api/auth/refresh?next=${encodeURIComponent(path)}`);
  }
  if (state === "anonymous") {
    redirect(`/login?next=${encodeURIComponent(path)}`);
  }
  return state;
}

export async function requireAdmin(): Promise<ShopUser> {
  const user = await requireUser();
  if (user.role !== "admin") {
    redirect("/account");
  }
  return user;
}

/** For server actions, where an expired access token can be renewed. */
export async function requireActionUser() {
  const user = await freshSession();
  if (!user) {
    return null;
  }
  return user;
}

export async function requestOrigin() {
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  if (!host || host.includes("/") || !/^https?$/.test(proto)) {
    return null;
  }
  return `${proto}://${host}`;
}
