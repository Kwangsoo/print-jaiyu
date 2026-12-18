import { createAuthClient, createShopClient, supabasePublishableConfig } from "@/lib/supabase";
import {
  defaultPreferences,
  removeAddress,
  toggleSavedId,
  upsertAddress,
  validateAddress,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
  withDefault,
  type AccountAddress,
  type AccountPreferences,
} from "@/lib/account-profile";
import {
  clearSession,
  fetchShopUser,
  freshAccessToken,
  sessionRemembers,
  setSession,
  signInWithPassword,
} from "@/lib/session";

type Failure = { ok: false; message: string };
type Success = { ok: true; message: string };

async function currentAuth() {
  const session = await freshAccessToken();
  if (!session) {
    return { ok: false as const, message: "Sign in again to change this account." };
  }
  return { ok: true as const, ...session };
}

async function writeUser(accessToken: string, body: Record<string, unknown>): Promise<Failure | { ok: true }> {
  const config = supabasePublishableConfig();
  if (!config) {
    return { ok: false, message: "The account is not connected." };
  }

  const response = await fetch(`${config.url}/auth/v1/user`, {
    method: "PUT",
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    console.error("account update failed", response.status);
    return { ok: false, message: "The account could not be saved." };
  }

  return { ok: true };
}

async function writeProfileData(
  accessToken: string,
  data: {
    name: string;
    phone: string;
    addresses: AccountAddress[];
    savedProductIds: string[];
    preferences: AccountPreferences;
  },
) {
  return writeUser(accessToken, { data });
}

export async function registerCustomer(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}) {
  const name = validateName(input.name);
  const email = validateEmail(input.email);
  const phone = validatePhone(input.phone, false);
  const password = validatePassword(input.password);
  if (!name.ok) return name;
  if (!email.ok) return email;
  if (!phone.ok) return phone;
  if (!password.ok) return password;

  const supabase = createAuthClient();
  if (!supabase) {
    return { ok: false as const, message: "Registration is not connected." };
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.value,
    password: password.value,
    options: {
      data: {
        name: name.value,
        phone: phone.value,
        preferences: defaultPreferences,
        addresses: [],
        savedProductIds: [],
      },
    },
  });

  if (error || !data.user) {
    return { ok: false as const, message: registerMessage(error?.code, error?.message) };
  }

  if (!data.session) {
    return { ok: true as const, pendingEmail: true };
  }

  await setSession(
    data.session.access_token,
    data.session.refresh_token,
    data.session.expires_in,
    true,
  );
  return { ok: true as const, pendingEmail: false };
}

export async function requestPasswordReset(emailValue: string, redirectTo: string) {
  const email = validateEmail(emailValue);
  if (!email.ok) {
    return email;
  }

  const supabase = createAuthClient();
  if (!supabase) {
    return { ok: false as const, message: "Password reset is not connected." };
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email.value, { redirectTo });
  if (error && error.status === 429) {
    return { ok: false as const, message: "Wait a minute, then try the reset again." };
  }
  if (error && error.code !== "user_not_found") {
    console.error("password reset failed", error.code);
  }

  return {
    ok: true as const,
    message: "If an account exists for that email, a reset link is on its way.",
  };
}

export async function completePasswordReset(accessToken: string, passwordValue: string) {
  if (!accessToken) {
    return { ok: false as const, message: "Open the reset link from your email again." };
  }
  const password = validatePassword(passwordValue);
  if (!password.ok) {
    return password;
  }

  const existing = await fetchShopUser(accessToken);
  if (!existing) {
    return { ok: false as const, message: "This reset link is no longer valid." };
  }

  const updated = await writeUser(accessToken, { password: password.value });
  if (!updated.ok) {
    return { ok: false as const, message: "The password could not be changed." };
  }

  const signedIn = await signInWithPassword(existing.email, password.value, true);
  if (!signedIn.ok) {
    return {
      ok: true as const,
      signedIn: false,
      message: "The password is changed. Sign in with it.",
    };
  }

  return { ok: true as const, signedIn: true, message: "Password changed." };
}

export async function updateProfile(input: { name: string; phone: string }): Promise<Failure | Success> {
  const auth = await currentAuth();
  if (!auth.ok) return auth;
  const name = validateName(input.name);
  const phone = validatePhone(input.phone, false);
  if (!name.ok) return name;
  if (!phone.ok) return phone;

  const saved = await writeProfileData(auth.accessToken, {
    name: name.value,
    phone: phone.value,
    addresses: auth.user.addresses,
    savedProductIds: auth.user.savedProductIds,
    preferences: auth.user.preferences,
  });
  if (!saved.ok) return saved;
  return { ok: true, message: "Profile saved." };
}

export async function changeEmail(input: { email: string; password: string }): Promise<Failure | Success> {
  const email = validateEmail(input.email);
  if (!email.ok) return email;
  const password = validatePassword(input.password);
  if (!password.ok) return { ok: false, message: "Enter your current password." };

  const auth = await currentAuth();
  if (!auth.ok) return auth;
  if (email.value === auth.user.email) {
    return { ok: false, message: "That is already the email on this account." };
  }

  const signedIn = await signInWithPassword(auth.user.email, input.password, await sessionRemembers());
  if (!signedIn.ok) {
    return { ok: false, message: "The password does not match this account." };
  }

  const updated = await writeUser(signedIn.accessToken, { email: email.value });
  if (!updated.ok) {
    return { ok: false, message: "The email could not be changed. Confirm it is not already in use." };
  }

  return {
    ok: true,
    message: "Check the new inbox and confirm the address. Sign-in keeps working on the current email until then.",
  };
}

