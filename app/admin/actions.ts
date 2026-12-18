"use server";

import { revalidatePath } from "next/cache";
import { isOrderStatus } from "@/lib/database";
import { freshSession } from "@/lib/session";
import { notifyOrderStatus } from "@/lib/shop-mail";
import { createShopClient } from "@/lib/supabase";

export type StatusUpdateState = {
  message: string;
} | null;

export async function updateOrderStatus(
  _state: StatusUpdateState,
  formData: FormData,
): Promise<StatusUpdateState> {
  const staff = await freshSession();
  if (!staff || staff.role !== "admin") {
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
    .select("status, customer_email, order_code")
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
  const mailed = await notifyOrderStatus({
    orderCode: existing.order_code,
    customerEmail: existing.customer_email,
    status: nextStatus,
    note,
  });
  if (mailed && !mailed.ok) {
    return { message: `Status saved. The customer email was not sent. ${mailed.message}` };
  }
  if (mailed?.ok) {
    return { message: "Status saved. The customer was emailed." };
  }
  return { message: "Status saved. The history entry was added." };
}
