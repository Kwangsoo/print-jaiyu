import { artworkFileNames, artworkPaths } from "@/lib/artwork";
import {
  ARTWORK_BUCKET,
  isOrderStatus,
  type OrderStatus,
  type OrderStatusHistory,
  type ProductOptions,
  type SelectedProductOptions,
} from "@/lib/database";
import { safeImageUrl } from "@/lib/product-display";
import type { ShopUser } from "@/lib/account-profile";
import { createShopClient } from "@/lib/supabase";

const pageSize = 8;
const reprintWindowMs = 14 * 24 * 60 * 60 * 1000;
const signedUrlSeconds = 600;

export const cancelReasons = [
  ["mistake", "Ordered by mistake"],
  ["file", "The file needs to be replaced"],
  ["unneeded", "This job is no longer needed"],
  ["other", "Another reason"],
] as const;

export const reprintReasons = [
  ["quality", "Print quality"],
  ["quantity", "Wrong quantity"],
  ["damage", "Damaged when it arrived"],
  ["other", "Another reason"],
] as const;

export type AccountOrderItem = {
  productId: string;
  title: string;
  variantLabel: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
};

export type AccountOrder = {
  id: string;
  orderNumber: string;
  userId: string | null;
  status: OrderStatus;
  items: AccountOrderItem[];
  subtotal: string;
  discount: string;
  shippingCost: string;
  tax: string;
  total: string;
  notes: string | null;
  files: Array<{ name: string; url: string | null }>;
  createdAt: string;
  updatedAt: string;
  history: Array<Pick<OrderStatusHistory, "id" | "status" | "note" | "changed_at">>;
  productSlug: string | null;
  productActive: boolean;
  selected: SelectedProductOptions;
  reprintRequested: boolean;
};

export type OrderListFilters = {
  scope: "active" | "history";
  query: string;
  status: OrderStatus | "";
  from: string;
  to: string;
  page: number;
};

const orderColumns =
  "id, order_code, customer_email, customer_user_id, quantity, total_price, notes, status, created_at, updated_at, artwork_url, selected_options_json, products(id, name, slug, is_active, image_url, options_json)";

const orderColumnsWithoutUser =
  "id, order_code, customer_email, quantity, total_price, notes, status, created_at, updated_at, artwork_url, selected_options_json, products(id, name, slug, is_active, image_url, options_json)";

export function parseOrderFilters(
  scope: "active" | "history",
  params: {
    q?: string | string[];
    status?: string | string[];
    from?: string | string[];
    to?: string | string[];
    page?: string | string[];
  },
): OrderListFilters {
  const statusValue = first(params.status);
  return {
    scope,
    query: first(params.q).slice(0, 40),
    status: isOrderStatus(statusValue) ? statusValue : "",
    from: dateOnly(first(params.from)),
    to: dateOnly(first(params.to)),
    page: Math.max(1, Number.parseInt(first(params.page), 10) || 1),
  };
}

export async function listAccountOrders(user: ShopUser, filters: OrderListFilters) {
  const loaded = await loadOwnedOrders(user, false);
  if (!loaded.ok) {
    return loaded;
  }

  const filtered = loaded.orders.filter((order) => matches(order, filters));
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(filters.page, pageCount);
  const start = (page - 1) * pageSize;

  return {
    ok: true as const,
    orders: filtered.slice(start, start + pageSize),
    page,
    pageCount,
    total: filtered.length,
    truncated: loaded.truncated,
  };
}

export async function getAccountOrder(user: ShopUser, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return { ok: false as const, missing: true };
  }

  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false as const, missing: false, message: "Orders are not connected." };
  }

  await claimOrders(supabase, user);
  const row = await ownedRow(supabase, user, id);
  if (!row) {
    return { ok: false as const, missing: true };
  }

  const order = await mapOrder(row as Record<string, unknown>, true);
  if (!order) {
    return { ok: false as const, missing: true };
  }
  return { ok: true as const, order };
}

export function canCancel(order: AccountOrder) {
  return order.status === "received";
}

