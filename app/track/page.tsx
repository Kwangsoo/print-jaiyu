import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { CatalogNotice } from "@/components/catalog-notice";
import { TrackResult } from "@/components/track-result";
import { lookupOrder } from "@/lib/track-order";

export const metadata: Metadata = {
  title: "Track Order",
  description: "Look up a Jaiyu Printing Shop order with its tracking code and the email on the order.",
};

export default function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[]; email?: string | string[] }>;
}) {
  return (
    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-6 lg:py-16">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Track Order</p>
      <h1 className="mt-3 max-w-2xl font-display text-4xl tracking-tight text-ink sm:text-5xl">
        Look up a job by its order number
      </h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
        Use the tracking code from your confirmation and the email on the order.
      </p>
      <Suspense fallback={<p className="mt-10 text-sm text-muted">Loading the order…</p>}>
        <TrackLookup searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function TrackLookup({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[]; email?: string | string[] }>;
}) {
  const params = await searchParams;
  const code = firstParam(params.code);
  const email = firstParam(params.email);
  const result = code || email ? await lookupOrder(code, email) : { status: "empty" as const };

  return (
    <>
      <form action="/track" className="mt-10 grid gap-4 border border-ink/15 bg-paper-raised p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Order code" htmlFor="code">
          <input
            id="code"
            name="code"
            defaultValue={code}
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="JY-2026-0001"
            className={fieldClass}
          />
        </Field>
        <Field label="Email" htmlFor="email">
          <input
            id="email"
            name="email"
            type="email"
            defaultValue={email}
            required
            autoComplete="email"
            className={fieldClass}
          />
        </Field>
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-sm font-medium text-paper hover:bg-press"
        >
          Look up
        </button>
      </form>
      {result.status === "unconfigured" ? (
        <div className="mt-8">
          <CatalogNotice
            title="Tracking not connected"
            detail="Connect Supabase before an order can be looked up."
          />
        </div>
      ) : null}
      {result.status === "error" ? (
        <p role="alert" className="mt-8 border border-accent/40 bg-paper-raised px-4 py-3 text-sm text-ink">
          The order could not be loaded. Try again in a moment.
        </p>
      ) : null}
      {result.status === "missing" ? (
        <p role="alert" className="mt-8 border border-line bg-paper-raised px-4 py-3 text-sm text-ink">
          No order matches that code and email.
        </p>
      ) : null}
      {result.status === "ok" ? <TrackResult order={result.order} /> : null}
    </>
  );
}

function firstParam(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? "";
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

const fieldClass = "h-11 w-full border border-line bg-paper px-3 text-sm text-ink outline-none";
