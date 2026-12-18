import { shop } from "@/lib/site";

export const ARTWORK_EXTENSION_CHOICES = [
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "ai",
  "eps",
  "tif",
  "tiff",
  "psd",
] as const;

export type ArtworkExtensionChoice = (typeof ARTWORK_EXTENSION_CHOICES)[number];
export type TaxMode = "disabled" | "exclusive" | "inclusive";
export type PaymentMode = "sandbox" | "live";

export type OrderNotificationConfig = {
  orderReceivedEnabled: boolean;
  orderToEmails: string[];
  orderBccEmails: string[];
  orderCcEmails: string[];
  customerOrderConfirmationEnabled: boolean;
  orderStatusUpdateEmailsEnabled: boolean;
  fromName: string;
  fromEmail: string;
  replyToEmail: string;
};

export type ShopConfig = {
  general: {
    storeName: string;
    legalName: string;
    tagline: string;
    supportEmail: string;
    supportPhone: string;
    address: string;
    hours: string;
    timezone: string;
    currency: "USD";
    locale: "en-US";
  };
  notifications: OrderNotificationConfig;
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    password: string;
  };
  checkout: {
    minOrderAmount: number;
    allowGuestCheckout: boolean;
    cancellationWindowHours: number;
    taxMode: TaxMode;
    defaultTaxRate: number;
    taxId: string;
    localPickupEnabled: boolean;
    pickupInstructions: string;
  };
  uploads: {
    allowedExtensions: string[];
    maxFileSizeMb: number;
    requireArtworkAtCheckout: boolean;
    bleedInches: number;
    minimumDpi: number;
    proofRequired: boolean;
  };
  branding: {
    logoUrl: string;
    faviconUrl: string;
    ogImageUrl: string;
    defaultMetaTitle: string;
    defaultMetaDescription: string;
    indexingEnabled: boolean;
    announcementEnabled: boolean;
    announcement: string;
  };
  integrations: {
    paymentMode: PaymentMode;
    analyticsEnabled: boolean;
    analyticsId: string;
    sessionTimeoutMinutes: number;
    maintenanceMode: boolean;
    maintenanceMessage: string;
  };
  updatedAt: string;
  updatedBy: string;
};

export type ShopConfigPublic = Omit<ShopConfig, "smtp"> & {
  smtp: Omit<ShopConfig["smtp"], "password"> & { passwordSet: boolean };
};

export type ShopSettingsWrite = {
  config: ShopConfigPublic;
  smtpPassword?: string;
  clearSmtpPassword?: boolean;
};

const emailPattern = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

export function isEmail(value: string) {
  return emailPattern.test(value) && value.length <= 254 && !value.includes("..");
}

export function defaultShopConfig(): ShopConfig {
  return {
    general: {
      storeName: shop.name,
      legalName: "",
      tagline: "",
      supportEmail: "",
      supportPhone: "",
      address: "",
      hours: "",
      timezone: "America/Los_Angeles",
      currency: "USD",
      locale: "en-US",
    },
    notifications: {
      orderReceivedEnabled: false,
      orderToEmails: [],
      orderBccEmails: [],
      orderCcEmails: [],
      customerOrderConfirmationEnabled: false,
      orderStatusUpdateEmailsEnabled: false,
      fromName: shop.name,
      fromEmail: "",
      replyToEmail: "",
    },
    smtp: {
      host: "",
      port: 587,
      secure: false,
      user: "",
      password: "",
    },
    checkout: {
      minOrderAmount: 0,
      allowGuestCheckout: true,
      cancellationWindowHours: 0,
      taxMode: "disabled",
      defaultTaxRate: 0,
      taxId: "",
      localPickupEnabled: false,
      pickupInstructions: "",
    },
    uploads: {
      allowedExtensions: ["pdf", "png", "jpg", "jpeg", "ai", "eps"],
      maxFileSizeMb: 50,
      requireArtworkAtCheckout: true,
      bleedInches: 0.125,
      minimumDpi: 300,
      proofRequired: false,
    },
    branding: {
      logoUrl: "",
      faviconUrl: "",
      ogImageUrl: "",
      defaultMetaTitle: "",
      defaultMetaDescription: "",
      indexingEnabled: true,
      announcementEnabled: false,
      announcement: "",
    },
    integrations: {
      paymentMode: "sandbox",
      analyticsEnabled: false,
      analyticsId: "",
      sessionTimeoutMinutes: 60,
      maintenanceMode: false,
      maintenanceMessage: "The shop is closed for a short update. Please check back soon.",
    },
    updatedAt: "",
    updatedBy: "",
  };
}

