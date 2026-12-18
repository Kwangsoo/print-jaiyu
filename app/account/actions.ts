"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  changeEmail,
  changePassword,
  closeAccount,
  deleteAddress,
  markDefaultAddress,
  saveAddress,
  savePreferences,
  toggleSavedProduct,
  updateProfile,
} from "@/lib/account-store";
import { cancelAccountOrder, requestReprint } from "@/lib/account-orders";
import { requireActionUser } from "@/lib/guard";

export async function saveProfile(_state: string, formData: FormData) {
  const result = await updateProfile({
    name: String(formData.get("name") ?? ""),
    phone: String(formData.get("phone") ?? ""),
  });
  if (result.ok) {
    revalidatePath("/account", "layout");
  }
  return result.message;
}

export async function saveEmail(_state: string, formData: FormData) {
  const result = await changeEmail({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  return result.message;
}

export async function savePassword(_state: string, formData: FormData) {
  const next = String(formData.get("password") ?? "");
  if (next !== String(formData.get("confirm") ?? "")) {
    return "Enter the same password in both fields.";
  }
  const result = await changePassword({
    currentPassword: String(formData.get("current") ?? ""),
    nextPassword: next,
  });
  return result.message;
}

export async function saveAddressAction(_state: string, formData: FormData) {
  const result = await saveAddress({
    id: String(formData.get("id") ?? ""),
    label: String(formData.get("label") ?? ""),
    fullName: String(formData.get("fullName") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    line1: String(formData.get("line1") ?? ""),
    line2: String(formData.get("line2") ?? ""),
    city: String(formData.get("city") ?? ""),
    state: String(formData.get("state") ?? ""),
    postalCode: String(formData.get("postalCode") ?? ""),
    country: String(formData.get("country") ?? ""),
    isDefaultShipping: formData.get("shipping") === "on",
    isDefaultBilling: formData.get("billing") === "on",
  });
  if (result.ok) {
    revalidatePath("/account/addresses");
  }
  return result.message;
}

export async function removeAddressAction(formData: FormData) {
  const result = await deleteAddress(String(formData.get("id") ?? ""));
  if (!result.ok && result.message.startsWith("Sign in")) {
    redirect("/login?next=/account/addresses");
  }
  revalidatePath("/account/addresses");
}

export async function defaultAddressAction(formData: FormData) {
  const kind = formData.get("kind") === "billing" ? "billing" : "shipping";
  const result = await markDefaultAddress(String(formData.get("id") ?? ""), kind);
  if (!result.ok && result.message.startsWith("Sign in")) {
    redirect("/login?next=/account/addresses");
  }
  revalidatePath("/account/addresses");
}

export async function savePreferenceAction(_state: string, formData: FormData) {
  const result = await savePreferences({
    orderEmail: formData.get("orderEmail") === "on",
    orderSms: formData.get("orderSms") === "on",
    marketing: formData.get("marketing") === "on",
  });
  if (result.ok) {
    revalidatePath("/account/preferences");
  }
  return result.message;
}

export async function closeAccountAction(_state: string, formData: FormData) {
  if (formData.get("confirm") !== "on") {
    return "Confirm that print orders already placed stay with the shop.";
  }
  const result = await closeAccount(String(formData.get("password") ?? ""));
  if (!result.ok) {
    return result.message;
  }
  redirect("/login?closed=1");
}

export async function toggleSavedAction(formData: FormData) {
  const productId = String(formData.get("productId") ?? "");
  const next = String(formData.get("next") ?? "/account/saved");
  const result = await toggleSavedProduct(productId);
  if (!result.ok) {
    redirect(`/login?next=${encodeURIComponent(next.startsWith("/") ? next : "/account/saved")}`);
  }
  revalidatePath("/account/saved");
  revalidatePath("/products", "layout");
}

export async function cancelOrderAction(_state: string, formData: FormData) {
  const user = await requireActionUser();
  if (!user) {
    return "Sign in again to change this order.";
  }
  const result = await cancelAccountOrder(
    user,
    String(formData.get("orderId") ?? ""),
    String(formData.get("reason") ?? ""),
    String(formData.get("detail") ?? ""),
  );
  if (result.ok) {
    revalidatePath("/account", "layout");
  }
  return result.message;
}

export async function reprintOrderAction(_state: string, formData: FormData) {
  const user = await requireActionUser();
  if (!user) {
    return "Sign in again to change this order.";
  }
  const result = await requestReprint(
    user,
    String(formData.get("orderId") ?? ""),
    String(formData.get("reason") ?? ""),
    String(formData.get("detail") ?? ""),
  );
  if (result.ok) {
    revalidatePath("/account", "layout");
  }
  return result.message;
}