export function canRequestReprint(order: AccountOrder) {
  if (order.reprintRequested) {
    return false;
  }
  if (order.status !== "completed" && order.status !== "ready_or_shipped") {
    return false;
  }
  const updated = new Date(order.updatedAt).getTime();
  return Number.isFinite(updated) && Date.now() - updated <= reprintWindowMs;
}

export function reorderHref(order: AccountOrder) {
  if (!order.productSlug || !order.productActive) {
    return null;
  }

  const params = new URLSearchParams();
  params.set("product", order.productSlug);
  if (order.selected.size_id) params.set("size", order.selected.size_id);
  if (order.selected.paper_stock_id) params.set("paper", order.selected.paper_stock_id);
  if (order.selected.finish_id) params.set("finish", order.selected.finish_id);
  params.set("quantity", String(order.items[0]?.quantity ?? 1));
  return `/order?${params.toString()}`;
}

export async function cancelAccountOrder(user: ShopUser, id: string, reason: string, detail: string) {
  const note = reasonText(cancelReasons, reason, detail);
  if (!note) {
    return { ok: false as const, message: "Choose a reason for the cancellation." };
  }

  const found = await getAccountOrder(user, id);
  if (!found.ok) {
    return { ok: false as const, message: "That order could not be cancelled." };
  }
  const order = found.order;
  if (!canCancel(order)) {
    return { ok: false as const, message: "This job has already moved past the point where it can be cancelled." };
  }

  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false as const, message: "Orders are not connected." };
  }

  const { data, error } = await supabase
    .from("orders")
    .update({ status: "cancelled" })
    .eq("id", id)
    .eq("status", "received")
    .select("id")
    .maybeSingle();

  if (error) {
    console.error(error.code);
    if (error.code === "22P02") {
      return {
        ok: false as const,
        message: "Cancellation needs the cancelled status from supabase/account.sql.",
      };
    }
    return { ok: false as const, message: "The order could not be cancelled." };
  }
  if (!data) {
    return { ok: false as const, message: "This job changed. Reload it and try again." };
  }

  await attachHistoryNote(id, "cancelled", `Cancelled by the customer. ${note}`);
  return { ok: true as const, message: "The order is cancelled." };
}

export async function requestReprint(user: ShopUser, id: string, reason: string, detail: string) {
  const note = reasonText(reprintReasons, reason, detail);
  if (!note) {
    return { ok: false as const, message: "Choose what went wrong with the job." };
  }

  const found = await getAccountOrder(user, id);
  if (!found.ok) {
    return { ok: false as const, message: "That order could not be updated." };
  }
  const order = found.order;
  if (!canRequestReprint(order)) {
    return { ok: false as const, message: "A reprint request is not open for this order." };
  }

  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false as const, message: "Orders are not connected." };
  }

  const { error } = await supabase.from("order_status_history").insert({
    order_id: id,
    status: order.status,
    note: `Reprint requested: ${note}`.slice(0, 500),
  });

  if (error) {
    console.error(error.code);
    return { ok: false as const, message: "The reprint request could not be saved." };
  }

  return { ok: true as const, message: "Reprint request sent. The shop will follow up." };
}

async function loadOwnedOrders(user: ShopUser, withLinks: boolean) {
  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false as const, message: "Orders are not connected." };
  }

  await claimOrders(supabase, user);

  const withUser = await supabase
    .from("orders")
    .select(orderColumns)
    .or(`customer_user_id.eq.${user.id},customer_email.ilike.${escapeIlike(user.email)}`)
    .order("created_at", { ascending: false })
    .limit(100);

  const result =
    withUser.error && /customer_user_id/i.test(withUser.error.message)
      ? await supabase
          .from("orders")
          .select(orderColumnsWithoutUser)
          .ilike("customer_email", escapeIlike(user.email))
          .order("created_at", { ascending: false })
          .limit(100)
      : withUser;

  if (result.error || !result.data) {
    console.error(result.error?.code);
    return { ok: false as const, message: "Orders could not be loaded." };
  }

  const orders: AccountOrder[] = [];
  for (const row of result.data) {
    const mapped = await mapOrder(row as Record<string, unknown>, withLinks);
    if (mapped) {
      orders.push(mapped);
    }
  }

  return { ok: true as const, orders, truncated: result.data.length === 100 };
}

