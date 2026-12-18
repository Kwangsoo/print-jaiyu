"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createAdminProduct,
  deleteAdminProduct,
  duplicateAdminProduct,
  saveAdminProduct,
  setAdminProductStatus,
} from "@/lib/admin-products";
import { safeNextPath } from "@/lib/safe-next";
import { freshSession } from "@/lib/session";

export async function createProductAction(_state: string, formData: FormData) {
  if (!(await isStaff())) {
    return "Sign in as staff to add a product.";
  }

  const result = await createAdminProduct({
    name: String(formData.get("name") ?? ""),
    slug: String(formData.get("slug") ?? ""),
    sku: String(formData.get("sku") ?? ""),
    category: String(formData.get("category") ?? ""),
    description: String(formData.get("description") ?? ""),
    imageUrl: String(formData.get("imageUrl") ?? ""),
    isActive: formData.get("isActive") === "on",
    preset: String(formData.get("preset") ?? "blank"),
  });
  if (!result.ok) {
    return result.message;
  }

  refreshCatalog();
  redirect(`/admin/products/${result.id}`);
}

export async function saveProductAction(_state: string, formData: FormData) {
  if (!(await isStaff())) {
    return "Sign in as staff to save this product.";
  }

  const id = String(formData.get("id") ?? "");
  let payload: unknown;
  try {
    payload = JSON.parse(String(formData.get("payload") ?? ""));
  } catch {
    return "The product could not be read.";
  }

  const result = await saveAdminProduct(id, payload);
  if (!result.ok) {
    return result.message;
  }

  refreshCatalog();
  return "Saved.";
}

export async function setProductStatusAction(formData: FormData) {
  const next = safeNextPath(String(formData.get("next") ?? ""), "/admin/products");
  if (!(await isStaff())) {
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  const result = await setAdminProductStatus(String(formData.get("id") ?? ""), formData.get("isActive") === "true");
  refreshCatalog();
  redirect(result.ok ? next : withNotice(next, result.message));
}

export async function deleteProductAction(formData: FormData) {
  const next = safeNextPath(String(formData.get("next") ?? ""), "/admin/products");
  if (!(await isStaff())) {
    redirect(`/login?next=${encodeURIComponent("/admin/products")}`);
  }

  const result = await deleteAdminProduct(String(formData.get("id") ?? ""));
  refreshCatalog();
  redirect(result.ok ? "/admin/products?notice=Product deleted." : withNotice(next, result.message));
}

export async function duplicateProductAction(formData: FormData) {
  if (!(await isStaff())) {
    redirect("/login?next=/admin/products");
  }

  const result = await duplicateAdminProduct(String(formData.get("id") ?? ""));
  if (!result.ok) {
    const next = safeNextPath(String(formData.get("next") ?? ""), "/admin/products");
    redirect(withNotice(next, result.message));
  }

  refreshCatalog();
  redirect(`/admin/products/${result.id}`);
}

function refreshCatalog() {
  revalidatePath("/admin/products");
  revalidatePath("/products", "layout");
  revalidatePath("/services");
  revalidatePath("/order");
}

async function isStaff() {
  const user = await freshSession();
  return Boolean(user && user.role === "admin");
}

function withNotice(path: string, notice: string) {
  const [pathname, search] = path.split("?");
  const params = new URLSearchParams(search ?? "");
  params.set("notice", notice);
  return `${pathname}?${params.toString()}`;
}
