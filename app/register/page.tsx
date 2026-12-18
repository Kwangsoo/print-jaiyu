import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/register-form";
import { safeNextPath } from "@/lib/safe-next";
import { destinationFor, readSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a Jaiyu Printing Shop customer account.",
};

export default function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-md px-5 py-14 text-sm text-muted">Loading registration…</p>}>
      <RegisterScreen searchParams={searchParams} />
    </Suspense>
  );
}

async function RegisterScreen({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(first(params.next), "");
  const state = await readSession();
  if (typeof state === "object") {
    redirect(destinationFor(state, next));
  }

  return (
    <div className="mx-auto max-w-md px-5 py-14 sm:px-6">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Register</p>
      <h1 className="mt-3 font-display text-4xl tracking-tight text-ink">Open a customer account</h1>
      <p className="mt-4 leading-7 text-muted">
        Save your contact details, see the jobs you place, and come back to them with the same email.
      </p>
      <div className="mt-8">
        <RegisterForm next={next} />
      </div>
    </div>
  );
}

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}
