"use server";

import { redirect } from "next/navigation";
import { validateEmail, validatePassword } from "@/lib/account-profile";
import { registerCustomer, requestPasswordReset, completePasswordReset } from "@/lib/account-store";
import { requestOrigin } from "@/lib/guard";
import { safeNextPath } from "@/lib/safe-next";
import { clearSession, destinationFor, signInWithPassword } from "@/lib/session";

export async function signIn(_state: string, formData: FormData) {
  const email = validateEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!email.ok || !password) {
    return "Enter the email and password.";
  }

  const result = await signInWithPassword(email.value, password, formData.get("remember") === "on");
  if (!result.ok) {
    return result.message;
  }

  redirect(destinationFor(result.user, safeNextPath(String(formData.get("next") ?? ""), "")));
}

export async function signOut() {
  await clearSession();
  redirect("/login");
}

export async function register(_state: string, formData: FormData) {
  const result = await registerCustomer({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!result.ok) {
    return result.message;
  }
  if (result.pendingEmail) {
    return "Check your email to confirm the account, then sign in.";
  }

  const next = safeNextPath(String(formData.get("next") ?? ""), "/account");
  redirect(next.startsWith("/admin") || next.startsWith("/login") ? "/account" : next);
}

export async function sendReset(_state: string, formData: FormData) {
  const origin = await requestOrigin();
  if (!origin) {
    return "The reset email could not be sent.";
  }

  const result = await requestPasswordReset(String(formData.get("email") ?? ""), `${origin}/reset`);
  return result.ok ? result.message : result.message;
}

export async function resetPassword(_state: string, formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password !== confirm) {
    return "Enter the same password in both fields.";
  }
  const checked = validatePassword(password);
  if (!checked.ok) {
    return checked.message;
  }

  const result = await completePasswordReset(String(formData.get("access_token") ?? ""), password);
  if (result.ok && "signedIn" in result && result.signedIn) {
    redirect("/account");
  }
  return result.message;
}
