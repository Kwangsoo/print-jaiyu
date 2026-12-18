import type { Metadata } from "next";
import { Suspense } from "react";
import { defaultAddressAction, removeAddressAction } from "@/app/account/actions";
import { AddressForm } from "@/components/address-form";
import { requireUser } from "@/lib/guard";

export const metadata: Metadata = {
  title: "Addresses",
  description: "Shipping and billing addresses for your Jaiyu account.",
};

export default function AddressesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading addresses…</p>}>
      <AddressScreen />
    </Suspense>
  );
}

async function AddressScreen() {
  const user = await requireUser();

  return (
    <div className="grid gap-8">
      <section>
        <h2 className="font-display text-3xl tracking-tight text-ink">Addresses</h2>
        <p className="mt-2 text-sm text-muted">
          Set one default for shipping and one for billing. These are not copied onto past orders.
        </p>
        {user.addresses.length === 0 ? (
          <p className="mt-6 border border-dashed border-line bg-paper-raised p-5 text-sm text-muted">
            No saved addresses yet.
          </p>
        ) : (
          <ul className="mt-6 grid gap-4">
            {user.addresses.map((address) => (
              <li key={address.id} className="border border-line bg-paper-raised p-5">
                <p className="text-xs font-medium tracking-[0.14em] text-accent uppercase">{address.label}</p>
                <p className="mt-2 text-sm leading-6 text-ink">
                  {address.fullName} · {address.phone}
                  <br />
                  {address.line1}
                  {address.line2 ? <><br />{address.line2}</> : null}
                  <br />
                  {address.city}, {address.state} {address.postalCode}
                  <br />
                  {address.country}
                </p>
                <p className="mt-2 text-xs text-muted">
                  {address.isDefaultShipping ? "Default shipping. " : ""}
                  {address.isDefaultBilling ? "Default billing." : ""}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {!address.isDefaultShipping ? (
                    <form action={defaultAddressAction}>
                      <input type="hidden" name="id" value={address.id} />
                      <input type="hidden" name="kind" value="shipping" />
                      <button type="submit" className="text-sm font-medium text-press">
                        Make default shipping
                      </button>
                    </form>
                  ) : null}
                  {!address.isDefaultBilling ? (
                    <form action={defaultAddressAction}>
                      <input type="hidden" name="id" value={address.id} />
                      <input type="hidden" name="kind" value="billing" />
                      <button type="submit" className="text-sm font-medium text-press">
                        Make default billing
                      </button>
                    </form>
                  ) : null}
                  <form action={removeAddressAction}>
                    <input type="hidden" name="id" value={address.id} />
                    <button type="submit" className="text-sm font-medium text-ink">
                      Remove
                    </button>
                  </form>
                </div>
                <div className="mt-4">
                  <AddressForm address={address} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <AddressForm />
    </div>
  );
}