async function mapOrder(row: Record<string, unknown>, withLinks: boolean): Promise<AccountOrder | null> {
  if (typeof row.id !== "string" || typeof row.order_code !== "string" || typeof row.status !== "string") {
    return null;
  }
  if (!isOrderStatus(row.status)) {
    return null;
  }

  const product = firstProduct(row.products);
  const selected = asSelected(row.selected_options_json);
  const specifications = [
    choiceLabel(product?.options_json, "sizes", selected.size_id),
    choiceLabel(product?.options_json, "paper_stocks", selected.paper_stock_id),
    choiceLabel(product?.options_json, "finishes", selected.finish_id),
  ].filter((item): item is string => Boolean(item));
  const quantity = typeof row.quantity === "number" ? row.quantity : 0;
  const total = String(row.total_price ?? "0");
  const files = artworkFileNames(typeof row.artwork_url === "string" ? row.artwork_url : null);
  const history = withLinks ? await loadHistory(row.id) : [];

  return {
    id: row.id,
    orderNumber: row.order_code,
    userId: typeof row.customer_user_id === "string" ? row.customer_user_id : null,
    status: row.status,
    items: [
      {
        productId: product?.id || "",
        title: product?.name || "Print job",
        variantLabel: specifications.join(" · ") || "Standard options",
        imageUrl: safeImageUrl(product?.image_url ?? null),
        quantity,
        unitPrice: unitPrice(total, quantity),
        totalPrice: total,
      },
    ],
    subtotal: total,
    discount: "0.00",
    shippingCost: "0.00",
    tax: "0.00",
    total,
    notes: typeof row.notes === "string" ? row.notes : null,
    files: withLinks ? await signFiles(artworkPaths(typeof row.artwork_url === "string" ? row.artwork_url : null)) : files.map((name) => ({ name, url: null })),
    createdAt: typeof row.created_at === "string" ? row.created_at : "",
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : "",
    history,
    productSlug: product?.slug || null,
    productActive: product?.is_active === true,
    selected,
    reprintRequested: history.some((entry) => entry.note?.startsWith("Reprint requested:")),
  };
}

async function claimOrders(
  supabase: NonNullable<ReturnType<typeof createShopClient>>,
  user: ShopUser,
) {
  await supabase
    .from("orders")
    .update({ customer_user_id: user.id })
    .ilike("customer_email", escapeIlike(user.email))
    .is("customer_user_id", null);
}

async function ownedRow(
  supabase: NonNullable<ReturnType<typeof createShopClient>>,
  user: ShopUser,
  id: string,
) {
  const withUser = await supabase
    .from("orders")
    .select(orderColumns)
    .eq("id", id)
    .or(`customer_user_id.eq.${user.id},customer_email.ilike.${escapeIlike(user.email)}`)
    .maybeSingle();

  if (withUser.error && /customer_user_id/i.test(withUser.error.message)) {
    const fallback = await supabase
      .from("orders")
      .select(orderColumnsWithoutUser)
      .eq("id", id)
      .ilike("customer_email", escapeIlike(user.email))
      .maybeSingle();
    return fallback.data;
  }

  return withUser.data;
}

async function loadHistory(orderId: string) {
  const supabase = createShopClient();
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("order_status_history")
    .select("id, status, note, changed_at")
    .eq("order_id", orderId)
    .order("changed_at", { ascending: true });

  if (error || !data) {
    console.error(error?.code);
    return [];
  }

  return data.flatMap((entry) => (isOrderStatus(entry.status) ? [entry] : []));
}

async function signFiles(paths: string[]) {
  const supabase = createShopClient();
  if (!supabase) {
    return paths.map((path) => ({ name: fileName(path), url: null }));
  }

  const files = [];
  for (const path of paths) {
    const { data, error } = await supabase.storage.from(ARTWORK_BUCKET).createSignedUrl(path, signedUrlSeconds);
    if (error) {
      console.error(error.message);
    }
    files.push({ name: fileName(path), url: data?.signedUrl ?? null });
  }
  return files;
}

