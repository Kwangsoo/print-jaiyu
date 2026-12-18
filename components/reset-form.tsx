"use client";

import Link from "next/link";
import { useActionState, type FormEvent } from "react";
import { resetPassword } from "@/app/login/actions";
import { buttonClass, Field, fieldClass, FormMessage } from "@/components/text-field";

export function ResetForm() {
  const [message, action, pending] = useActionState(resetPassword, "");

  function captureToken(event: FormEvent<HTMLFormElement>) {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const input = event.currentTarget.elements.namedItem("access_token");
    if (input instanceof HTMLInputElement && hash.get("type") === "recovery") {
      input.value = hash.get("access_token") ?? "";
    }
    window.history.replaceState(null, "", "/reset");
  }

  return (
    <form action={action} onSubmit={captureToken} className="grid gap-4 border border-ink/15 bg-paper-raised p-5">
      <input type="hidden" name="access_token" defaultValue="" />
      <Field label="New password" htmlFor="password">
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className={fieldClass}
        />
      </Field>
      <Field label="Confirm password" htmlFor="confirm">
        <input
          id="confirm"
          name="confirm"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className={fieldClass}
        />
      </Field>
      <p className="text-sm text-muted">Open the reset link from your email on this page, then choose a new password.</p>
      <FormMessage message={message} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Saving…" : "Save password"}
      </button>
      <Link href="/login" className="text-sm font-medium text-press">
        Back to sign in
      </Link>
    </form>
  );
}
