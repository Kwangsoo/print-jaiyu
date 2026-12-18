import { cache } from "react";
import {
  productCategoryLabels,
  type Product,
  type ProductCategory,
} from "@/lib/database";
import { isProductCategory } from "@/lib/product-display";
import { readProductOptions } from "@/lib/product-options";
import { createCatalogClient } from "@/lib/supabase";

export type CatalogResult =
  | { status: "ok"; products: Product[] }
  | { status: "unconfigured" }
  | { status: "error" };

export type ProductResult =
  | { status: "ok"; product: Product }
  | { status: "missing" }
  | { status: "unconfigured" }
  | { status: "error" };

export const getActiveProducts = cache(async (): Promise<CatalogResult> => {
  const supabase = createCatalogClient();
  if (!supabase) {
    return { status: "unconfigured" };
  }

  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, slug, category, description, base_price, turnaround_days, options_json, image_url, is_active",
    )
    .eq("is_active", true)
    .order("name");

  if (error) {
    return { status: "error" };
  }

  const products = (data ?? []).flatMap((row) => {
    const product = normalizeProduct(row);
    return product ? [product] : [];
  });

  return { status: "ok", products };
});

export async function getProductBySlug(slug: string): Promise<ProductResult> {
  const result = await getActiveProducts();
  if (result.status !== "ok") {
    return result;
  }

  const product = result.products.find((item) => item.slug === slug);
  if (!product) {
    return { status: "missing" };
  }

  return { status: "ok", product };
}

function normalizeProduct(row: unknown): Product | null {
  if (!row || typeof row !== "object") {
    return null;
  }

  const record = row as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    typeof record.name !== "string" ||
    typeof record.slug !== "string" ||
    !isProductCategory(String(record.category))
  ) {
    return null;
  }

  const category = record.category as ProductCategory;
  if (!(category in productCategoryLabels)) {
    return null;
  }

  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    category,
    description: typeof record.description === "string" ? record.description : "",
    base_price: asMoney(record.base_price),
    turnaround_days: asWholeNumber(record.turnaround_days),
    options_json: readProductOptions(record.options_json),
    image_url: typeof record.image_url === "string" ? record.image_url : null,
    is_active: record.is_active !== false,
  };
}

function asMoney(value: unknown) {
  if (typeof value === "string" && value.trim()) {
    return value;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return value.toFixed(2);
  }

  return "0.00";
}

function asWholeNumber(value: unknown) {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) {
    return 0;
  }

  return Math.max(0, Math.floor(amount));
}
