import { revalidatePath } from "next/cache";
import type { ProductCategory, ProductOptions } from "@/lib/database";
import { isProductCategory } from "@/lib/product-display";
import {
  buildPreset,
  catalogNumbers,
  colorBadges,
  isPrintPreset,
  matchesColorFilter,
  parseDraft,
  presetCategory,
  projectStorefront,
  quantitySpan,
  specFromLegacy,
  validateDraft,
  type PrintPresetId,
  type ProductDraft,
  type ProductPrintSpec,
} from "@/lib/print-spec";
import { readProductOptions } from "@/lib/product-options";
import { createShopClient } from "@/lib/supabase";

export type AdminProduct = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  category: ProductCategory;
  description: string;
  imageUrl: string | null;
  isActive: boolean;
  specs: ProductPrintSpec;
  createdAt: string;
  updatedAt: string;
  /** False until the offset specification has been saved. */
  configured: boolean;
  paperCount: number;
  finishingCount: number;
  quantityLabel: string;
};

export type ProductWrite = {
  name: string;
  slug: string;
  sku: string;
  category: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
  preset: string;
};

type Failure = { ok: false; message: string; status: number };
type Shop = NonNullable<ReturnType<typeof createShopClient>>;

export function filterAdminProducts(
  products: AdminProduct[],
  filters: { q?: string; category?: string; status?: string; color?: string },
) {
  const needle = filters.q?.trim().toLowerCase() ?? "";
  return products.filter((product) => {
    if (filters.category && product.category !== filters.category) {
      return false;
    }
    if (filters.status === "active" && !product.isActive) {
      return false;
    }
    if (filters.status === "hidden" && product.isActive) {
      return false;
    }
    if (!matchesColorFilter(product.configured ? product.specs : undefined, filters.color ?? "")) {
      return false;
    }
    if (!needle) {
      return true;
    }
    return [product.name, product.slug, product.sku, product.description].join(" ").toLowerCase().includes(needle);
  });
}

export function productBadges(product: AdminProduct) {
  return colorBadges(product.configured ? product.specs : undefined, !product.configured);
}

export async function listAdminProducts(): Promise<{ ok: true; products: AdminProduct[] } | Failure> {
  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false, message: "Set SUPABASE_SECRET_KEY before editing the catalog.", status: 500 };
  }

  const { data, error } = await supabase
    .from("products")
    .select("id, name, slug, category, description, base_price, turnaround_days, options_json, image_url, is_active")
    .order("name");
  if (error || !data) {
    console.error(error?.code);
    return { ok: false, message: "Products could not be loaded.", status: 500 };
  }

  return { ok: true, products: data.flatMap((row) => toAdminProduct(row) ?? []) };
}

export async function getAdminProduct(id: string): Promise<{ ok: true; product: AdminProduct } | Failure> {
  if (!isId(id)) {
    return { ok: false, message: "That product was not found.", status: 404 };
  }
  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false, message: "Set SUPABASE_SECRET_KEY before editing the catalog.", status: 500 };
  }
  const { data, error } = await supabase
    .from("products")
    .select("id, name, slug, category, description, base_price, turnaround_days, options_json, image_url, is_active")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error(error.code);
    return { ok: false, message: "The product could not be loaded.", status: 500 };
  }
  const product = data ? toAdminProduct(data) : null;
  if (!product) {
    return { ok: false, message: "That product was not found.", status: 404 };
  }
  return { ok: true, product };
}

export async function createAdminProduct(input: ProductWrite): Promise<{ ok: true; id: string } | Failure> {
  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false, message: "Set SUPABASE_SECRET_KEY before editing the catalog.", status: 500 };
  }
  if (!isProductCategory(input.category) || !isPrintPreset(input.preset)) {
    return { ok: false, message: "Choose a category and a starting preset.", status: 400 };
  }
  const preset = buildPreset(input.preset);
  const draft = parseDraft({
    name: input.name || preset.name,
    slug: input.slug,
    sku: input.sku,
    category: input.category || presetCategory(input.preset),
    description: input.description || preset.description,
    imageUrl: input.imageUrl,
    isActive: input.isActive,
    specs: preset.specs,
  });
  if (!draft) {
    return { ok: false, message: "The product could not be read.", status: 400 };
  }
  const message = await draftError(supabase, draft, null);
  if (message) {
    return { ok: false, message, status: 400 };
  }
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("products")
    .insert(rowFromDraft(draft, now, now))
    .select("id")
    .single();
  if (error || !data) {
    console.error(error?.code);
    return { ok: false, message: writeError(error?.code), status: 400 };
  }
  refreshCatalog();
  return { ok: true, id: data.id };
}

