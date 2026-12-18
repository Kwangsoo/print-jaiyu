import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccountOrderCard, EmptyOrders } from "@/components/account-order-card";
import { orderStatusLabels, orderStatusSequence, type OrderStatus } from "@/lib/database";
import { listAccountOrders, parseOrderFilters } from "@/lib/account-orders";
import { requireUser } from "@/lib/guard";
import { fieldClass } from "@/components/text-field";

export const metadata: Metadata = {
  title: "Order history",
  description: "Completed and cancelled print jobs for your Jaiyu account.",
};

export default function OrderHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    status?: string | string[];
    from?: string | string[];
    to?: string | string[];
    page?: string | string[];
  }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading order history…</p>}>
      <History searchParams={searchParams} />
    </Suspense>
  );
}

async function History({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    status?: string | string[];
    from?: string | string[];
    to?: string | string[];
    page?: string | string[];
  }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const filters = parseOrderFilters("history", params);
  const listed = await listAccountOrders(user, filters);
  const statuses: Array<OrderStatus | ""> = ["", ...orderStatusSequence, "cancelled"];

  return (
    <section>
      <h2 className="font-display text-3xl tracking-tight text-ink">Order history</h2>
      <p className="mt-2 text-sm text-muted">Completed and cancelled jobs. Filter by code, status, or date.</p>
      <form action="/account/orders" className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-sm text-ink lg:col-span-2">
          Order number
          <input name="q" defaultValue={filters.query} className={`${fieldClass} mt-1.5`} />
        </label>
        <label className="text-sm text-ink">
          Status
          <select name="status" defaultValue={filters.status} className={`${fieldClass} mt-1.5`}>
            {statuses.map((status) => (
              <option key={status || "all"} value={status}>
                {status ? orderStatusLabels[status] : "Completed and cancelled"}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-ink">
          From
          <input name="from" type="date" defaultValue={filters.from} className={`${fieldClass} mt-1.5`} />
        </label>
        <label className="text-sm text-ink">
          To
          <input name="to" type="date" defaultValue={filters.to} className={`${fieldClass} mt-1.5`} />
        </label>
        <button type="submit" className="h-11 rounded-full bg-ink px-4 text-sm font-medium text-paper sm:col-span-2 lg:col-span-1 lg:self-end">
          Apply
        </button>
      </form>
      {!listed.ok ? (
        <p role="alert" className="mt-6 border border-accent/40 bg-paper-raised px-4 py-3 text-sm">
          {listed.message}
        </p>
      ) : listed.total === 0 ? (
        <div className="mt-6">
          <EmptyOrders title="No matching orders" detail="Finished jobs appear here. Current jobs stay on the first account page." />
        </div>
      ) : (
        <>
          <ul className="mt-6 grid gap-3">
            {listed.orders.map((order) => (
              <AccountOrderCard key={order.id} order={order} />
            ))}
          </ul>
          <nav aria-label="Pages" className="mt-6 flex flex-wrap gap-2">
            {Array.from({ length: listed.pageCount }, (_, index) => {
              const page = index + 1;
              const href = historyHref(filters, page);
              return (
                <Link
                  key={page}
                  href={href}
                  aria-current={page === listed.page ? "page" : undefined}
                  className={
                    page === listed.page
                      ? "rounded-full bg-ink px-3 py-1.5 text-sm text-paper"
                      : "rounded-full border border-line px-3 py-1.5 text-sm text-ink"
                  }
                >
                  {page}
                </Link>
              );
            })}
          </nav>
          {listed.truncated ? (
            <p className="mt-3 text-xs text-muted">Showing the latest 100 orders on this account.</p>
          ) : null}
        </>
      )}
    </section>
  );
}

function historyHref(
  filters: { query: string; status: string; from: string; to: string },
  page: number,
) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.status) params.set("status", filters.status);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `/account/orders?${search}` : "/account/orders";
}
