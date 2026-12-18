import type { Product, ProductOptionChoice } from "@/lib/database";
import {
  choiceLabels,
  formatDelta,
  formatMoney,
  formatTurnaround,
  pricingSummary,
} from "@/lib/product-display";
import { colorBadges, quantitySpan } from "@/lib/print-spec";

export function ProductSpecs({
  product,
  variant = "compact",
}: {
  product: Product;
  variant?: "compact" | "full";
}) {
  const options = product.options_json;

  if (variant === "compact") {
    return (
      <dl className="grid gap-3 text-sm">
        {options.print ? <Spec term="Color" value={colorBadges(options.print).join(", ")} /> : null}
        <Spec term="Paper stock" value={choiceLabels(options.paper_stocks)} />
        <Spec term="Dimensions" value={choiceLabels(options.sizes)} />
        <Spec term="Lamination / finish" value={choiceLabels(options.finishes)} />
        <Spec term="Turnaround" value={formatTurnaround(product.turnaround_days)} />
        <Spec term="Pricing" value={pricingSummary(product)} />
      </dl>
    );
  }

  return (
    <div className="grid gap-6">
      <dl className="grid gap-4 text-sm">
        {options.print ? <Spec term="Color" value={colorBadges(options.print).join(", ")} /> : null}
        {options.print ? <Spec term="Quantities" value={quantitySpan(options.print)} /> : null}
        <ChoiceSpec term="Paper stock" choices={options.paper_stocks} />
        <ChoiceSpec term="Dimensions" choices={options.sizes} />
        <ChoiceSpec term="Lamination / finish" choices={options.finishes} />
        <Spec term="Turnaround" value={formatTurnaround(product.turnaround_days)} />
      </dl>
      <div>
        <h3 className="text-xs font-medium tracking-[0.16em] text-press uppercase">
          Pricing tiers
        </h3>
        <p className="mt-2 text-sm text-muted">
          Base price {formatMoney(product.base_price)} each. A tier replaces the
          base times quantity. Finish, stock, and size add-ons are added once.
        </p>
        {options.quantities?.length ? (
          <table className="mt-4 w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs tracking-wide text-muted uppercase">
                <th className="py-2 font-medium">Quantity</th>
                <th className="py-2 font-medium">Price</th>
              </tr>
            </thead>
            <tbody>
              {options.quantities.map((tier) => (
                <tr key={tier.quantity} className="border-b border-line">
                  <td className="py-2 text-ink">
                    {tier.quantity.toLocaleString("en-US")}
                  </td>
                  <td className="py-2 text-ink">{formatMoney(tier.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-3 text-sm text-ink">
            No quantity breaks. {formatMoney(product.base_price)} each.
          </p>
        )}
      </div>
    </div>
  );
}

function Spec({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-[0.14em] text-muted uppercase">
        {term}
      </dt>
      <dd className="mt-1 text-ink">{value}</dd>
    </div>
  );
}

function ChoiceSpec({
  term,
  choices,
}: {
  term: string;
  choices: ProductOptionChoice[] | undefined;
}) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-[0.14em] text-muted uppercase">
        {term}
      </dt>
      {choices?.length ? (
        <dd className="mt-2">
          <ul className="grid gap-1">
            {choices.map((choice) => (
              <li key={choice.id} className="flex items-baseline justify-between gap-4">
                <span className="text-ink">{choice.label}</span>
                <span className="shrink-0 text-muted">{formatDelta(choice.price_delta)}</span>
              </li>
            ))}
          </ul>
        </dd>
      ) : (
        <dd className="mt-1 text-ink">Set per order</dd>
      )}
    </div>
  );
}
