"use server";

import {
  ARTWORK_BUCKET,
  type Product,
  type SelectedProductOptions,
} from "@/lib/database";
import { ARTWORK_MAX_FILES, artworkObjectName, validateArtworkMetadata } from "@/lib/artwork";
import { formatMoney, quoteOrder } from "@/lib/product-display";
import { getActiveProducts } from "@/lib/products";
import { freshSession } from "@/lib/session";
import { chargedTotal, type ShopConfig } from "@/lib/shop-config";
import { notifyOrderReceived } from "@/lib/shop-mail";
import { getShopSettings } from "@/lib/shop-settings";
import { createShopClient } from "@/lib/supabase";

export type OrderFileInput = {
  name: string;
  size: number;
  type: string;
};

export type OrderRequest = {
  productId: string;
  paperStockId: string;
  sizeId: string;
  finishId: string;
  quantity: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
  files: OrderFileInput[];
};

export type SignedArtworkUpload = {
  path: string;
  signedUrl: string;
};

export type PrepareOrderResult =
  | { status: "error"; message: string }
  | { status: "ready"; orderId: string; uploads: SignedArtworkUpload[] }
  | { status: "complete"; orderCode: string; total: string };

export type FinishOrderResult =
  | { status: "error"; message: string }
  | { status: "success"; orderCode: string; total: string };

export async function prepareOrder(request: OrderRequest): Promise<PrepareOrderResult> {
  const catalog = await getActiveProducts();
  if (catalog.status === "unconfigured") {
    return { status: "error", message: "The catalog is not connected, so this order was not saved." };
  }
  if (catalog.status === "error") {
    return { status: "error", message: "The catalog could not be loaded, so this order was not saved." };
  }

  const product = catalog.products.find((item) => item.id === request.productId);
  if (!product) {
    return { status: "error", message: "Choose an active product." };
  }

  const name = request.customerName.trim();
  const email = request.customerEmail.trim().toLowerCase();
  const phone = request.customerPhone.trim();
  const notes = request.notes.trim();
  const quantity = request.quantity;

  if (name.length < 1 || name.length > 120) {
    return { status: "error", message: "Enter the name for this order." };
  }
  const session = await freshSession();
  const settings = await getShopSettings();
  if (!settings.checkout.allowGuestCheckout && !session) {
    return { status: "error", message: "Sign in to place an order." };
  }
  const accountEmail = session?.email;
  const orderEmail = accountEmail ?? email;
  if (!accountEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: "error", message: "Enter a valid email address." };
  }
  if (!/^[0-9+().\-\s]{7,40}$/.test(phone)) {
    return { status: "error", message: "Enter a phone number we can reach." };
  }
  if (notes.length > 2000) {
    return { status: "error", message: "Keep the printing instructions under 2,000 characters." };
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100000) {
    return { status: "error", message: "Enter a quantity of at least 1." };
  }

  const paperStockId = requiredChoice(request.paperStockId, product, "paper_stocks");
  const sizeId = requiredChoice(request.sizeId, product, "sizes");
  const finishId = requiredChoice(request.finishId, product, "finishes");
  if (paperStockId === false || sizeId === false || finishId === false) {
    return { status: "error", message: "Choose a size, paper stock, and finish from this product." };
  }

  const fileError = validateFiles(request.files, settings);
  if (fileError) {
    return { status: "error", message: fileError };
  }

  const quote = quoteOrder(product, {
    paperStockId: paperStockId || undefined,
    sizeId: sizeId || undefined,
    finishId: finishId || undefined,
    quantity,
  });
  const total = chargedTotal(quote.total, settings.checkout);
  if (settings.checkout.minOrderAmount > 0 && total + 0.001 < settings.checkout.minOrderAmount) {
    return {
      status: "error",
      message: `The minimum order is ${formatMoney(settings.checkout.minOrderAmount)}.`,
    };
  }
  const selected: SelectedProductOptions = {
    ...(paperStockId ? { paper_stock_id: paperStockId } : {}),
    ...(sizeId ? { size_id: sizeId } : {}),
    ...(finishId ? { finish_id: finishId } : {}),
  };

  const supabase = createShopClient();
  if (!supabase) {
    return {
      status: "error",
      message: "Orders cannot be saved until SUPABASE_SECRET_KEY is set.",
    };
  }

  const basePayload = {
    customer_name: name,
    customer_email: orderEmail,
    customer_phone: phone,
    product_id: product.id,
    selected_options_json: selected,
    quantity: quote.quantity,
    total_price: total,
    notes: notes || null,
  };
  const insertPayload = session ? { ...basePayload, customer_user_id: session.id } : basePayload;

  let { data: order, error: insertError } = await supabase
    .from("orders")
    .insert(insertPayload)
    .select("id, order_code, total_price")
    .single();

  if (insertError && session && /customer_user_id/i.test(insertError.message)) {
    const retry = await supabase.from("orders").insert(basePayload).select("id, order_code, total_price").single();
    order = retry.data;
    insertError = retry.error;
  }

  if (insertError || !order?.id) {
    console.error(insertError);
    return { status: "error", message: "The order could not be saved. Nothing was charged." };
  }

  if (request.files.length === 0) {
    if (!order.order_code) {
      await supabase.from("orders").delete().eq("id", order.id);
      return { status: "error", message: "The order could not be saved. Nothing was charged." };
    }
    await notifyOrderReceived(order.id);
    return { status: "complete", orderCode: order.order_code, total: String(order.total_price) };
  }

  const uploads: SignedArtworkUpload[] = [];
  for (const [index, file] of request.files.entries()) {
    const path = `orders/${order.id}/${artworkObjectName(file.name, index)}`;
    const { data, error } = await supabase.storage
      .from(ARTWORK_BUCKET)
      .createSignedUploadUrl(path);

    if (error || !data?.signedUrl) {
      console.error(error);
      await supabase.from("orders").delete().eq("id", order.id);
      return {
        status: "error",
        message: "Artwork storage is not ready, so the order was not kept.",
      };
    }

    uploads.push({ path, signedUrl: data.signedUrl });
  }

  return { status: "ready", orderId: order.id, uploads };
}