export async function saveAdminProduct(id: string, value: unknown): Promise<{ ok: true; product: AdminProduct } | Failure> {
  if (!isId(id)) {
    return { ok: false, message: "That product was not found.", status: 404 };
  }
  const draft = parseDraft(value);
  if (!draft) {
    return { ok: false, message: "The product could not be read.", status: 400 };
  }
  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false, message: "Set SUPABASE_SECRET_KEY before editing the catalog.", status: 500 };
  }
  const existing = await getAdminProduct(id);
  if (!existing.ok) {
    return existing;
  }
  const message = await draftError(supabase, draft, id);
  if (message) {
    return { ok: false, message, status: 400 };
  }
  const { data, error } = await supabase
    .from("products")
    .update(rowFromDraft(draft, existing.product.createdAt || new Date().toISOString(), new Date().toISOString()))
    .eq("id", id)
    .select("id, name, slug, category, description, base_price, turnaround_days, options_json, image_url, is_active")
    .single();
  if (error || !data) {
    console.error(error?.code);
    return { ok: false, message: writeError(error?.code), status: 400 };
  }
  const product = toAdminProduct(data);
  if (!product) {
    return { ok: false, message: "The product could not be saved.", status: 500 };
  }
  refreshCatalog();
  return { ok: true, product };
}

export async function setAdminProductStatus(id: string, isActive: boolean): Promise<{ ok: true } | Failure> {
  const existing = await getAdminProduct(id);
  if (!existing.ok) {
    return existing;
  }
  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false, message: "Set SUPABASE_SECRET_KEY before editing the catalog.", status: 500 };
  }
  if (isActive) {
    const message = await draftError(supabase, { ...productToDraft(existing.product), isActive: true }, id);
    if (message) {
      return { ok: false, message, status: 400 };
    }
  }
  const { error } = await supabase.from("products").update({ is_active: isActive }).eq("id", id);
  if (error) {
    console.error(error.code);
    return { ok: false, message: "The product status could not be changed.", status: 400 };
  }
  refreshCatalog();
  return { ok: true };
}

export async function deleteAdminProduct(id: string): Promise<{ ok: true } | Failure> {
  if (!isId(id)) {
    return { ok: false, message: "That product was not found.", status: 404 };
  }
  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false, message: "Set SUPABASE_SECRET_KEY before editing the catalog.", status: 500 };
  }
  const { count, error: countError } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("product_id", id);
  if (countError) {
    console.error(countError.code);
    return { ok: false, message: "The product could not be checked against orders.", status: 500 };
  }
  if ((count ?? 0) > 0) {
    return {
      ok: false,
      message: "This product is on an order, so it stays in the catalog. Hide it instead.",
      status: 409,
    };
  }
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) {
    console.error(error.code);
    return { ok: false, message: "The product could not be deleted.", status: 400 };
  }
  refreshCatalog();
  return { ok: true };
}

export async function duplicateAdminProduct(id: string): Promise<{ ok: true; id: string } | Failure> {
  const existing = await getAdminProduct(id);
  if (!existing.ok) {
    return existing;
  }
  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false, message: "Set SUPABASE_SECRET_KEY before editing the catalog.", status: 500 };
  }
  const products = await listAdminProducts();
  if (!products.ok) {
    return products;
  }
  const slug = nextCopy(existing.product.slug, products.products.map((product) => product.slug));
  const sku = nextCopy(existing.product.sku || existing.product.slug, products.products.map((product) => product.sku.toLowerCase())).toUpperCase();
  const draft: ProductDraft = {
    ...productToDraft(existing.product),
    name: `${existing.product.name} copy`.slice(0, 120),
    slug,
    sku,
    isActive: false,
  };
  const message = validateDraft(draft, false, false);
  if (message) {
    return { ok: false, message, status: 400 };
  }
  const now = new Date().toISOString();
  const { data, error } = await supabase.from("products").insert(rowFromDraft(draft, now, now)).select("id").single();
  if (error || !data) {
    console.error(error?.code);
    return { ok: false, message: writeError(error?.code), status: 400 };
  }
  refreshCatalog();
  return { ok: true, id: data.id };
}

