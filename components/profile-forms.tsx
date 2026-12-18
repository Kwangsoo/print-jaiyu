"use client";

import { useActionState } from "react";
import { saveEmail, savePassword, saveProfile } from "@/app/account/actions";
import type { ShopUser } from "@/lib/account-profile";
import { buttonClass, Field, fieldClass, FormMessage } from "@/components/text-field";

export function ProfileForms({ user }: { user: ShopUser }) {
  const [profileMessage, profileAction, profilePending] = useActionState(saveProfile, "");
  const [emailMessage, emailAction, emailPending] = useActionState(saveEmail, "");
  const [passwordMessage, passwordAction, passwordPending] = useActionState(savePassword, "");

  return (
    <div className="grid gap-8">
      <form action={profileAction} className="grid gap-4 border border-line bg-paper-raised p-5">
        <h2 className="font-display text-2xl text-ink">Contact details</h2>
        <Field label="Name" htmlFor="name">
          <input id="name" name="name" required defaultValue={user.name} autoComplete="name" className={fieldClass} />
        </Field>
        <Field label="Phone" htmlFor="phone">
          <input id="phone" name="phone" type="tel" defaultValue={user.phone} autoComplete="tel" className={fieldClass} />
        </Field>
        <FormMessage message={profileMessage} />
        <button type="submit" disabled={profilePending} className={buttonClass}>
          {profilePending ? "Saving…" : "Save profile"}
        </button>
      </form>

      <form action={emailAction} className="grid gap-4 border border-line bg-paper-raised p-5">
        <h2 className="font-display text-2xl text-ink">Email</h2>
        <p className="text-sm leading-6 text-muted">
          Changing the email asks you to confirm the new address. Enter the current password so someone else at this
          browser cannot switch it.
        </p>
        <Field label="New email" htmlFor="email">
          <input id="email" name="email" type="email" required autoComplete="email" className={fieldClass} />
        </Field>
        <Field label="Current password" htmlFor="email-password">
          <input
            id="email-password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={fieldClass}
          />
        </Field>
        <FormMessage message={emailMessage} />
        <button type="submit" disabled={emailPending} className={buttonClass}>
          {emailPending ? "Sending…" : "Update email"}
        </button>
      </form>

      <form action={passwordAction} className="grid gap-4 border border-line bg-paper-raised p-5">
        <h2 className="font-display text-2xl text-ink">Password</h2>
        <Field label="Current password" htmlFor="current">
          <input id="current" name="current" type="password" required autoComplete="current-password" className={fieldClass} />
        </Field>
        <Field label="New password" htmlFor="password">
          <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className={fieldClass} />
        </Field>
        <Field label="Confirm new password" htmlFor="confirm">
          <input id="confirm" name="confirm" type="password" required minLength={8} autoComplete="new-password" className={fieldClass} />
        </Field>
        <FormMessage message={passwordMessage} />
        <button type="submit" disabled={passwordPending} className={buttonClass}>
          {passwordPending ? "Saving…" : "Change password"}
        </button>
      </form>

      <section className="border border-line bg-paper-raised p-5">
        <h2 className="font-display text-2xl text-ink">Payment methods</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Jaiyu does not store card numbers, expiration dates, or security codes. Payment is confirmed with the shop
          when a job is accepted.
        </p>
      </section>
    </div>
  );
}