export function publicSettings(config: ShopConfig): ShopConfigPublic {
  const { password, ...smtp } = config.smtp;
  return {
    ...config,
    smtp: { ...smtp, passwordSet: password.length > 0 },
  };
}

export function parseEmailList(value: string, label: string): { emails: string[] } | { error: string } {
  const parts = value
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (parts.length > 8) {
    return { error: `${label} can list at most 8 addresses.` };
  }

  const emails: string[] = [];
  for (const part of parts) {
    if (!isEmail(part)) {
      return { error: `${part} is not a valid email address.` };
    }
    const email = part.toLowerCase();
    if (!emails.includes(email)) {
      emails.push(email);
    }
  }
  return { emails };
}

export function chargedTotal(amount: number, checkout: ShopConfig["checkout"]) {
  const base = Number.isFinite(amount) ? amount : 0;
  if (checkout.taxMode === "exclusive" && checkout.defaultTaxRate > 0) {
    return Math.round(base * (1 + checkout.defaultTaxRate / 100) * 100) / 100;
  }
  return Math.round(base * 100) / 100;
}

export function safeAssetUrl(value: string) {
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) {
    return value;
  }
  try {
    const url = new URL(value);
    if (url.protocol === "https:") {
      return url.toString();
    }
  } catch {
    return "";
  }
  return "";
}

export function parseStoredConfig(value: unknown): { config: ShopConfig } | { error: string } {
  const parsed = parsePublicConfig(value);
  if ("error" in parsed) {
    return parsed;
  }
  const password = storedPassword(value);
  return {
    config: {
      ...parsed.config,
      smtp: { ...parsed.config.smtp, password },
    },
  };
}

export function configFromWrite(
  write: ShopSettingsWrite,
  existingPassword: string,
): { config: ShopConfig } | { error: string } {
  const parsed = parsePublicConfig(write.config);
  if ("error" in parsed) {
    return parsed;
  }

  let password = existingPassword;
  if (write.clearSmtpPassword) {
    password = "";
  }
  if (typeof write.smtpPassword === "string" && write.smtpPassword.length > 0) {
    if (write.smtpPassword.length > 200 || /[\r\n]/.test(write.smtpPassword)) {
      return { error: "That mail password cannot be saved." };
    }
    password = write.smtpPassword;
  }

  const config: ShopConfig = {
    ...parsed.config,
    smtp: { ...parsed.config.smtp, password },
  };
  const problem = validateShopConfig(config);
  if (problem) {
    return { error: problem };
  }
  return { config };
}

export function validateShopConfig(config: ShopConfig) {
  const notes = config.notifications;
  const sending =
    notes.orderReceivedEnabled ||
    notes.customerOrderConfirmationEnabled ||
    notes.orderStatusUpdateEmailsEnabled;
  if (notes.orderReceivedEnabled && notes.orderToEmails.length === 0) {
    return "Add at least one To address for new-order alerts.";
  }
  if (sending && !notes.fromEmail) {
    return "Add a From email before turning notifications on.";
  }
  if (sending && !config.smtp.host) {
    return "Add the mail host before turning notifications on.";
  }
  if (sending && config.smtp.user && !config.smtp.password) {
    return "Enter the mail password, or clear the mail username.";
  }
  return null;
}

