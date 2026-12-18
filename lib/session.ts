import { cookies } from "next/headers";
import { isStaffEmail } from "@/lib/staff-list";
import { getShopSettings } from "@/lib/shop-settings";
import { createAuthClient, supabasePublishableConfig } from "@/lib/supabase";
import {
  profileFromMetadata,
  type AccountAddress,
  type AccountPreferences,
  type ShopRole,
  type ShopUser,
} from "@/lib/account-profile";

const accessCookie = "shop_access";
const refreshCookie = "shop_refresh";
const rememberCookie = "shop_remember";
const legacyAccessCookie = "staff_access";
const rememberMaxAge = 60 * 60 * 24 * 30;

export type SessionState = ShopUser | "anonymous" | "stale";

type AuthUserRow = {
  id?: unknown;
  email?: unknown;
  created_at?: unknown;
  user_metadata?: unknown;
};

export async function readSession(): Promise<SessionState> {
  const store = await cookies();
  const access = store.get(accessCookie)?.value ?? store.get(legacyAccessCookie)?.value;
  const refresh = store.get(refreshCookie)?.value;

  if (access) {
    try {
      const user = await fetchShopUser(access);
      if (user) {
        return user;
      }
    } catch (error) {
      console.error(error);
      throw new Error("Sign-in could not be checked.");
    }
  }

  return refresh ? "stale" : "anonymous";
}

/** Renew an expired access token. Call from a server action or route handler. */
export async function refreshSession(): Promise<ShopUser | null> {
  const store = await cookies();
  const refresh = store.get(refreshCookie)?.value;
  const config = supabasePublishableConfig();
  if (!refresh || !config) {
    return null;
  }

  const response = await fetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: {
      apikey: config.key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refresh_token: refresh }),
  });

  if (!response.ok) {
    await clearSession();
    return null;
  }

  const json = (await response.json()) as {
    access_token?: unknown;
    refresh_token?: unknown;
    expires_in?: unknown;
  };
  if (typeof json.access_token !== "string" || typeof json.refresh_token !== "string") {
    await clearSession();
    return null;
  }

  const expiresIn = typeof json.expires_in === "number" ? json.expires_in : 3600;
  const remember = store.get(rememberCookie)?.value === "1";
  await setSession(json.access_token, json.refresh_token, expiresIn, remember);
  return fetchShopUser(json.access_token);
}

export async function freshSession(): Promise<ShopUser | null> {
  const state = await readSession();
  if (state === "anonymous") {
    return null;
  }
  if (state === "stale") {
    return refreshSession();
  }
  return state;
}

export async function freshAccessToken(): Promise<{ user: ShopUser; accessToken: string } | null> {
  const user = await freshSession();
  if (!user) {
    return null;
  }
  const access = (await cookies()).get(accessCookie)?.value;
  if (!access) {
    return null;
  }
  return { user, accessToken: access };
}

export async function signInWithPassword(email: string, password: string, remember: boolean) {
  const supabase = createAuthClient();
  if (!supabase) {
    return { ok: false as const, message: "Sign-in is not connected." };
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session || !data.user?.email) {
    return { ok: false as const, message: "The email or password is not valid." };
  }

  await setSession(
    data.session.access_token,
    data.session.refresh_token,
    data.session.expires_in,
    remember,
  );
  const user = await fetchShopUser(data.session.access_token);
  if (!user) {
    await clearSession();
    return { ok: false as const, message: "The email or password is not valid." };
  }

  return { ok: true as const, user, accessToken: data.session.access_token };
}

export async function setSession(
  accessToken: string,
  refreshToken: string,
  expiresIn: number,
  remember: boolean,
) {
  const store = await cookies();
  let timeoutSeconds = 60 * 60;
  try {
    const settings = await getShopSettings();
    timeoutSeconds = settings.integrations.sessionTimeoutMinutes * 60;
  } catch (error) {
    console.error(error);
  }
  const accessMaxAge = remember
    ? rememberMaxAge
    : Math.max(60, Math.min(expiresIn || 3600, timeoutSeconds));
  store.set(accessCookie, accessToken, cookieOptions(remember ? rememberMaxAge : accessMaxAge));
  store.set(refreshCookie, refreshToken, cookieOptions(remember ? rememberMaxAge : undefined));
  if (remember) {
    store.set(rememberCookie, "1", cookieOptions(rememberMaxAge));
  } else {
    store.delete(rememberCookie);
  }
  store.delete(legacyAccessCookie);
}

export async function sessionRemembers() {
  return (await cookies()).get(rememberCookie)?.value === "1";
}

export async function clearSession() {
  const store = await cookies();
  store.delete(accessCookie);
  store.delete(refreshCookie);
  store.delete(rememberCookie);
  store.delete(legacyAccessCookie);
}

export async function fetchShopUser(accessToken: string): Promise<ShopUser | null> {
  const config = supabasePublishableConfig();
  if (!config) {
    return null;
  }

  const response = await fetch(`${config.url}/auth/v1/user`, {
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 401 || response.status === 403) {
    return null;
  }
  if (!response.ok) {
    throw new Error("Sign-in could not be checked.");
  }

  const row = (await response.json()) as AuthUserRow;
  if (typeof row.id !== "string" || typeof row.email !== "string") {
    return null;
  }

  const email = row.email.trim().toLowerCase();
  const profile = profileFromMetadata(row.user_metadata, email);
  const role: ShopRole = isStaffEmail(email) ? "admin" : "customer";
  return {
    id: row.id,
    email,
    name: profile.name,
    phone: profile.phone,
    role,
    createdAt: typeof row.created_at === "string" ? row.created_at : new Date(0).toISOString(),
    preferences: profile.preferences,
    addresses: profile.addresses,
    savedProductIds: profile.savedProductIds,
  };
}

export function destinationFor(user: ShopUser, nextPath: string) {
  if (user.role === "admin") {
    return nextPath.startsWith("/admin") ? nextPath : "/admin";
  }

  if (!nextPath || nextPath.startsWith("/admin") || nextPath.startsWith("/login")) {
    return "/account";
  }

  return nextPath;
}

export function cookieOptions(maxAge: number | undefined) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    ...(maxAge ? { maxAge } : {}),
  };
}

export type { AccountAddress, AccountPreferences, ShopRole, ShopUser };
