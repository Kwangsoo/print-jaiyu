import { cache } from "react";
import {
  productCategoryLabels,
  type Product,
  type ProductCategory,
  type ProductOptionChoice,
  type ProductOptions,
  type ProductQuantityOption,
} from "@/lib/database";
import { isProductCategory } from "@/lib/product-display";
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
    options_json: normalizeOptions(record.options_json),
    image_url: typeof record.image_url === "string" ? record.image_url : null,
    is_active: record.is_active !== false,
  };
}

function normalizeOptions(value: unknown): ProductOptions {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const record = value as Record<string, unknown>;
  return {
    paper_stocks: asChoices(record.paper_stocks),
    sizes: asChoices(record.sizes),
    finishes: asChoices(record.finishes),
    quantities: asQuantities(record.quantities),
  };
}

function asChoices(value: unknown): ProductOptionChoice[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const choices = value.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return [];
    }

    const record = item as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.label !== "string") {
      return [];
    }

    return [
      {
        id: record.id,
        label: record.label,
        price_delta: asDecimal(record.price_delta),
      },
    ];
  });

  return choices.length ? choices : undefined;
}

function asQuantities(value: unknown): ProductQuantityOption[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const tiers = value.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return [];
    }

    const record = item as Record<string, unknown>;
    const quantity = asWholeNumber(record.quantity);
    if (quantity < 1) {
      return [];
    }

    return [{ quantity, price: asDecimal(record.price) }];
  });

  return tiers.length ? tiers : undefined;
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

function asDecimal(value: unknown) {
  const amount = typeof value === "number" ? value : Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function asWholeNumber(value: unknown) {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) {
    return 0;
  }

  return Math.max(0, Math.floor(amount));
}
