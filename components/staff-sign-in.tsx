"use client";

import { useActionState, type ReactNode } from "react";
import { signIn } from "@/app/admin/actions";

export function StaffSignIn() {
  const [message, action, pending] = useActionState(signIn, "");

  return (
    <form action={action} className="mt-10 grid max-w-md gap-4 border border-ink/15 bg-paper-raised p-5">
      <Field label="Email" htmlFor="email">
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="username"
          className={fieldClass}
        />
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
      {message ? (
        <p role="alert" className="text-sm text-ink">
          {message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-sm font-medium text-paper hover:bg-press disabled:opacity-50"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

const fieldClass = "h-11 w-full border border-line bg-paper px-3 text-sm text-ink outline-none";