function parsePublicConfig(input: unknown): { config: ShopConfig } | { error: string } {
  const source = record(input);
  const defaults = defaultShopConfig();
  const general = record(source.general);
  const notifications = record(source.notifications);
  const smtp = record(source.smtp);
  const checkout = record(source.checkout);
  const uploads = record(source.uploads);
  const branding = record(source.branding);
  const integrations = record(source.integrations);

  const timezone = timeZone(general.timezone, defaults.general.timezone);
  if (!timezone) {
    return { error: "Enter a timezone such as America/Los_Angeles." };
  }

  const to = emailArray(notifications.orderToEmails, "To");
  const cc = emailArray(notifications.orderCcEmails, "CC");
  const bcc = emailArray(notifications.orderBccEmails, "BCC");
  if (typeof to === "string") return { error: to };
  if (typeof cc === "string") return { error: cc };
  if (typeof bcc === "string") return { error: bcc };

  const fromEmail = optionalEmail(notifications.fromEmail, "From email");
  const replyTo = optionalEmail(notifications.replyToEmail, "Reply-To");
  const supportEmail = optionalEmail(general.supportEmail, "Support email");
  if (typeof fromEmail === "object") return fromEmail;
  if (typeof replyTo === "object") return replyTo;
  if (typeof supportEmail === "object") return supportEmail;

  const logo = asset(branding.logoUrl, "Logo");
  const favicon = asset(branding.faviconUrl, "Favicon");
  const ogImage = asset(branding.ogImageUrl, "Share image");
  if (typeof logo === "object") return logo;
  if (typeof favicon === "object") return favicon;
  if (typeof ogImage === "object") return ogImage;

  const analyticsId = trackingId(integrations.analyticsId);
  if (analyticsId === null) {
    return { error: "Use a Google tag (G- or GTM-) or a numeric Meta pixel id." };
  }

  const host = mailHost(smtp.host);
  if (host === null) {
    return { error: "Enter a mail host such as smtp.example.com." };
  }

  const extensions = extensionList(uploads.allowedExtensions);
  if (typeof extensions === "string") return { error: extensions };

  const taxMode = oneOf(checkout.taxMode, ["disabled", "exclusive", "inclusive"] as const, defaults.checkout.taxMode);
  const paymentMode = oneOf(integrations.paymentMode, ["sandbox", "live"] as const, defaults.integrations.paymentMode);

  const config: ShopConfig = {
    general: {
      storeName: text(general.storeName, 80) || defaults.general.storeName,
      legalName: text(general.legalName, 120),
      tagline: text(general.tagline, 160),
      supportEmail,
      supportPhone: text(general.supportPhone, 40),
      address: text(general.address, 400),
      hours: text(general.hours, 200),
      timezone,
      currency: "USD",
      locale: "en-US",
    },
    notifications: {
      orderReceivedEnabled: flag(notifications.orderReceivedEnabled, false),
      orderToEmails: to,
      orderBccEmails: bcc,
      orderCcEmails: cc,
      customerOrderConfirmationEnabled: flag(notifications.customerOrderConfirmationEnabled, false),
      orderStatusUpdateEmailsEnabled: flag(notifications.orderStatusUpdateEmailsEnabled, false),
      fromName: text(notifications.fromName, 80) || defaults.notifications.fromName,
      fromEmail,
      replyToEmail: replyTo,
    },
    smtp: {
      host,
      port: Math.round(numberIn(smtp.port, defaults.smtp.port, 1, 65535)),
      secure: flag(smtp.secure, false),
      user: text(smtp.user, 200),
      password: "",
    },
    checkout: {
      minOrderAmount: roundMoney(numberIn(checkout.minOrderAmount, 0, 0, 100000)),
      allowGuestCheckout: flag(checkout.allowGuestCheckout, true),
      cancellationWindowHours: Math.round(numberIn(checkout.cancellationWindowHours, 0, 0, 168)),
      taxMode,
      defaultTaxRate: roundMoney(numberIn(checkout.defaultTaxRate, 0, 0, 30)),
      taxId: text(checkout.taxId, 40),
      localPickupEnabled: flag(checkout.localPickupEnabled, false),
      pickupInstructions: text(checkout.pickupInstructions, 400),
    },
    uploads: {
      allowedExtensions: extensions,
      maxFileSizeMb: Math.round(numberIn(uploads.maxFileSizeMb, 50, 1, 50)),
      requireArtworkAtCheckout: flag(uploads.requireArtworkAtCheckout, true),
      bleedInches: Math.round(numberIn(uploads.bleedInches, 0.125, 0, 1) * 1000) / 1000,
      minimumDpi: Math.round(numberIn(uploads.minimumDpi, 300, 72, 600)),
      proofRequired: flag(uploads.proofRequired, false),
    },
    branding: {
      logoUrl: logo,
      faviconUrl: favicon,
      ogImageUrl: ogImage,
      defaultMetaTitle: text(branding.defaultMetaTitle, 70),
      defaultMetaDescription: text(branding.defaultMetaDescription, 200),
      indexingEnabled: flag(branding.indexingEnabled, true),
      announcementEnabled: flag(branding.announcementEnabled, false),
      announcement: text(branding.announcement, 240),
    },
    integrations: {
      paymentMode,
      analyticsEnabled: flag(integrations.analyticsEnabled, false),
      analyticsId,
      sessionTimeoutMinutes: Math.round(numberIn(integrations.sessionTimeoutMinutes, 60, 15, 1440)),
      maintenanceMode: flag(integrations.maintenanceMode, false),
      maintenanceMessage:
        text(integrations.maintenanceMessage, 400) || defaults.integrations.maintenanceMessage,
    },
    updatedAt: "",
    updatedBy: "",
  };

  return { config };
}

