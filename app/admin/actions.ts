"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isOrderStatus } from "@/lib/database";
import { clearStaffSession, getStaffSession, isStaffEmail, setStaffSession, staffEmails } from "@/lib/staff";
import { createAuthClient, createShopClient } from "@/lib/supabase";

export async function signIn(_state: string, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    return "Enter the staff email and password.";
  }
  if (!staffEmails().length) {
    return "Add staff emails to STAFF_EMAILS before anyone can sign in.";
  }

  const supabase = createAuthClient();
  if (!supabase) {
    return "Sign-in is not connected.";
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  const signedInEmail = data.user?.email;
  if (error || !data.session || !signedInEmail) {
    return "The email or password is not valid.";
  }
  if (!isStaffEmail(signedInEmail)) {
    return "This account is not on the shop staff list.";
  }

  await setStaffSession(data.session.access_token, data.session.expires_in);
  redirect("/admin");
}

export async function signOut() {
  await clearStaffSession();
  redirect("/admin");
}

export type StatusUpdateState = {
  message: string;
} | null;

export async function updateOrderStatus(
  _state: StatusUpdateState,
  formData: FormData,
): Promise<StatusUpdateState> {
  const staff = await getStaffSession();
  if (!staff) {
    return { message: "Sign in again to update this order." };
  }

  const orderId = String(formData.get("orderId") ?? "");
  const nextStatus = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(orderId) || !isOrderStatus(nextStatus)) {
    return { message: "Choose a valid status." };
  }
  if (note.length > 500) {
    return { message: "Keep the status note under 500 characters." };
  }

  const supabase = createShopClient();
  if (!supabase) {
    return { message: "Orders cannot be updated until SUPABASE_SECRET_KEY is set." };
  }

  const { data: existing, error: readError } = await supabase
    .from("orders")
    .select("status")
    .eq("id", orderId)
    .maybeSingle();

  if (readError || !existing || !isOrderStatus(existing.status)) {
    console.error(readError);
    return { message: "That order could not be updated." };
  }
  if (existing.status === nextStatus) {
    return { message: "That job is already at this stage." };
  }

  const { data: updated, error: updateError } = await supabase
    .from("orders")
    .update({ status: nextStatus })
    .eq("id", orderId)
    .eq("status", existing.status)
    .select("id")
    .maybeSingle();

  if (updateError || !updated) {
    console.error(updateError);
    return { message: "That order changed. Reload and try again." };
  }

  if (note) {
    const { data: history, error: historyError } = await supabase
      .from("order_status_history")
      .select("id")
      .eq("order_id", orderId)
      .eq("status", nextStatus)
      .order("changed_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (historyError || !history) {
      console.error(historyError);
    } else {
      const { error: noteError } = await supabase
        .from("order_status_history")
        .update({ note })
        .eq("id", history.id);
      if (noteError) {
        console.error(noteError);
      }
    }
  }

  revalidatePath("/admin");
  return { message: "Status saved. The history entry was added." };
}
