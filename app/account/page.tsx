import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccountOrderCard, EmptyOrders } from "@/components/account-order-card";
import { TrackRefresh } from "@/components/track-refresh";
import { listAccountOrders, parseOrderFilters } from "@/lib/account-orders";
import { requireUser } from "@/lib/guard";

export const metadata: Metadata = {
  title: "Current orders",
  description: "Print jobs that are still in progress at Jaiyu Printing Shop.",
};

export default function AccountHomePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading current orders…</p>}>
      <CurrentOrders />
    </Suspense>
  );
}

async function CurrentOrders() {
  const user = await requireUser();
  const listed = await listAccountOrders(user, parseOrderFilters("active", {}));

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl tracking-tight text-ink">Current orders</h2>
          <p className="mt-2 text-sm text-muted">Jobs that are still moving through the shop.</p>
        </div>
        <Link href="/account/orders" className="text-sm font-medium text-press">
          Order history
        </Link>
      </div>
      <TrackRefresh />
      {!listed.ok ? (
        <p role="alert" className="mt-6 border border-accent/40 bg-paper-raised px-4 py-3 text-sm">
          {listed.message}
        </p>
      ) : listed.orders.length === 0 ? (
        <div className="mt-6">
          <EmptyOrders title="No jobs in progress" detail="A new order shows up here after you send the file." />
        </div>
      ) : (
        <ul className="mt-6 grid gap-3">
          {listed.orders.map((order) => (
            <AccountOrderCard key={order.id} order={order} />
          ))}
        </ul>
      )}
    </section>
  );
}
