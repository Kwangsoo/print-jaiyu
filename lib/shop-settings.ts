import "server-only";

import { cache } from "react";
import { revalidatePath } from "next/cache";
import type { Json } from "@/lib/database";
import {
  configFromWrite,
  defaultShopConfig,
  parseStoredConfig,
  publicSettings,
  type ShopConfig,
  type ShopConfigPublic,
  type ShopSettingsWrite,
} from "@/lib/shop-config";
import { createShopClient } from "@/lib/supabase";

const settingsId = "default";
const missingTable =
  "Run supabase/settings.sql in the Supabase SQL editor, then save again. Until then the shop uses the built-in defaults.";

export type ShopSettingsRecord = {
  config: ShopConfig;
  stored: boolean;
  notice: string;
};

export type ShopSettingsSaveResult =
  | { ok: true; message: string; config: ShopConfigPublic }
  | { ok: false; message: string; status: number };

let warnedMissing = false;

export const getShopSettings = cache(async () => {
  const record = await readShopSettings();
  return record.config;
});

export async function readShopSettings(): Promise<ShopSettingsRecord> {
  const defaults = defaultShopConfig();
  const supabase = createShopClient();
  if (!supabase) {
    return {
      config: defaults,
      stored: false,
      notice: "Settings cannot be saved until SUPABASE_SECRET_KEY is set.",
    };
  }

  const { data, error } = await supabase
    .from("shop_settings")
    .select("config, updated_at, updated_by")
    .eq("id", settingsId)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error)) {
      if (!warnedMissing) {
        warnedMissing = true;
        console.error(missingTable);
      }
      return { config: defaults, stored: false, notice: missingTable };
    }
    console.error(error);
    return {
      config: defaults,
      stored: false,
      notice: "Saved settings could not be read. The shop is using the built-in defaults.",
    };
  }

  if (!data) {
    return { config: defaults, stored: true, notice: "" };
  }

  const parsed = parseStoredConfig(data.config);
  if ("error" in parsed) {
    console.error(parsed.error);
    return {
      config: defaults,
      stored: true,
      notice: "The saved settings could not be read, so the built-in defaults are showing.",
    };
  }

  return {
    config: {
      ...parsed.config,
      updatedAt: data.updated_at,
      updatedBy: data.updated_by,
    },
    stored: true,
    notice: "",
  };
}

export async function saveShopSettings(
  write: ShopSettingsWrite,
  updatedBy: string,
): Promise<ShopSettingsSaveResult> {
  const current = await readShopSettings();
  if (!current.stored && current.notice) {
    return { ok: false, message: current.notice, status: 503 };
  }

  const parsed = configFromWrite(write, current.config.smtp.password);
  if ("error" in parsed) {
    return { ok: false, message: parsed.error, status: 400 };
  }

  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false, message: "Settings cannot be saved until SUPABASE_SECRET_KEY is set.", status: 503 };
  }

  const updatedAt = new Date().toISOString();
  const config = { ...parsed.config, updatedAt, updatedBy };
  const { error } = await supabase.from("shop_settings").upsert({
    id: settingsId,
    config: config as unknown as Json,
    updated_at: updatedAt,
    updated_by: updatedBy,
  });

  if (error) {
    console.error(error);
    if (isMissingTable(error)) {
      return { ok: false, message: missingTable, status: 503 };
    }
    return { ok: false, message: "The settings could not be saved.", status: 500 };
  }

  revalidatePath("/", "layout");
  revalidatePath("/order");
  revalidatePath("/admin");
  revalidatePath("/admin/settings");
  return { ok: true, message: "Saved.", config: publicSettings(config) };
}

function isMissingTable(error: { code?: string; message?: string }) {
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /shop_settings/i.test(error.message ?? "")
  );
}
