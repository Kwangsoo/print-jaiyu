import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database";

const placeholderHosts = ["your-project-ref.supabase.co"];
const placeholderKeys = [
  "sb_publishable_your-key",
  "sb_secret_your-key",
  "your-anon-key",
  "your-service-role-key",
];

function isConfigured(url: string | undefined, key: string | undefined) {
  if (!url || !key) {
    return false;
  }

  try {
    const host = new URL(url).host;
    if (placeholderHosts.includes(host)) {
      return false;
    }
  } catch {
    return false;
  }

  return !placeholderKeys.includes(key);
}

/** Accept either the project URL or a URL copied with /rest/v1 on the end. */
function projectUrl(value: string) {
  const url = new URL(value);
  url.pathname = url.pathname.replace(/\/rest\/v1\/?$/, "");
  url.search = "";
  url.hash = "";
  const path = url.pathname.replace(/\/$/, "");
  return path ? `${url.origin}${path}` : url.origin;
}

function createSupabaseClient(key: string | undefined): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!isConfigured(url, key)) {
    return null;
  }

  return createClient(projectUrl(url!), key!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function supabasePublishableConfig() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!isConfigured(url, key) || !url || !key) {
    return null;
  }

  return { url: projectUrl(url), key };
}

/** Publishable-key client. Reads products that row-level security already exposes. */
export function createCatalogClient() {
  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}

/** Publishable-key client for staff sign-in. The new key is sent only as apikey. */
export function createAuthClient() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!isConfigured(url, key) || !key || !url) {
    return null;
  }

  return createClient(projectUrl(url), key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        return fetch(input, { ...init, headers });
      },
    },
  });
}

/**
 * Secret-key client. Server only. Required to insert an order and sign artwork uploads.
 * New secret keys are sent only as the apikey header. They are not Bearer tokens.
 */
export function createShopClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!isConfigured(url, key) || !key || !url) {
    return null;
  }

  return createClient<Database>(projectUrl(url), key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        return fetch(input, { ...init, headers });
      },
    },
  });
}
