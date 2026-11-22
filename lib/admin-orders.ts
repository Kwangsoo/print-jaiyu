import { artworkPaths } from "@/lib/artwork";
import {
  ARTWORK_BUCKET,
  isOrderStatus,
  type OrderStatus,
  type OrderStatusHistory,
  type ProductOptions,
  type SelectedProductOptions,
} from "@/lib/database";
import { createShopClient } from "@/lib/supabase";

const signedUrlSeconds = 600;

export type AdminOrderSummary = {
  id: string;
  orderCode: string;
  customerName: string;
  productName: string;
  status: OrderStatus;
  createdAt: string;
};

export type AdminArtworkLink = {
  name: string;
  url: string | null;
};

export type AdminOrderDetail = AdminOrderSummary & {
  customerEmail: string;
  customerPhone: string | null;
  quantity: number;
  total: string;
  notes: string | null;
  specifications: string[];
  files: AdminArtworkLink[];
  history: Array<Pick<OrderStatusHistory, "id" | "status" | "note" | "changed_at">>;
};

export async function listAdminOrders(status?: OrderStatus) {
  const supabase = createShopClient();
  if (!supabase) {
    return { status: "unconfigured" as const, orders: [] };
  }

  let query = supabase
    .from("orders")
    .select("id, order_code, customer_name, status, created_at, products(name)")
    .order("created_at", { ascending: false })
    .limit(100);

  if (status) {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    console.error(error);
    return { status: "error" as const, orders: [] };
  }

  const orders = (data ?? []).flatMap((row) => {
    if (!isOrderStatus(row.status)) {
      return [];
    }
    return [
      {
        id: row.id,
        orderCode: row.order_code,
        customerName: row.customer_name,
        productName: productName(row.products),
        status: row.status,
        createdAt: row.created_at,
      },
    ];
  });

  return { status: "ok" as const, orders };
}

export async function getAdminOrder(id: string): Promise<AdminOrderDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return null;
  }

  const supabase = createShopClient();
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_code, customer_name, customer_email, customer_phone, quantity, total_price, notes, status, created_at, artwork_url, selected_options_json, products(name, options_json)",
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data || !isOrderStatus(data.status)) {
    if (error) {
      console.error(error);
    }
    return null;
  }

  const { data: history, error: historyError } = await supabase
    .from("order_status_history")
    .select("id, status, note, changed_at")
    .eq("order_id", id)
    .order("changed_at", { ascending: true });

  if (historyError) {
    console.error(historyError);
    return null;
  }

  const product = firstProduct(data.products);
  const selected = asSelected(data.selected_options_json);
  const specifications = [
    choiceLabel(product?.options_json, "sizes", selected.size_id),
    choiceLabel(product?.options_json, "paper_stocks", selected.paper_stock_id),
    choiceLabel(product?.options_json, "finishes", selected.finish_id),
  ].filter((item): item is string => Boolean(item));

  return {
    id: data.id,
    orderCode: data.order_code,
    customerName: data.customer_name,
    customerEmail: data.customer_email,
    customerPhone: data.customer_phone,
    productName: product?.name || "Print job",
    quantity: data.quantity,
    total: String(data.total_price),
    notes: data.notes,
    status: data.status,
    createdAt: data.created_at,
    specifications,
    files: await artworkLinks(artworkPaths(data.artwork_url)),
    history: (history ?? []).flatMap((entry) => (isOrderStatus(entry.status) ? [entry] : [])),
  };
}

async function artworkLinks(paths: string[]) {
  const supabase = createShopClient();
  if (!supabase) {
    return paths.map((path) => ({ name: fileName(path), url: null }));
  }

  const links: AdminArtworkLink[] = [];
  for (const path of paths) {
    const { data, error } = await supabase.storage
      .from(ARTWORK_BUCKET)
      .createSignedUrl(path, signedUrlSeconds);
    if (error) {
      console.error(error);
    }
    links.push({ name: fileName(path), url: data?.signedUrl ?? null });
  }
  return links;
}

function fileName(path: string) {
  return path.split(/[/\\]/).pop() || path;
}

function productName(value: unknown) {
  return firstProduct(value)?.name || "Print job";
}

function firstProduct(value: unknown) {
  const record = Array.isArray(value) ? value[0] : value;
  if (!record || typeof record !== "object") {
    return null;
  }
  const product = record as { name?: unknown; options_json?: unknown };
  return {
    name: typeof product.name === "string" ? product.name : "",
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
    if (!item || typeof item !== "object") {
      continue;
    }
    const choice = item as { id?: unknown; label?: unknown };
    if (choice.id === id && typeof choice.label === "string") {
      return choice.label;
    }
  }
  return null;
}
