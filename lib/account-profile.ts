export type ShopRole = "admin" | "customer";

export type AccountPreferences = {
  orderEmail: boolean;
  orderSms: boolean;
  marketing: boolean;
};

export type AccountAddress = {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
};

export type ShopUser = {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: ShopRole;
  createdAt: string;
  preferences: AccountPreferences;
  addresses: AccountAddress[];
  savedProductIds: string[];
};

export const defaultPreferences: AccountPreferences = {
  orderEmail: true,
  orderSms: false,
  marketing: false,
};

const addressLimit = 8;
const savedLimit = 40;

export function publicUser(user: ShopUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export function profileFromMetadata(metadata: unknown, email: string) {
  const record = asRecord(metadata);
  const name = cleanText(record?.name, 120) || fallbackName(email);
  const phone = cleanPhone(record?.phone);
  return {
    name,
    phone,
    addresses: readAddresses(record?.addresses),
    savedProductIds: readSavedIds(record?.savedProductIds),
    preferences: readPreferences(record?.preferences),
  };
}

export function validateName(value: string) {
  const name = value.trim();
  if (name.length < 1 || name.length > 120) {
    return { ok: false as const, message: "Enter a name up to 120 characters." };
  }
  return { ok: true as const, value: name };
}

export function validatePhone(value: string, required: boolean) {
  const phone = value.trim();
  if (!phone && !required) {
    return { ok: true as const, value: "" };
  }
  if (!/^[0-9+().\-\s]{7,40}$/.test(phone)) {
    return { ok: false as const, message: "Enter a phone number we can reach." };
  }
  return { ok: true as const, value: phone };
}

export function validateEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { ok: false as const, message: "Enter a valid email address." };
  }
  return { ok: true as const, value: email };
}

export function validatePassword(value: string) {
  if (value.length < 8 || value.length > 72) {
    return { ok: false as const, message: "Use a password of 8 to 72 characters." };
  }
  return { ok: true as const, value };
}

export function validateAddress(input: Partial<AccountAddress>, id: string): 
  | { ok: true; value: AccountAddress }
  | { ok: false; message: string } {
  const label = cleanText(input.label, 40);
  const fullName = cleanText(input.fullName, 120);
  const phone = validatePhone(String(input.phone ?? ""), true);
  const line1 = cleanText(input.line1, 120);
  const line2 = cleanText(input.line2, 120);
  const city = cleanText(input.city, 80);
  const state = cleanText(input.state, 40);
  const postalCode = cleanText(input.postalCode, 12);
  const country = cleanText(input.country, 56) || "United States";

  if (!label || !fullName || !line1 || !city || !state || !postalCode) {
    return { ok: false, message: "Enter the label, name, street, city, state, and postal code." };
  }
  if (!phone.ok) {
    return phone;
  }

  return {
    ok: true,
    value: {
      id,
      label,
      fullName,
      phone: phone.value,
      line1,
      line2,
      city,
      state,
      postalCode,
      country,
      isDefaultShipping: Boolean(input.isDefaultShipping),
      isDefaultBilling: Boolean(input.isDefaultBilling),
    },
  };
}

export function withDefault(
  addresses: AccountAddress[],
  id: string,
  kind: "shipping" | "billing",
) {
  if (!addresses.some((address) => address.id === id)) {
    return null;
  }

  return addresses.map((address) =>
    kind === "shipping"
      ? { ...address, isDefaultShipping: address.id === id }
      : { ...address, isDefaultBilling: address.id === id },
  );
}

export function upsertAddress(addresses: AccountAddress[], next: AccountAddress) {
  const exists = addresses.some((address) => address.id === next.id);
  if (!exists && addresses.length >= addressLimit) {
    return { ok: false as const, message: `Save up to ${addressLimit} addresses.` };
  }

  const without = addresses.filter((address) => address.id !== next.id);
  let nextList = [...without, next].map((address) => ({
    ...address,
    isDefaultShipping: next.isDefaultShipping ? address.id === next.id : address.isDefaultShipping,
    isDefaultBilling: next.isDefaultBilling ? address.id === next.id : address.isDefaultBilling,
  }));

  if (!nextList.some((address) => address.isDefaultShipping)) {
    nextList = nextList.map((address) => ({
      ...address,
      isDefaultShipping: address.id === next.id,
    }));
  }
  if (!nextList.some((address) => address.isDefaultBilling)) {
    nextList = nextList.map((address) => ({
      ...address,
      isDefaultBilling: address.id === next.id,
    }));
  }

  return { ok: true as const, addresses: nextList };
}

export function removeAddress(addresses: AccountAddress[], id: string) {
  return addresses.filter((address) => address.id !== id);
}

export function toggleSavedId(ids: string[], productId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(productId)) {
    return { ok: false as const, message: "That product could not be saved." };
  }
  if (ids.includes(productId)) {
    return { ok: true as const, ids: ids.filter((id) => id !== productId), saved: false };
  }
  if (ids.length >= savedLimit) {
    return { ok: false as const, message: `Save up to ${savedLimit} products.` };
  }
  return { ok: true as const, ids: [...ids, productId], saved: true };
}

function readAddresses(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  const addresses: AccountAddress[] = [];
  for (const item of value) {
    const record = asRecord(item);
    if (!record || typeof record.id !== "string") {
      continue;
    }
    const parsed = validateAddress(
      {
        label: typeof record.label === "string" ? record.label : "",
        fullName: typeof record.fullName === "string" ? record.fullName : "",
        phone: typeof record.phone === "string" ? record.phone : "",
        line1: typeof record.line1 === "string" ? record.line1 : "",
        line2: typeof record.line2 === "string" ? record.line2 : "",
        city: typeof record.city === "string" ? record.city : "",
        state: typeof record.state === "string" ? record.state : "",
        postalCode: typeof record.postalCode === "string" ? record.postalCode : "",
        country: typeof record.country === "string" ? record.country : "",
        isDefaultShipping: record.isDefaultShipping === true,
        isDefaultBilling: record.isDefaultBilling === true,
      },
      record.id,
    );
    if (parsed.ok) {
      addresses.push(parsed.value);
    }
    if (addresses.length >= addressLimit) {
      break;
    }
  }

  return addresses;
}

function readSavedIds(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  const ids: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && /^[0-9a-f-]{36}$/i.test(item) && !ids.includes(item)) {
      ids.push(item);
    }
    if (ids.length >= savedLimit) {
      break;
    }
  }
  return ids;
}

function readPreferences(value: unknown): AccountPreferences {
  const record = asRecord(value);
  return {
    orderEmail: record?.orderEmail !== false,
    orderSms: record?.orderSms === true,
    marketing: record?.marketing === true,
  };
}

function cleanPhone(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }
  const phone = value.trim();
  return /^[0-9+().\-\s]{7,40}$/.test(phone) ? phone : "";
}

function cleanText(value: unknown, max: number) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().slice(0, max);
}

function fallbackName(email: string) {
  const local = email.split("@")[0]?.replace(/[._-]+/g, " ").trim();
  if (local && local.length <= 40) {
    return local;
  }
  return "Customer";
}

function asRecord(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}
