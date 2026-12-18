"use client";

import { useActionState } from "react";
import { closeAccountAction, savePreferenceAction } from "@/app/account/actions";
import { signOut } from "@/app/login/actions";
import type { AccountPreferences } from "@/lib/account-profile";
import { buttonClass, Field, fieldClass, FormMessage, secondaryButtonClass } from "@/components/text-field";

export function PreferencesForm({
  preferences,
  canClose,
}: {
  preferences: AccountPreferences;
  canClose: boolean;
}) {
  const [message, action, pending] = useActionState(savePreferenceAction, "");
  const [closeMessage, closeAction, closePending] = useActionState(closeAccountAction, "");

  return (
    <div className="grid gap-8">
      <form action={action} className="grid gap-4 border border-line bg-paper-raised p-5">
        <h2 className="font-display text-2xl text-ink">Messages from the shop</h2>
        <Preference name="orderEmail" label="Email me when an order status changes" defaultChecked={preferences.orderEmail} />
        <Preference name="orderSms" label="Text me about shipping and pickup" defaultChecked={preferences.orderSms} />
        <Preference name="marketing" label="Send occasional notes about paper and finishing" defaultChecked={preferences.marketing} />
        <FormMessage message={message} />
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Saving…" : "Save preferences"}
        </button>
      </form>
      <form action={signOut} className="border border-line bg-paper-raised p-5">
        <h2 className="font-display text-2xl text-ink">Sign out</h2>
        <p className="mt-2 text-sm text-muted">This signs the account out on this browser.</p>
        <button type="submit" className={`${secondaryButtonClass} mt-4`}>
          Sign out
        </button>
      </form>
      {canClose ? (
        <form action={closeAction} className="grid gap-4 border border-accent/40 bg-paper-raised p-5">
          <h2 className="font-display text-2xl text-ink">Close this account</h2>
          <p className="text-sm leading-6 text-muted">
            Closing the account removes the sign-in. Print orders already placed stay in the shop records.
          </p>
          <Field label="Password" htmlFor="close-password">
            <input id="close-password" name="password" type="password" required autoComplete="current-password" className={fieldClass} />
          </Field>
          <label className="flex items-start gap-2 text-sm text-ink">
            <input name="confirm" type="checkbox" required className="mt-1 size-4 accent-ink" />
            I understand orders already placed stay with the shop.
          </label>
          <FormMessage message={closeMessage} />
          <button type="submit" disabled={closePending} className={buttonClass}>
            {closePending ? "Closing…" : "Close account"}
          </button>
        </form>
      ) : (
        <p className="text-sm text-muted">Staff accounts are closed from the shop dashboard.</p>
      )}
    </div>
  );
}

function Preference({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return (
    <label className="flex items-start gap-2 text-sm text-ink">
      <input name={name} type="checkbox" defaultChecked={defaultChecked} className="mt-0.5 size-4 accent-ink" />
      {label}
    </label>
  );
}
