"use client";

import { useActionState } from "react";
import { saveAddressAction } from "@/app/account/actions";
import type { AccountAddress } from "@/lib/account-profile";
import { buttonClass, Field, fieldClass, FormMessage } from "@/components/text-field";

export function AddressForm({ address }: { address?: AccountAddress }) {
  const [message, action, pending] = useActionState(saveAddressAction, "");
  const idPrefix = address?.id ?? "new";

  return (
    <form action={action} className="grid gap-4 border border-line bg-paper-raised p-5">
      {address ? <input type="hidden" name="id" value={address.id} /> : null}
      <h2 className="font-display text-2xl text-ink">{address ? "Edit address" : "Add an address"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Label" htmlFor={`${idPrefix}-label`}>
          <input id={`${idPrefix}-label`} name="label" required defaultValue={address?.label ?? ""} className={fieldClass} />
        </Field>
        <Field label="Full name" htmlFor={`${idPrefix}-fullName`}>
          <input id={`${idPrefix}-fullName`} name="fullName" required defaultValue={address?.fullName ?? ""} autoComplete="name" className={fieldClass} />
        </Field>
      </div>
      <Field label="Phone" htmlFor={`${idPrefix}-phone`}>
        <input id={`${idPrefix}-phone`} name="phone" type="tel" required defaultValue={address?.phone ?? ""} autoComplete="tel" className={fieldClass} />
      </Field>
      <Field label="Street" htmlFor={`${idPrefix}-line1`}>
        <input id={`${idPrefix}-line1`} name="line1" required defaultValue={address?.line1 ?? ""} autoComplete="address-line1" className={fieldClass} />
      </Field>
      <Field label="Apartment, suite" htmlFor={`${idPrefix}-line2`}>
        <input id={`${idPrefix}-line2`} name="line2" defaultValue={address?.line2 ?? ""} autoComplete="address-line2" className={fieldClass} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="City" htmlFor={`${idPrefix}-city`}>
          <input id={`${idPrefix}-city`} name="city" required defaultValue={address?.city ?? ""} autoComplete="address-level2" className={fieldClass} />
        </Field>
        <Field label="State" htmlFor={`${idPrefix}-state`}>
          <input id={`${idPrefix}-state`} name="state" required defaultValue={address?.state ?? ""} autoComplete="address-level1" className={fieldClass} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Postal code" htmlFor={`${idPrefix}-postal`}>
          <input id={`${idPrefix}-postal`} name="postalCode" required defaultValue={address?.postalCode ?? ""} autoComplete="postal-code" className={fieldClass} />
        </Field>
        <Field label="Country" htmlFor={`${idPrefix}-country`}>
          <input id={`${idPrefix}-country`} name="country" defaultValue={address?.country ?? "United States"} autoComplete="country-name" className={fieldClass} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input name="shipping" type="checkbox" defaultChecked={address?.isDefaultShipping ?? false} className="size-4 accent-ink" />
        Default shipping address
      </label>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input name="billing" type="checkbox" defaultChecked={address?.isDefaultBilling ?? false} className="size-4 accent-ink" />
        Default billing address
      </label>
      <FormMessage message={message} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Saving…" : "Save address"}
      </button>
    </form>
  );
}
