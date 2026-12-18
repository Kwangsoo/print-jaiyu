import { apiAdmin, apiError } from "@/lib/api-user";
import { configFromWrite, type ShopSettingsWrite } from "@/lib/shop-config";
import { sendTestOrderMail, testMailSummary } from "@/lib/shop-mail";
import { readShopSettings } from "@/lib/shop-settings";

export async function POST(request: Request) {
  const admin = await apiAdmin();
  if (admin instanceof Response) {
    return admin;
  }

  const text = await request.text();
  if (text.length > 30000) {
    return apiError("The test email could not be read.", 400);
  }

  let write: ShopSettingsWrite;
  try {
    const body = JSON.parse(text) as { config?: unknown; smtpPassword?: unknown; clearSmtpPassword?: unknown };
    if (!body?.config || typeof body.config !== "object" || Array.isArray(body.config)) {
      return apiError("The test email could not be read.", 400);
    }
    write = {
      config: body.config as ShopSettingsWrite["config"],
      smtpPassword: typeof body.smtpPassword === "string" ? body.smtpPassword : undefined,
      clearSmtpPassword: body.clearSmtpPassword === true,
    };
  } catch {
    return apiError("The test email could not be read.", 400);
  }

  const current = await readShopSettings();
  const parsed = configFromWrite(write, current.config.smtp.password);
  if ("error" in parsed) {
    return apiError(parsed.error, 400);
  }

  const result = await sendTestOrderMail(parsed.config);
  const message = testMailSummary(result, parsed.config);
  if (!result.ok) {
    return apiError(message, 502);
  }
  return Response.json({ message });
}
