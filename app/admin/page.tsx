import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/admin/actions";
import { CatalogNotice } from "@/components/catalog-notice";
import { OrderProgress } from "@/components/order-progress";
import { OrderStatusForm } from "@/components/order-status-form";
import { StaffSignIn } from "@/components/staff-sign-in";
import { getAdminOrder, listAdminOrders } from "@/lib/admin-orders";
import { isOrderStatus, orderStatusLabels, orderStatusSequence, type OrderStatus } from "@/lib/database";
import { formatMoney } from "@/lib/product-display";
import { getStaffSession, staffEmails } from "@/lib/staff";
import { formatTrackTime } from "@/components/track-result";

export const metadata: Metadata = {
  title: "Admin",
  description: "Staff desk for Jaiyu Printing Shop orders and production.",
};

export default function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[]; order?: string | string[] }>;
}) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:py-16">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Admin</p>
      <h1 className="mt-3 font-display text-4xl tracking-tight text-ink sm:text-5xl">Shop desk</h1>
      <Suspense fallback={<p className="mt-8 text-sm text-muted">Checking the staff session…</p>}>
        <AdminDesk searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AdminDesk({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[]; order?: string | string[] }>;
}) {
  const staff = await getStaffSession();
  if (!staff) {
    return (
      <>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
          Sign in with the shop account. Orders stay hidden until that sign-in succeeds.
        </p>
        {staffEmails().length === 0 ? (
          <p className="mt-4 max-w-2xl text-sm text-ink">
            Add the staff addresses to STAFF_EMAILS, and create those users in Supabase Authentication.
          </p>
        ) : null}
        <StaffSignIn />
      </>
    );
  }

  const params = await searchParams;
  const status = statusParam(firstParam(params.status));
  const orderId = firstParam(params.order);
  const listed = await listAdminOrders(status);
  const order = orderId ? await getAdminOrder(orderId) : null;

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted">Signed in as {staff.email}</p>
        <form action={signOut}>
          <button type="submit" className="text-sm font-medium text-press">
            Sign out
          </button>
        </form>
      </div>
      {listed.status === "unconfigured" ? (
        <div className="mt-8">
          <CatalogNotice title="Orders not connected" detail="Set SUPABASE_SECRET_KEY before the desk can read orders." />
        </div>
      ) : null}
      {listed.status === "error" ? (
        <p role="alert" className="mt-8 border border-accent/40 bg-paper-raised px-4 py-3 text-sm text-ink">
          Orders could not be loaded.
        </p>
      ) : null}
      <div className="mt-8 flex flex-wrap gap-2">
        <FilterLink href={deskHref(undefined, orderId)} active={!status}>
          All
        </FilterLink>
        {orderStatusSequence.map((stage) => (
          <FilterLink key={stage} href={deskHref(stage, orderId)} active={status === stage}>
            {orderStatusLabels[stage]}
          </FilterLink>
        ))}
      </div>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <ul className="divide-y divide-line border-y border-line">
          {listed.orders.length === 0 ? (
            <li className="py-4 text-sm text-muted">No orders at this stage.</li>
          ) : (
            listed.orders.map((item) => (
              <li key={item.id}>
                <Link
                  href={deskHref(status, item.id)}
                  className={item.id === order?.id ? "block bg-paper-raised px-3 py-3" : "block px-3 py-3 hover:bg-paper-raised"}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium text-ink">{item.orderCode}</span>
                    <span className="text-xs text-muted">{orderStatusLabels[item.status]}</span>
                  </span>
                  <span className="mt-1 block text-sm text-muted">
                    {item.customerName} · {item.productName}
                  </span>
                  <time className="mt-1 block text-xs text-muted" dateTime={item.createdAt}>
                    {formatTrackTime(item.createdAt)}
                  </time>
                </Link>
              </li>
            ))
          )}
        </ul>
        {order ? <OrderInspection order={order} /> : <p className="text-sm text-muted">Choose an order to read the notes and files.</p>}
      </div>
    </>
  );
}

function OrderInspection({
  order,
}: {
  order: NonNullable<Awaited<ReturnType<typeof getAdminOrder>>>;
}) {
  return (
    <section className="border border-ink/15 bg-paper-raised p-5 sm:p-6">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">
        {orderStatusLabels[order.status]}
      </p>
      <h2 className="mt-2 font-display text-3xl tracking-tight text-ink">{order.orderCode}</h2>
      <div className="mt-5">
        <OrderProgress status={order.status} />
      </div>
      <dl className="mt-6 grid gap-4 text-sm">
        <Row term="Customer" value={`${order.customerName} · ${order.customerEmail}`} />
        {order.customerPhone ? <Row term="Phone" value={order.customerPhone} /> : null}
        <Row term="Piece" value={`${order.productName} · ${order.quantity.toLocaleString("en-US")}`} />
        <Row
          term="Specifications"
          value={order.specifications.length ? order.specifications.join(" · ") : "No extra specifications"}
        />
        <Row term="Estimated total" value={formatMoney(order.total)} />
      </dl>
      <div className="mt-6">
        <h3 className="text-xs font-medium tracking-[0.14em] text-muted uppercase">Print notes</h3>
        <p className="mt-2 text-sm leading-6 text-ink">{order.notes || "No special printing instructions."}</p>
      </div>
      <div className="mt-6">
        <h3 className="text-xs font-medium tracking-[0.14em] text-muted uppercase">Artwork</h3>
        {order.files.length ? (
          <ul className="mt-2 grid gap-2 text-sm">
            {order.files.map((file) => (
              <li key={file.name}>
                {file.url ? (
                  <a href={file.url} target="_blank" rel="noreferrer" className="font-medium text-press">
                    {file.name}
                  </a>
                ) : (
                  <span className="text-ink">{file.name}</span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">No file is attached.</p>
        )}
        <p className="mt-2 text-xs text-muted">Download links expire after 10 minutes.</p>
      </div>
      <div className="mt-6 border-t border-line pt-6">
        <OrderStatusForm orderId={order.id} status={order.status} />
      </div>
      <div className="mt-6">
        <h3 className="font-display text-2xl tracking-tight text-ink">Status updates</h3>
        <ol className="mt-4 border-l border-line">
          {order.history.map((entry) => (
            <li key={entry.id} className="relative pb-5 pl-6 last:pb-0">
              <span className="absolute top-1.5 -left-1 size-2 rounded-full bg-press" aria-hidden="true" />
              <p className="text-sm font-medium text-ink">{orderStatusLabels[entry.status]}</p>
              <p className="text-xs text-muted">
                <time dateTime={entry.changed_at}>{formatTrackTime(entry.changed_at)}</time>
              </p>
              {entry.note ? <p className="mt-1 text-sm leading-6 text-ink">{entry.note}</p> : null}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function FilterLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: string;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={
        active
          ? "rounded-full bg-ink px-3 py-1.5 text-sm text-paper"
          : "rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:border-ink"
      }
    >
      {children}
    </Link>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-[0.14em] text-muted uppercase">{term}</dt>
      <dd className="mt-1 text-ink">{value}</dd>
    </div>
  );
}

function deskHref(status: OrderStatus | undefined, orderId: string) {
  const params = new URLSearchParams();
  if (status) {
    params.set("status", status);
  }
  if (orderId) {
    params.set("order", orderId);
  }
  const search = params.toString();
  return search ? `/admin?${search}` : "/admin";
}

function statusParam(value: string): OrderStatus | undefined {
  return isOrderStatus(value) ? value : undefined;
}

function firstParam(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? "";
}
