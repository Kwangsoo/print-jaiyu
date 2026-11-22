import { artworkFileNames } from "@/lib/artwork";
import {
  isOrderStatus,
  type OrderStatus,
  type OrderStatusHistory,
  type ProductOptions,
  type SelectedProductOptions,
} from "@/lib/database";
import { createShopClient } from "@/lib/supabase";

export type TrackedOrder = {
  orderCode: string;
  customerName: string;
  productName: string;
  quantity: number;
  total: string;
  notes: string | null;
  status: OrderStatus;
  turnaroundDays: number | null;
  specifications: string[];
  files: string[];
  history: Array<Pick<OrderStatusHistory, "id" | "status" | "note" | "changed_at">>;
};

export type TrackLookup =
  | { status: "empty" }
  | { status: "unconfigured" }
  | { status: "error" }
  | { status: "missing" }
  | { status: "ok"; order: TrackedOrder };

const codePattern = /^JY-[0-9]{4}-[0-9]{4,}$/;

export async function lookupOrder(code: string, email: string): Promise<TrackLookup> {
  const normalizedCode = code.trim().toUpperCase();
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedCode || !normalizedEmail) {
    return { status: "empty" };
  }
  if (!codePattern.test(normalizedCode) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { status: "missing" };
  }

  const supabase = createShopClient();
  if (!supabase) {
    return { status: "unconfigured" };
  }

  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_code, customer_name, quantity, total_price, artwork_url, notes, status, selected_options_json, products(name, turnaround_days, options_json)",
    )
    .eq("order_code", normalizedCode)
    .ilike("customer_email", escapeIlike(normalizedEmail))
    .maybeSingle();

  if (error) {
    console.error(error);
    return { status: "error" };
  }
  if (!data || !isOrderStatus(data.status)) {
    return { status: "missing" };
  }

  const { data: history, error: historyError } = await supabase
    .from("order_status_history")
    .select("id, status, note, changed_at")
    .eq("order_id", data.id)
    .order("changed_at", { ascending: true });

  if (historyError) {
    console.error(historyError);
    return { status: "error" };
  }

  const product = firstProduct(data.products);
  const options = product?.options_json;
  const selected = asSelected(data.selected_options_json);
  const specifications = [
    choiceLabel(options, "sizes", selected.size_id),
    choiceLabel(options, "paper_stocks", selected.paper_stock_id),
    choiceLabel(options, "finishes", selected.finish_id),
  ].filter((item): item is string => Boolean(item));

  return {
    status: "ok",
    order: {
      orderCode: data.order_code,
      customerName: data.customer_name,
      productName: product?.name || "Print job",
      quantity: data.quantity,
      total: String(data.total_price),
      notes: data.notes,
      status: data.status,
      turnaroundDays: typeof product?.turnaround_days === "number" ? product.turnaround_days : null,
      specifications,
      files: artworkFileNames(data.artwork_url),
      history: (history ?? []).flatMap((entry) =>
        isOrderStatus(entry.status) ? [entry as TrackedOrder["history"][number]] : [],
      ),
    },
  };
}

function escapeIlike(value: string) {
  return value.replace(/[%_\\]/g, "\\$&");
}

function firstProduct(value: unknown) {
  const record = Array.isArray(value) ? value[0] : value;
  if (!record || typeof record !== "object") {
    return null;
  }

  const product = record as {
    name?: unknown;
    turnaround_days?: unknown;
    options_json?: unknown;
  };
  return {
    name: typeof product.name === "string" ? product.name : "",
    turnaround_days:
      typeof product.turnaround_days === "number" ? product.turnaround_days : null,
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