export async function changePassword(input: {
  currentPassword: string;
  nextPassword: string;
}): Promise<Failure | Success> {
  const next = validatePassword(input.nextPassword);
  if (!next.ok) return next;

  const auth = await currentAuth();
  if (!auth.ok) return auth;
  const signedIn = await signInWithPassword(
    auth.user.email,
    input.currentPassword,
    await sessionRemembers(),
  );
  if (!signedIn.ok) {
    return { ok: false, message: "The current password does not match this account." };
  }

  const updated = await writeUser(signedIn.accessToken, { password: next.value });
  if (!updated.ok) {
    return { ok: false, message: "The password could not be changed." };
  }

  await signInWithPassword(auth.user.email, next.value, await sessionRemembers());
  return { ok: true, message: "Password changed." };
}

export async function closeAccount(password: string): Promise<Failure | { ok: true }> {
  const auth = await currentAuth();
  if (!auth.ok) return auth;
  if (auth.user.role === "admin") {
    return { ok: false, message: "Staff accounts are closed from the shop dashboard, not this page." };
  }

  const signedIn = await signInWithPassword(auth.user.email, password, false);
  if (!signedIn.ok) {
    return { ok: false, message: "The password does not match this account." };
  }

  const supabase = createShopClient();
  if (!supabase) {
    return { ok: false, message: "The account could not be closed." };
  }

  const { error } = await supabase.auth.admin.deleteUser(auth.user.id);
  if (error) {
    console.error("account close failed", error.code);
    return { ok: false, message: "The account could not be closed." };
  }

  await clearSession();
  return { ok: true };
}

export async function saveAddress(input: Partial<AccountAddress> & { id?: string }): Promise<Failure | Success> {
  const auth = await currentAuth();
  if (!auth.ok) return auth;
  const id = input.id && /^[0-9a-f-]{36}$/i.test(input.id) ? input.id : crypto.randomUUID();
  const parsed = validateAddress(input, id);
  if (!parsed.ok) return parsed;

  const next = upsertAddress(auth.user.addresses, parsed.value);
  if (!next.ok) return next;
  const saved = await writeProfileData(auth.accessToken, {
    name: auth.user.name,
    phone: auth.user.phone,
    addresses: next.addresses,
    savedProductIds: auth.user.savedProductIds,
    preferences: auth.user.preferences,
  });
  if (!saved.ok) return saved;
  return { ok: true, message: "Address saved." };
}

export async function deleteAddress(id: string): Promise<Failure | Success> {
  const auth = await currentAuth();
  if (!auth.ok) return auth;
  const saved = await writeProfileData(auth.accessToken, {
    name: auth.user.name,
    phone: auth.user.phone,
    addresses: removeAddress(auth.user.addresses, id),
    savedProductIds: auth.user.savedProductIds,
    preferences: auth.user.preferences,
  });
  if (!saved.ok) return saved;
  return { ok: true, message: "Address removed." };
}

export async function markDefaultAddress(id: string, kind: "shipping" | "billing"): Promise<Failure | Success> {
  const auth = await currentAuth();
  if (!auth.ok) return auth;
  const addresses = withDefault(auth.user.addresses, id, kind);
  if (!addresses) {
    return { ok: false, message: "That address is no longer saved." };
  }
  const saved = await writeProfileData(auth.accessToken, {
    name: auth.user.name,
    phone: auth.user.phone,
    addresses,
    savedProductIds: auth.user.savedProductIds,
    preferences: auth.user.preferences,
  });
  if (!saved.ok) return saved;
  return { ok: true, message: kind === "shipping" ? "Default shipping address saved." : "Default billing address saved." };
}

export async function savePreferences(input: AccountPreferences): Promise<Failure | Success> {
  const auth = await currentAuth();
  if (!auth.ok) return auth;
  const saved = await writeProfileData(auth.accessToken, {
    name: auth.user.name,
    phone: auth.user.phone,
    addresses: auth.user.addresses,
    savedProductIds: auth.user.savedProductIds,
    preferences: {
      orderEmail: input.orderEmail,
      orderSms: input.orderSms,
      marketing: input.marketing,
    },
  });
  if (!saved.ok) return saved;
  return { ok: true, message: "Preferences saved." };
}

export async function toggleSavedProduct(productId: string): Promise<Failure | { ok: true; saved: boolean; message: string }> {
  const auth = await currentAuth();
  if (!auth.ok) return auth;
  const next = toggleSavedId(auth.user.savedProductIds, productId);
  if (!next.ok) return next;
  const saved = await writeProfileData(auth.accessToken, {
    name: auth.user.name,
    phone: auth.user.phone,
    addresses: auth.user.addresses,
    savedProductIds: next.ids,
    preferences: auth.user.preferences,
  });
  if (!saved.ok) return saved;
  return {
    ok: true,
    saved: next.saved,
    message: next.saved ? "Saved for later." : "Removed from saved items.",
  };
}

function registerMessage(code: string | undefined, message: string | undefined) {
  if (code === "user_already_exists" || /already/i.test(message ?? "")) {
    return "An account could not be created with those details. Try signing in.";
  }
  if (code === "signup_disabled" || /not allowed/i.test(message ?? "")) {
    return "New accounts are not open yet. Ask the shop to enable registration.";
  }
  if (code === "email_address_invalid" || code === "email_address_not_authorized") {
    return "Enter a valid email address.";
  }
  if (code === "weak_password") {
    return "Use a password of 8 to 72 characters.";
  }
  console.error("registration failed", code);
  return "The account could not be created.";
}