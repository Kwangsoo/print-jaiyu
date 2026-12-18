"use server";

import { freshSession } from "@/lib/session";
import { configFromWrite, type ShopSettingsWrite } from "@/lib/shop-config";
import { sendTestOrderMail, testMailSummary } from "@/lib/shop-mail";
import { readShopSettings, saveShopSettings, type ShopSettingsSaveResult } from "@/lib/shop-settings";

export async function saveSettingsAction(write: ShopSettingsWrite): Promise<ShopSettingsSaveResult> {
  const staff = await freshSession();
  if (!staff || staff.role !== "admin") {
    return { ok: false, message: "Sign in again to save settings.", status: 401 };
  }
  return saveShopSettings(write, staff.email);
}

export async function sendTestSettingsAction(write: ShopSettingsWrite) {
  const staff = await freshSession();
  if (!staff || staff.role !== "admin") {
    return { ok: false, message: "Sign in again to send a test email." };
  }

  const current = await readShopSettings();
  const parsed = configFromWrite(write, current.config.smtp.password);
  if ("error" in parsed) {
    return { ok: false, message: parsed.error };
  }

  const result = await sendTestOrderMail(parsed.config);
  return { ok: result.ok, message: testMailSummary(result, parsed.config) };
}
