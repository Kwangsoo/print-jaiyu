"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn } from "@/app/login/actions";
import { buttonClass, Field, fieldClass, FormMessage } from "@/components/text-field";

export function LoginForm({ next, closed }: { next: string; closed: boolean }) {
  const [message, action, pending] = useActionState(signIn, "");

  return (
    <form action={action} className="grid gap-4 border border-ink/15 bg-paper-raised p-5">
      <input type="hidden" name="next" value={next} />
      {closed ? (
        <p className="text-sm text-ink">The account is closed. Orders already placed stay with the shop.</p>
      ) : null}
      <Field label="Email" htmlFor="email">
        <input id="email" name="email" type="email" required autoComplete="username" className={fieldClass} />
      </Field>
      <Field label="Password" htmlFor="password">
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={fieldClass}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input name="remember" type="checkbox" className="size-4 accent-ink" />
        Remember me on this device
      </label>
      <FormMessage message={message} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <Link href="/forgot" className="font-medium text-press">
          Forgot password?
        </Link>
        <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-medium text-press">
          Create an account
        </Link>
      </div>
    </form>
  );
}