export async function finishOrder(
  orderId: string,
  paths: string[],
): Promise<FinishOrderResult> {
  if (!/^[0-9a-f-]{36}$/i.test(orderId) || paths.length === 0 || paths.length > ARTWORK_MAX_FILES) {
    return { status: "error", message: "The artwork could not be attached to the order." };
  }

  const folder = `orders/${orderId}/`;
  if (paths.some((path) => !path.startsWith(folder) || path.slice(folder.length).includes("/"))) {
    return { status: "error", message: "The artwork could not be attached to the order." };
  }

  const supabase = createShopClient();
  if (!supabase) {
    return { status: "error", message: "The order could not be finished." };
  }

  const { data: listed, error: listError } = await supabase.storage
    .from(ARTWORK_BUCKET)
    .list(`orders/${orderId}`);

  if (listError || !listed) {
    console.error(listError);
    return { status: "error", message: "The uploaded artwork could not be confirmed." };
  }

  const stored = new Set(listed.map((item) => item.name));
  const missing = paths.some((path) => !stored.has(path.slice(folder.length)));
  if (missing) {
    return { status: "error", message: "The uploaded artwork could not be confirmed." };
  }

  const { data, error } = await supabase
    .from("orders")
    .update({ artwork_url: JSON.stringify(paths) })
    .eq("id", orderId)
    .is("artwork_url", null)
    .select("order_code, total_price")
    .single();

  if (error || !data?.order_code) {
    console.error(error);
    return { status: "error", message: "The order could not be finished." };
  }

  await notifyOrderReceived(orderId);

  return {
    status: "success",
    orderCode: data.order_code,
    total: String(data.total_price),
  };
}

export async function abandonIncompleteOrder(orderId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) {
    return;
  }

  const supabase = createShopClient();
  if (!supabase) {
    return;
  }

  const { data } = await supabase
    .from("orders")
    .select("id, artwork_url, created_at")
    .eq("id", orderId)
    .maybeSingle();

  if (!data || data.artwork_url) {
    return;
  }

  const age = Date.now() - new Date(data.created_at).getTime();
  if (!Number.isFinite(age) || age > 2 * 60 * 60 * 1000) {
    return;
  }

  const { data: listed } = await supabase.storage.from(ARTWORK_BUCKET).list(`orders/${orderId}`);
  const names = (listed ?? []).map((item) => item.name).filter(Boolean);
  if (names.length) {
    await supabase.storage
      .from(ARTWORK_BUCKET)
      .remove(names.map((name) => `orders/${orderId}/${name}`));
  }

  await supabase.from("orders").delete().eq("id", orderId).is("artwork_url", null);
}

function validateFiles(files: OrderFileInput[], settings: ShopConfig) {
  if (!Array.isArray(files) || (files.length === 0 && settings.uploads.requireArtworkAtCheckout)) {
    return "Add at least one print-ready file.";
  }
  if (files.length > ARTWORK_MAX_FILES) {
    return `Upload up to ${ARTWORK_MAX_FILES} files.`;
  }

  const limits = {
    extensions: settings.uploads.allowedExtensions,
    maxBytes: settings.uploads.maxFileSizeMb * 1024 * 1024,
  };
  for (const file of files) {
    const message = validateArtworkMetadata(file, limits);
    if (message) {
      return `${file.name || "A file"}: ${message}`;
    }
  }

  return null;
}

function requiredChoice(
  value: string,
  product: Product,
  list: "paper_stocks" | "sizes" | "finishes",
) {
  const choices = product.options_json[list];
  const id = value.trim();
  if (!choices?.length) {
    return "";
  }
  if (!id || !choices.some((choice) => choice.id === id)) {
    return false;
  }
  return id;
}