async function attachHistoryNote(orderId: string, status: OrderStatus, note: string) {
  const supabase = createShopClient();
  if (!supabase) {
    return;
  }

  const { data, error } = await supabase
    .from("order_status_history")
    .select("id")
    .eq("order_id", orderId)
    .eq("status", status)
    .order("changed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    console.error(error?.code);
    return;
  }

  const { error: noteError } = await supabase.from("order_status_history").update({ note }).eq("id", data.id);
  if (noteError) {
    console.error(noteError.code);
  }
}

function matches(order: AccountOrder, filters: OrderListFilters) {
  const closed = order.status === "completed" || order.status === "cancelled";
  if (filters.status) {
    if (order.status !== filters.status) return false;
  } else if (filters.scope === "active" && closed) {
    return false;
  } else if (filters.scope === "history" && !closed) {
    return false;
  }

  if (filters.query && !order.orderNumber.toLowerCase().includes(filters.query.toLowerCase())) {
    return false;
  }

  const created = new Date(order.createdAt).getTime();
  if (filters.from) {
    const start = pacificBound(filters.from, false);
    if (start && created < start) return false;
  }
  if (filters.to) {
    const end = pacificBound(filters.to, true);
    if (end && created > end) return false;
  }

  return true;
}

function reasonText(reasons: readonly (readonly [string, string])[], code: string, detail: string) {
  const label = reasons.find((item) => item[0] === code)?.[1];
  if (!label) {
    return null;
  }
  const extra = detail.trim().slice(0, 300);
  if (code === "other" && extra.length < 3) {
    return null;
  }
  return extra ? `${label}. ${extra}` : label;
}

function unitPrice(total: string, quantity: number) {
  const amount = Number(total);
  if (!Number.isFinite(amount) || quantity < 1) {
    return total;
  }
  return (Math.round((amount / quantity) * 100) / 100).toFixed(2);
}

function pacificBound(date: string, end: boolean) {
  const offset = pacificOffset(date);
  const time = end ? "23:59:59.999" : "00:00:00.000";
  const value = new Date(`${date}T${time}${offset}`).getTime();
  return Number.isFinite(value) ? value : null;
}

function pacificOffset(date: string) {
  const probe = new Date(`${date}T12:00:00Z`);
  const part = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    timeZoneName: "shortOffset",
  })
    .formatToParts(probe)
    .find((item) => item.type === "timeZoneName")?.value;
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(part ?? "");
  if (!match) {
    return "-08:00";
  }
  return `${match[1]}${match[2].padStart(2, "0")}:${match[3] ?? "00"}`;
}

function first(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? "";
}

function dateOnly(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

function escapeIlike(value: string) {
  return value.replace(/[%_\\]/g, "\\$&");
}

function fileName(path: string) {
  return path.split(/[/\\]/).pop() || path;
}

function firstProduct(value: unknown) {
  const record = Array.isArray(value) ? value[0] : value;
  if (!record || typeof record !== "object") {
    return null;
  }
  const product = record as Record<string, unknown>;
  return {
    id: typeof product.id === "string" ? product.id : "",
    name: typeof product.name === "string" ? product.name : "",
    slug: typeof product.slug === "string" ? product.slug : "",
    is_active: product.is_active === true,
    image_url: typeof product.image_url === "string" ? product.image_url : null,
    options_json: product.options_json,
  };
}

function asSelected(value: unknown): SelectedProductOptions {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const record = value as Record<string, unknown>;
  return {
    paper_stock_id: typeof record.paper_stock_id === "string" ? record.paper_stock_id : undefined,
    size_id: typeof record.size_id === "string" ? record.size_id : undefined,
    finish_id: typeof record.finish_id === "string" ? record.finish_id : undefined,
  };
}

function choiceLabel(options: unknown, key: keyof ProductOptions, id: string | undefined) {
  if (!id || !options || typeof options !== "object" || Array.isArray(options)) {
    return null;
  }
  const list = (options as Record<string, unknown>)[key];
  if (!Array.isArray(list)) {
    return null;
  }
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const choice = item as { id?: unknown; label?: unknown };
    if (choice.id === id && typeof choice.label === "string") {
      return choice.label;
    }
  }
  return null;
}