function storedPassword(value: unknown) {
  const smtp = record(record(value).smtp);
  return typeof smtp.password === "string" && smtp.password.length <= 200 ? smtp.password : "";
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number) {
  if (typeof value !== "string") {
    return "";
  }
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, max);
}

function flag(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function numberIn(value: unknown, fallback: number, min: number, max: number) {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T) {
  return typeof value === "string" && allowed.includes(value as T) ? (value as T) : fallback;
}

function emailArray(value: unknown, label: string): string[] | string {
  if (value == null) {
    return [];
  }
  if (!Array.isArray(value)) {
    return `${label} must be a list of email addresses.`;
  }
  const emails: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !isEmail(item.trim())) {
      return `${label} has an address that is not valid.`;
    }
    const email = item.trim().toLowerCase();
    if (!emails.includes(email)) {
      emails.push(email);
    }
  }
  if (emails.length > 8) {
    return `${label} can list at most 8 addresses.`;
  }
  return emails;
}

function optionalEmail(value: unknown, label: string): string | { error: string } {
  const email = text(value, 254);
  if (!email) {
    return "";
  }
  if (!isEmail(email)) {
    return { error: `${label} is not a valid email address.` };
  }
  return email.toLowerCase();
}

function timeZone(value: unknown, fallback: string) {
  const zone = text(value, 80);
  if (!zone) {
    return fallback;
  }
  try {
    Intl.DateTimeFormat("en-US", { timeZone: zone }).format(new Date());
    return zone;
  } catch {
    return "";
  }
}

function asset(value: unknown, label: string): string | { error: string } {
  const raw = text(value, 300);
  if (!raw) {
    return "";
  }
  const safe = safeAssetUrl(raw);
  if (!safe) {
    return { error: `${label} must be an https link or a site path.` };
  }
  return safe;
}

function trackingId(value: unknown) {
  const id = text(value, 32);
  if (!id) {
    return "";
  }
  if (/^G-[A-Z0-9]+$/i.test(id) || /^GTM-[A-Z0-9]+$/i.test(id)) {
    return id.toUpperCase();
  }
  if (/^\d{5,20}$/.test(id)) {
    return id;
  }
  return null;
}

function mailHost(value: unknown) {
  const host = text(value, 253);
  if (!host) {
    return "";
  }
  if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(host) || host.includes("..")) {
    return null;
  }
  return host.toLowerCase();
}

function extensionList(value: unknown): string[] | string {
  if (!Array.isArray(value)) {
    return "Choose at least one artwork file type.";
  }
  const allowed = new Set<string>(ARTWORK_EXTENSION_CHOICES);
  const extensions: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") {
      return "Choose artwork file types from the list.";
    }
    const extension = item.trim().toLowerCase().replace(/^\./, "");
    if (!allowed.has(extension)) {
      return `${extension || "That type"} is not an allowed artwork file type.`;
    }
    if (!extensions.includes(extension)) {
      extensions.push(extension);
    }
  }
  if (!extensions.length) {
    return "Choose at least one artwork file type.";
  }
  return extensions;
}