export function productToDraft(product: AdminProduct): ProductDraft {
  return {
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    category: product.category,
    description: product.description,
    imageUrl: product.imageUrl ?? "",
    isActive: product.isActive,
    specs: product.specs,
  };
}

async function draftError(supabase: Shop, draft: ProductDraft, exceptId: string | null) {
  const { data, error } = await supabase.from("products").select("id, slug, options_json");
  if (error || !data) {
    console.error(error?.code);
    return "The catalog could not be checked.";
  }
  const sku = draft.sku.trim().toUpperCase();
  const slugTaken = data.some((row) => row.id !== exceptId && row.slug === draft.slug);
  const skuTaken = data.some((row) => {
    if (row.id === exceptId) {
      return false;
    }
    const options = readProductOptions(row.options_json);
    return (options.sku ?? "").trim().toUpperCase() === sku;
  });
  return validateDraft(draft, skuTaken, slugTaken);
}

function rowFromDraft(draft: ProductDraft, createdAt: string, updatedAt: string) {
  const specs: ProductPrintSpec = { ...draft.specs, updatedAt };
  const numbers = catalogNumbers(specs);
  const options: ProductOptions = {
    sku: draft.sku.trim().toUpperCase(),
    createdAt,
    ...projectStorefront(specs),
    print: specs,
  };
  return {
    name: draft.name.trim(),
    slug: draft.slug,
    category: draft.category,
    description: draft.description,
    image_url: draft.imageUrl || null,
    is_active: draft.isActive,
    base_price: numbers.basePrice,
    turnaround_days: numbers.turnaroundDays,
    options_json: options,
  };
}

function toAdminProduct(row: unknown): AdminProduct | null {
  if (!row || typeof row !== "object") {
    return null;
  }
  const record = row as Record<string, unknown>;
  if (typeof record.id !== "string" || typeof record.name !== "string" || typeof record.slug !== "string") {
    return null;
  }
  if (!isProductCategory(String(record.category))) {
    return null;
  }
  const options = readProductOptions(record.options_json);
  const turnaround = typeof record.turnaround_days === "number" ? record.turnaround_days : 0;
  const configured = Boolean(options.print);
  const specs = options.print ?? specFromLegacy(options, turnaround);
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    sku: options.sku?.trim() || "",
    category: record.category as ProductCategory,
    description: typeof record.description === "string" ? record.description : "",
    imageUrl: typeof record.image_url === "string" ? record.image_url : null,
    isActive: record.is_active !== false,
    specs,
    createdAt: options.createdAt ?? "",
    updatedAt: specs.updatedAt,
    configured,
    paperCount: configured
      ? specs.papers.filter((paper) => paper.enabled).length
      : (options.paper_stocks?.length ?? 0),
    finishingCount: configured
      ? specs.finishing.filter((item) => item.enabled).length
      : (options.finishes?.length ?? 0),
    quantityLabel: quantitySpan(configured ? specs : undefined, options.quantities),
  };
}

function nextCopy(value: string, taken: string[]) {
  const base = value.toLowerCase().replace(/-copy(-\d+)?$/, "") || "product";
  let slug = `${base}-copy`;
  let count = 2;
  const used = new Set(taken.map((item) => item.toLowerCase()));
  while (used.has(slug)) {
    slug = `${base}-copy-${count}`;
    count += 1;
  }
  return slug;
}

function refreshCatalog() {
  revalidatePath("/admin/products");
  revalidatePath("/products", "layout");
  revalidatePath("/services");
  revalidatePath("/order");
}

function writeError(code: string | undefined) {
  if (code === "23505") {
    return "That slug is already used.";
  }
  if (code === "23514") {
    return "Check the slug, price, and turnaround.";
  }
  return "The product could not be saved.";
}

function isId(value: string) {
  return /^[0-9a-f-]{36}$/i.test(value);
}

export type { PrintPresetId };
