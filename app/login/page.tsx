import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { safeNextPath } from "@/lib/safe-next";
import { destinationFor, readSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Jaiyu Printing Shop as a customer or a staff member.",
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; closed?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-md px-5 py-14 text-sm text-muted">Loading sign in…</p>}>
      <LoginScreen searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginScreen({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; closed?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(first(params.next), "");
  const state = await readSession();
  if (state === "stale") {
    redirect(`/api/auth/refresh?next=${encodeURIComponent(next || "/account")}`);
  }
  if (typeof state === "object") {
    redirect(destinationFor(state, next));
  }

  return (
    <div className="mx-auto max-w-md px-5 py-14 sm:px-6">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Sign in</p>
      <h1 className="mt-3 font-display text-4xl tracking-tight text-ink">Your print jobs</h1>
      <p className="mt-4 leading-7 text-muted">
        Customers and shop staff use this same form. After the password checks out, the shop sends
        each person to the right place.
      </p>
      <div className="mt-8">
        <LoginForm next={next} closed={first(params.closed) === "1"} />
      </div>
    </div>
  );
}

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}
