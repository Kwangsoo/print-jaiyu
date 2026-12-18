import { apiAdmin, apiError } from "@/lib/api-user";
import { publicSettings, type ShopSettingsWrite } from "@/lib/shop-config";
import { readShopSettings, saveShopSettings } from "@/lib/shop-settings";

export async function GET() {
  const admin = await apiAdmin();
  if (admin instanceof Response) {
    return admin;
  }

  const record = await readShopSettings();
  return Response.json({
    config: publicSettings(record.config),
    stored: record.stored,
    notice: record.notice,
  });
}

export async function PUT(request: Request) {
  const admin = await apiAdmin();
  if (admin instanceof Response) {
    return admin;
  }

  const write = await readWrite(request);
  if (!write) {
    return apiError("The settings could not be read.", 400);
  }

  const result = await saveShopSettings(write, admin.email);
  if (!result.ok) {
    return apiError(result.message, result.status);
  }
  return Response.json({ message: result.message, config: result.config });
}

async function readWrite(request: Request): Promise<ShopSettingsWrite | null> {
  const text = await request.text();
  if (text.length > 30000) {
    return null;
  }
  try {
    const body = JSON.parse(text) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body) || !("config" in body)) {
      return null;
    }
    const record = body as { config?: unknown; smtpPassword?: unknown; clearSmtpPassword?: unknown };
    if (!record.config || typeof record.config !== "object" || Array.isArray(record.config)) {
      return null;
    }
    return {
      config: record.config as ShopSettingsWrite["config"],
      smtpPassword: typeof record.smtpPassword === "string" ? record.smtpPassword : undefined,
      clearSmtpPassword: record.clearSmtpPassword === true,
    };
  } catch {
    return null;
  }
}
