import Link from "next/link";
import { orderStatusLabels } from "@/lib/database";
import type { AccountOrder } from "@/lib/account-orders";
import { formatMoney } from "@/lib/product-display";
import { formatTrackTime } from "@/components/track-result";

export function AccountOrderCard({ order }: { order: AccountOrder }) {
  const item = order.items[0];

  return (
    <li className="border border-line bg-paper-raised p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <Link href={`/account/orders/${order.id}`} className="font-medium text-ink hover:text-press">
          {order.orderNumber}
        </Link>
        <span className="text-xs font-medium tracking-wide text-accent uppercase">
          {orderStatusLabels[order.status]}
        </span>
      </div>
      <p className="mt-2 text-sm text-ink">{item?.title}</p>
      <p className="mt-1 text-sm text-muted">{item?.variantLabel}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
        <time dateTime={order.createdAt} className="text-muted">
          {order.createdAt ? formatTrackTime(order.createdAt) : "Date unavailable"}
        </time>
        <span className="font-medium text-ink">{formatMoney(order.total)}</span>
      </div>
    </li>
  );
}

export function EmptyOrders({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="border border-dashed border-line bg-paper-raised p-5">
      <h2 className="font-display text-2xl text-ink">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-muted">{detail}</p>
      <Link href="/products" className="mt-4 inline-flex text-sm font-medium text-press">
        Browse products
      </Link>
    </div>
  );
}
