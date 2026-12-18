"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { saveProductAction } from "@/app/admin/products/actions";
import { buttonClass, Field, fieldClass, secondaryButtonClass } from "@/components/text-field";
import { productCategoryLabels, type ProductCategory } from "@/lib/database";
import { formatMoney } from "@/lib/product-display";
import {
  acceptedFormatChoices,
  quoteSpec,
  type ColorOption,
  type FinishingOption,
  type PaperStockOption,
  type ProductDraft,
  type ProductPrintSpec,
  type TurnaroundOption,
} from "@/lib/print-spec";

const categories = Object.keys(productCategoryLabels) as ProductCategory[];
const tabs = [
  ["general", "General"],
  ["color", "Color"],
  ["sizes", "Sizes & folds"],
  ["paper", "Paper"],
  ["finishing", "Finishing"],
  ["pricing", "Pricing"],
  ["turnaround", "Turnaround"],
] as const;

const compact = "h-9 w-full border border-line bg-paper px-2 text-sm text-ink";

export function ProductSpecEditor({ productId, initial }: { productId: string; initial: ProductDraft }) {
  const [draft, setDraft] = useState(initial);
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("general");
  const [message, action, pending] = useActionState(saveProductAction, "");
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const [preview, setPreview] = useState(() => previewSelection(initial.specs));
  const submitted = useRef(baseline);
  const dirty = JSON.stringify(draft) !== baseline;
  const specs = draft.specs;

  useEffect(() => {
    if (message === "Saved.") {
      setBaseline(submitted.current);
    }
  }, [message]);

  useEffect(() => {
    if (!dirty) {
      return;
    }
    function onLeave(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  function changeSpecs(partial: Partial<ProductPrintSpec>) {
    setDraft((current) => ({ ...current, specs: { ...current.specs, ...partial } }));
  }

  const selection = resolvedPreview(specs, preview);
  const quoted = quoteSpec(specs, selection);

  return (
    <>
      <p className="mt-6 text-sm text-muted">
        <Link
          href="/admin/products"
          className="font-medium text-press"
          onClick={(event) => {
            if (dirty && !window.confirm("Leave without saving?")) {
              event.preventDefault();
            }
          }}
        >
          Back to products
        </Link>
      </p>
      <form
        action={action}
        className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]"
        onSubmit={(event) => {
          submitted.current = JSON.stringify(draft);
          const field = event.currentTarget.elements.namedItem("payload");
          if (field instanceof HTMLInputElement) {
            field.value = submitted.current;
          }
        }}
      >
      <input type="hidden" name="id" value={productId} />
      <input type="hidden" name="payload" defaultValue="" />
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <p className="text-sm text-muted">{dirty ? "Unsaved changes" : "All changes saved"}</p>
          <button type="submit" disabled={pending} className={buttonClass}>
            {pending ? "Saving…" : "Save changes"}
          </button>
        </div>
        {message ? (
          <p role={message === "Saved." ? "status" : "alert"} className="mt-4 text-sm text-ink">
            {message}
          </p>
        ) : null}
        <div role="tablist" aria-label="Product specification" className="mt-4 flex gap-2 overflow-x-auto">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              onClick={() => setTab(id)}
              className={tab === id ? "rounded-full bg-ink px-3 py-1.5 text-sm text-paper" : "rounded-full border border-line px-3 py-1.5 text-sm text-ink"}
            >
              {label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-6 grid gap-5">
          {tab === "general" ? <GeneralSection draft={draft} onDraft={setDraft} onSpecs={changeSpecs} /> : null}
          {tab === "color" ? <ColorSection colors={specs.colors} onChange={(colors) => changeSpecs({ colors })} /> : null}
          {tab === "sizes" ? (
            <SizesSection
              specs={specs}
              onChange={changeSpecs}
            />
          ) : null}
          {tab === "paper" ? <PaperSection papers={specs.papers} onChange={(papers) => changeSpecs({ papers })} /> : null}
          {tab === "finishing" ? (
            <OptionTable
              title="Coatings, bindery, and packaging"
              rows={specs.finishing.filter((item) => item.category !== "folding")}
              onChange={(rows) => changeSpecs({ finishing: mergeFinishing(specs.finishing, rows) })}
            />
          ) : null}
          {tab === "pricing" ? <PricingSection specs={specs} onChange={(quantityTiers) => changeSpecs({ quantityTiers })} /> : null}
          {tab === "turnaround" ? (
            <TurnaroundSection rows={specs.turnarounds} onChange={(turnarounds) => changeSpecs({ turnarounds })} />
          ) : null}
        </div>
      </div>
      <aside className="border border-ink/15 bg-paper-raised p-4 lg:sticky lg:top-24">
        <p className="text-xs font-medium tracking-[0.16em] text-press uppercase">Quote preview</p>
        <p className="mt-2 text-sm leading-6 text-muted">
          Try a customer selection before saving. The order form currently asks for size, paper, and one finish, and uses the first enabled color and turnaround.
        </p>
        <PreviewFields specs={specs} selection={selection} onChange={setPreview} />
        {quoted.ok ? (
          <>
            <dl className="mt-4 grid gap-2 text-sm">
              {quoted.quote.lines.map((line) => (
                <div key={line.label} className="flex justify-between gap-3">
                  <dt className="text-muted">{line.label}</dt>
                  <dd>{formatMoney(line.amount)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 border-t border-line pt-2 text-ink">
                <dt className="font-medium">Total</dt>
                <dd className="font-medium">{formatMoney(quoted.quote.total)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-ink">About {quoted.quote.days} business days.</p>
            {quoted.quote.note ? <p className="mt-2 text-sm text-muted">{quoted.quote.note}</p> : null}
          </>
        ) : (
          <p className="mt-4 text-sm text-muted">{quoted.message}</p>
        )}
      </aside>
    </form>
    </>
  );
}

function GeneralSection({
  draft,
  onDraft,
  onSpecs,
}: {
  draft: ProductDraft;
  onDraft: (next: ProductDraft) => void;
  onSpecs: (partial: Partial<ProductPrintSpec>) => void;
}) {
  const specs = draft.specs;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Product name" htmlFor="edit-name">
          <input id="edit-name" value={draft.name} onChange={(event) => onDraft({ ...draft, name: event.target.value })} className={fieldClass} />
        </Field>
        <Field label="Slug" htmlFor="edit-slug">
          <input id="edit-slug" value={draft.slug} onChange={(event) => onDraft({ ...draft, slug: event.target.value })} className={fieldClass} />
        </Field>
        <Field label="SKU" htmlFor="edit-sku">
          <input id="edit-sku" value={draft.sku} onChange={(event) => onDraft({ ...draft, sku: event.target.value })} className={fieldClass} />
        </Field>
        <Field label="Category" htmlFor="edit-category">
          <select
            id="edit-category"
            value={draft.category}
            onChange={(event) => onDraft({ ...draft, category: event.target.value as ProductCategory })}
            className={fieldClass}
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {productCategoryLabels[category]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Description" htmlFor="edit-description">
        <textarea
          id="edit-description"
          rows={4}
          value={draft.description}
          onChange={(event) => onDraft({ ...draft, description: event.target.value })}
          className={`${fieldClass} h-auto py-2`}
        />
      </Field>
      <Field label="Image address" htmlFor="edit-image">
        <input id="edit-image" type="url" value={draft.imageUrl} onChange={(event) => onDraft({ ...draft, imageUrl: event.target.value })} className={fieldClass} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={draft.isActive} onChange={(event) => onDraft({ ...draft, isActive: event.target.checked })} />
        Active on the storefront
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField id="min-qty" label="Minimum quantity" value={specs.minQuantity} onChange={(minQuantity) => onSpecs({ minQuantity })} />
        <NumberField id="min-dpi" label="Minimum DPI" value={specs.minDpi} step={1} onChange={(minDpi) => onSpecs({ minDpi })} />
        <NumberField id="bleed" label="Bleed (inches)" value={specs.bleedInches} step={0.001} onChange={(bleedInches) => onSpecs({ bleedInches })} />
        <NumberField id="safety" label="Safety margin (inches)" value={specs.safetyInches} step={0.001} onChange={(safetyInches) => onSpecs({ safetyInches })} />
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-ink">Accepted files</legend>
        <div className="mt-2 flex flex-wrap gap-3">
          {acceptedFormatChoices.map((format) => (
            <label key={format} className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={specs.acceptedFormats.includes(format)}
                onChange={(event) => {
                  const acceptedFormats = event.target.checked
                    ? [...specs.acceptedFormats, format]
                    : specs.acceptedFormats.filter((item) => item !== format);
                  onSpecs({ acceptedFormats });
                }}
              />
              {format}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3">
        <h2 className="font-display text-2xl tracking-tight">Proofs</h2>
        {specs.proofOptions.map((proof) => (
          <div key={proof.id} className="grid gap-3 border border-line p-3 sm:grid-cols-[1fr_8rem_8rem_auto] sm:items-center">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={proof.enabled}
                onChange={(event) => onSpecs({ proofOptions: replace(specs.proofOptions, proof.id, { enabled: event.target.checked }) })}
              />
              {proof.label}
            </label>
            <label className="text-xs text-muted">
              Fee
              <input
                aria-label={`${proof.label} fee`}
                type="number"
                min={0}
                step="0.01"
                value={proof.fee}
                onChange={(event) => onSpecs({ proofOptions: replace(specs.proofOptions, proof.id, { fee: Number(event.target.value) }) })}
                className={`${compact} mt-1`}
              />
            </label>
            <label className="text-xs text-muted">
              Extra days
              <input
                aria-label={`${proof.label} extra days`}
                type="number"
                min={0}
                step={1}
                value={proof.extraDays}
                onChange={(event) => onSpecs({ proofOptions: replace(specs.proofOptions, proof.id, { extraDays: Number(event.target.value) }) })}
                className={`${compact} mt-1`}
              />
            </label>
          </div>
        ))}
      </div>
    </>
  );
}

function ColorSection({ colors, onChange }: { colors: ColorOption[]; onChange: (colors: ColorOption[]) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs tracking-wide text-muted uppercase">
            <th className="py-2 pr-3 font-medium">On</th>
            <th className="py-2 pr-3 font-medium">Setup</th>
            <th className="py-2 pr-3 font-medium">Pantone</th>
          </tr>
        </thead>
        <tbody>
          {colors.map((color) => (
            <tr key={color.id} className="border-b border-line">
              <td className="py-2 pr-3">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={color.enabled}
                    aria-label={`Enable ${color.label}`}
                    onChange={(event) => onChange(replace(colors, color.id, { enabled: event.target.checked }))}
                  />
                  <span>
                    {color.label}
                    <span className="ml-2 text-xs text-muted">{color.code}</span>
                  </span>
                </label>
              </td>
              <td className="py-2 pr-3">
                <input
                  aria-label={`${color.label} setup fee`}
                  type="number"
                  min={0}
                  step="0.01"
                  value={color.setupFee}
                  onChange={(event) => onChange(replace(colors, color.id, { setupFee: Number(event.target.value) }))}
                  className={compact}
                />
              </td>
              <td className="py-2 pr-3">
                {color.inkType === "pms" || color.inkType === "cmyk_pms" ? (
                  <label className="flex items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={color.requiresPmsInput}
                      onChange={(event) => onChange(replace(colors, color.id, { requiresPmsInput: event.target.checked }))}
                    />
                    Ask for a Pantone code
                  </label>
                ) : (
                  <span className="text-xs text-muted">Not used</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SizesSection({
  specs,
  onChange,
}: {
  specs: ProductPrintSpec;
  onChange: (partial: Partial<ProductPrintSpec>) => void;
}) {
  const folds = specs.finishing.filter((item) => item.category === "folding");
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs tracking-wide text-muted uppercase">
              <th className="py-2 pr-3 font-medium">On</th>
              <th className="py-2 pr-3 font-medium">Size</th>
              <th className="py-2 pr-3 font-medium">Add-on</th>
              <th className="py-2 font-medium">Default</th>
            </tr>
          </thead>
          <tbody>
            {specs.sizes.map((size) => (
              <tr key={size.id} className="border-b border-line">
                <td className="py-2 pr-3">
                  <input
                    type="checkbox"
                    checked={size.enabled}
                    aria-label={`Enable ${size.label}`}
                    onChange={(event) => onChange({ sizes: replace(specs.sizes, size.id, { enabled: event.target.checked }) })}
                  />
                </td>
                <td className="py-2 pr-3">
                  <input
                    aria-label={`${size.label} name`}
                    value={size.label}
                    onChange={(event) => onChange({ sizes: replace(specs.sizes, size.id, { label: event.target.value }) })}
                    className={compact}
                  />
                  <span className="mt-1 block text-xs text-muted">
                    {size.widthInches} × {size.heightInches} in
                  </span>
                </td>
                <td className="py-2 pr-3">
                  <input
                    aria-label={`${size.label} price`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={size.priceModifier}
                    onChange={(event) => onChange({ sizes: replace(specs.sizes, size.id, { priceModifier: Number(event.target.value) }) })}
                    className={compact}
                  />
                </td>
                <td className="py-2">
                  <input
                    type="radio"
                    name="default-size"
                    checked={size.isDefault}
                    aria-label={`Default ${size.label}`}
                    onChange={() => onChange({ sizes: specs.sizes.map((item) => ({ ...item, isDefault: item.id === size.id })) })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        className={secondaryButtonClass}
        onClick={() =>
          onChange({
            sizes: [
              ...specs.sizes,
              { id: `custom-${Date.now()}`, label: "Custom size", widthInches: 4, heightInches: 6, priceModifier: 0, isDefault: false, enabled: true },
            ],
          })
        }
      >
        Add size
      </button>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={specs.customSize.enabled}
          onChange={(event) => onChange({ customSize: { ...specs.customSize, enabled: event.target.checked } })}
        />
        Allow a custom trim size
      </label>
      {specs.customSize.enabled ? (
        <div className="grid gap-3 sm:grid-cols-4">
          <NumberField id="min-w" label="Min width" value={specs.customSize.minWidth} onChange={(minWidth) => onChange({ customSize: { ...specs.customSize, minWidth } })} />
          <NumberField id="max-w" label="Max width" value={specs.customSize.maxWidth} onChange={(maxWidth) => onChange({ customSize: { ...specs.customSize, maxWidth } })} />
          <NumberField id="min-h" label="Min height" value={specs.customSize.minHeight} onChange={(minHeight) => onChange({ customSize: { ...specs.customSize, minHeight } })} />
          <NumberField id="max-h" label="Max height" value={specs.customSize.maxHeight} onChange={(maxHeight) => onChange({ customSize: { ...specs.customSize, maxHeight } })} />
        </div>
      ) : null}
      <OptionTable
        title="Folds"
        rows={folds}
        onChange={(rows) => onChange({ finishing: mergeFinishing(specs.finishing, rows) })}
      />
    </>
  );
}

function PaperSection({ papers, onChange }: { papers: PaperStockOption[]; onChange: (papers: PaperStockOption[]) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs tracking-wide text-muted uppercase">
            <th className="py-2 pr-3 font-medium">On</th>
            <th className="py-2 pr-3 font-medium">Stock</th>
            <th className="py-2 pr-3 font-medium">Multiplier</th>
            <th className="py-2 font-medium">Default</th>
          </tr>
        </thead>
        <tbody>
          {papers.map((paper) => (
            <tr key={paper.id} className="border-b border-line">
              <td className="py-2 pr-3">
                <input
                  type="checkbox"
                  checked={paper.enabled}
                  aria-label={`Enable ${paper.name}`}
                  onChange={(event) => onChange(replace(papers, paper.id, { enabled: event.target.checked }))}
                />
              </td>
              <td className="py-2 pr-3">
                {paper.name}
                <span className="mt-1 block text-xs text-muted">{paper.weight} · {paper.finish}</span>
              </td>
              <td className="py-2 pr-3">
                <input
                  aria-label={`${paper.name} multiplier`}
                  type="number"
                  min={0}
                  step="0.01"
                  value={paper.priceMultiplier}
                  onChange={(event) => onChange(replace(papers, paper.id, { priceMultiplier: Number(event.target.value) }))}
                  className={compact}
                />
              </td>
              <td className="py-2">
                <input
                  type="radio"
                  name="default-paper"
                  checked={paper.isDefault}
                  aria-label={`Default ${paper.name}`}
                  onChange={() => onChange(papers.map((item) => ({ ...item, isDefault: item.id === paper.id })))}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OptionTable({
  title,
  rows,
  onChange,
}: {
  title: string;
  rows: FinishingOption[];
  onChange: (rows: FinishingOption[]) => void;
}) {
  return (
    <div>
      <h2 className="font-display text-2xl tracking-tight">{title}</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs tracking-wide text-muted uppercase">
              <th className="py-2 pr-3 font-medium">On</th>
              <th className="py-2 pr-3 font-medium">Option</th>
              <th className="py-2 pr-3 font-medium">Setup</th>
              <th className="py-2 font-medium">Per 1,000</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-line">
                <td className="py-2 pr-3">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    aria-label={`Enable ${row.name}`}
                    onChange={(event) => onChange(replace(rows, row.id, { enabled: event.target.checked }))}
                  />
                </td>
                <td className="py-2 pr-3">{row.name}</td>
                <td className="py-2 pr-3">
                  <input
                    aria-label={`${row.name} setup`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={row.setupFee}
                    onChange={(event) => onChange(replace(rows, row.id, { setupFee: Number(event.target.value) }))}
                    className={compact}
                  />
                </td>
                <td className="py-2">
                  <input
                    aria-label={`${row.name} per thousand`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={row.ratePerThousand}
                    onChange={(event) => onChange(replace(rows, row.id, { ratePerThousand: Number(event.target.value) }))}
                    className={compact}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PricingSection({ specs, onChange }: { specs: ProductPrintSpec; onChange: (tiers: ProductPrintSpec["quantityTiers"]) => void }) {
  const colors = specs.colors.filter((color) => color.enabled);
  const [percent, setPercent] = useState("0");
  const [from, setFrom] = useState(colors[0]?.id ?? "");
  const [to, setTo] = useState(colors[1]?.id ?? colors[0]?.id ?? "");
  const [quantity, setQuantity] = useState(250);

  function applyPercent() {
    const factor = 1 + Number(percent) / 100;
    if (!Number.isFinite(factor) || factor < 0) {
      return;
    }
    onChange(
      specs.quantityTiers.map((tier) => ({
        ...tier,
        pricesByColorCode: mapPrices(tier.pricesByColorCode, (price) => Math.round(price * factor * 100) / 100),
      })),
    );
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm text-ink">
          Adjust all prices by %
          <input type="number" value={percent} onChange={(event) => setPercent(event.target.value)} className={`${compact} mt-1 w-28`} />
        </label>
        <button type="button" className={secondaryButtonClass} onClick={applyPercent}>
          Apply
        </button>
        <label className="text-sm text-ink">
          Copy from
          <select value={from} onChange={(event) => setFrom(event.target.value)} className={`${compact} mt-1`}>
            {colors.map((color) => (
              <option key={color.id} value={color.id}>
                {color.code}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-ink">
          to
          <select value={to} onChange={(event) => setTo(event.target.value)} className={`${compact} mt-1`}>
            {colors.map((color) => (
              <option key={color.id} value={color.id}>
                {color.code}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={secondaryButtonClass}
          onClick={() =>
            onChange(
              specs.quantityTiers.map((tier) => ({
                ...tier,
                pricesByColorCode: { ...tier.pricesByColorCode, [to]: tier.pricesByColorCode[from] ?? 0 },
              })),
            )
          }
        >
          Copy
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs tracking-wide text-muted uppercase">
              <th className="py-2 pr-3 font-medium">Quantity</th>
              {colors.map((color) => (
                <th key={color.id} className="py-2 pr-3 font-medium">
                  {color.code}
                </th>
              ))}
              <th className="py-2 font-medium"> </th>
            </tr>
          </thead>
          <tbody>
            {specs.quantityTiers.map((tier) => (
              <tr key={tier.quantity} className="border-b border-line">
                <td className="py-2 pr-3">{tier.quantity.toLocaleString("en-US")}</td>
                {colors.map((color) => (
                  <td key={color.id} className="py-2 pr-3">
                    <input
                      aria-label={`${tier.quantity} ${color.code} price`}
                      type="number"
                      min={0}
                      step="0.01"
                      value={tier.pricesByColorCode[color.id] ?? 0}
                      onChange={(event) =>
                        onChange(
                          specs.quantityTiers.map((item) =>
                            item.quantity === tier.quantity
                              ? { ...item, pricesByColorCode: { ...item.pricesByColorCode, [color.id]: Number(event.target.value) } }
                              : item,
                          ),
                        )
                      }
                      className={compact}
                    />
                  </td>
                ))}
                <td className="py-2">
                  <button
                    type="button"
                    className="text-sm text-press"
                    onClick={() => onChange(specs.quantityTiers.filter((item) => item.quantity !== tier.quantity))}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm text-ink">
          New quantity
          <input type="number" min={1} step={1} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} className={`${compact} mt-1 w-32`} />
        </label>
        <button
          type="button"
          className={secondaryButtonClass}
          onClick={() => {
            if (!Number.isInteger(quantity) || quantity < 1 || specs.quantityTiers.some((tier) => tier.quantity === quantity)) {
              return;
            }
            const sample = specs.quantityTiers[specs.quantityTiers.length - 1]?.pricesByColorCode ?? {};
            onChange([...specs.quantityTiers, { quantity, pricesByColorCode: { ...sample } }].sort((a, b) => a.quantity - b.quantity));
          }}
        >
          Add tier
        </button>
      </div>
    </div>
  );
}

function TurnaroundSection({ rows, onChange }: { rows: TurnaroundOption[]; onChange: (rows: TurnaroundOption[]) => void }) {
  return (
    <div className="grid gap-3">
      {rows.map((row) => (
        <div key={row.id} className="grid gap-3 border border-line p-3 lg:grid-cols-[auto_1fr_repeat(4,7rem)] lg:items-end">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={row.enabled}
              onChange={(event) => onChange(replace(rows, row.id, { enabled: event.target.checked }))}
            />
            On
          </label>
          <label className="text-xs text-muted">
            Label
            <input
              aria-label={`${row.label} name`}
              value={row.label}
              onChange={(event) => onChange(replace(rows, row.id, { label: event.target.value }))}
              className={`${compact} mt-1`}
            />
          </label>
          <label className="text-xs text-muted">
            Min days
            <input
              aria-label={`${row.label} minimum days`}
              type="number"
              min={0}
              value={row.businessDaysMin}
              onChange={(event) => onChange(replace(rows, row.id, { businessDaysMin: Number(event.target.value) }))}
              className={`${compact} mt-1`}
            />
          </label>
          <label className="text-xs text-muted">
            Max days
            <input
              aria-label={`${row.label} maximum days`}
              type="number"
              min={0}
              value={row.businessDaysMax}
              onChange={(event) => onChange(replace(rows, row.id, { businessDaysMax: Number(event.target.value) }))}
              className={`${compact} mt-1`}
            />
          </label>
          <label className="text-xs text-muted">
            Fee type
            <select
              aria-label={`${row.label} fee type`}
              value={row.feeType}
              onChange={(event) => onChange(replace(rows, row.id, { feeType: event.target.value === "percent" ? "percent" : "flat" }))}
              className={`${compact} mt-1`}
            >
              <option value="flat">Flat $</option>
              <option value="percent">Percent</option>
            </select>
          </label>
          <label className="text-xs text-muted">
            Fee
            <input
              aria-label={`${row.label} fee`}
              type="number"
              min={0}
              step="0.01"
              value={row.feeValue}
              onChange={(event) => onChange(replace(rows, row.id, { feeValue: Number(event.target.value) }))}
              className={`${compact} mt-1`}
            />
          </label>
        </div>
      ))}
    </div>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
  step = 1,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <input id={id} type="number" min={0} step={step} value={Number.isFinite(value) ? value : 0} onChange={(event) => onChange(Number(event.target.value))} className={fieldClass} />
    </Field>
  );
}

function PreviewFields({
  specs,
  selection,
  onChange,
}: {
  specs: ProductPrintSpec;
  selection: ReturnType<typeof previewSelection>;
  onChange: (next: ReturnType<typeof previewSelection>) => void;
}) {
  const colors = specs.colors.filter((item) => item.enabled);
  const sizes = specs.sizes.filter((item) => item.enabled);
  const papers = specs.papers.filter((item) => item.enabled);
  const finishing = specs.finishing.filter((item) => item.enabled && (item.category === "coating" || item.category === "folding"));
  const turns = specs.turnarounds.filter((item) => item.enabled);
  return (
    <div className="mt-4 grid gap-3">
      <PreviewSelect label="Color" value={selection.colorId} onChange={(colorId) => onChange({ ...selection, colorId })} options={colors.map((item) => [item.id, item.label])} />
      <PreviewSelect label="Size" value={selection.sizeId} onChange={(sizeId) => onChange({ ...selection, sizeId })} options={sizes.map((item) => [item.id, item.label])} />
      <PreviewSelect label="Paper" value={selection.paperId} onChange={(paperId) => onChange({ ...selection, paperId })} options={papers.map((item) => [item.id, item.name])} />
      <PreviewSelect
        label="Finish"
        value={selection.finishingIds[0] ?? ""}
        onChange={(id) => onChange({ ...selection, finishingIds: id ? [id] : [] })}
        options={finishing.map((item) => [item.id, item.name])}
      />
      <PreviewSelect label="Turnaround" value={selection.turnaroundId} onChange={(turnaroundId) => onChange({ ...selection, turnaroundId })} options={turns.map((item) => [item.id, item.label])} />
      <PreviewSelect
        label="Quantity"
        value={String(selection.quantity)}
        onChange={(value) => onChange({ ...selection, quantity: Number(value) })}
        options={specs.quantityTiers.map((tier) => [String(tier.quantity), tier.quantity.toLocaleString("en-US")])}
      />
    </div>
  );
}

function PreviewSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="grid gap-1 text-xs text-muted">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className={compact}>
        {options.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function resolvedPreview(specs: ProductPrintSpec, preview: ReturnType<typeof previewSelection>) {
  const fallback = previewSelection(specs);
  return {
    colorId: enabledId(specs.colors, preview.colorId) || fallback.colorId,
    sizeId: enabledId(specs.sizes, preview.sizeId) || fallback.sizeId,
    paperId: enabledId(specs.papers, preview.paperId) || fallback.paperId,
    finishingIds: preview.finishingIds.filter((id) => specs.finishing.some((item) => item.id === id && item.enabled)),
    turnaroundId: enabledId(specs.turnarounds, preview.turnaroundId) || fallback.turnaroundId,
    proofId: "",
    quantity: specs.quantityTiers.some((tier) => tier.quantity === preview.quantity) ? preview.quantity : fallback.quantity,
  };
}

function enabledId(items: { id: string; enabled: boolean }[], id: string) {
  return items.some((item) => item.id === id && item.enabled) ? id : "";
}

function previewSelection(specs: ProductPrintSpec) {
  const color = specs.colors.find((item) => item.enabled);
  const size = specs.sizes.find((item) => item.enabled && item.isDefault) ?? specs.sizes.find((item) => item.enabled);
  const paper = specs.papers.find((item) => item.enabled && item.isDefault) ?? specs.papers.find((item) => item.enabled);
  const fold = specs.finishing.find((item) => item.enabled && item.category === "folding");
  const coating = specs.finishing.find((item) => item.enabled && item.category === "coating");
  const turnaround = specs.turnarounds.find((item) => item.enabled);
  const tier = specs.quantityTiers[0];
  return {
    colorId: color?.id ?? "",
    sizeId: size?.id ?? "",
    paperId: paper?.id ?? "",
    finishingIds: [coating?.id, fold?.id].filter((id): id is string => Boolean(id)),
    turnaroundId: turnaround?.id ?? "",
    proofId: specs.proofOptions.find((item) => item.enabled)?.id ?? "",
    quantity: tier?.quantity ?? specs.minQuantity,
  };
}

function replace<T extends { id: string }>(items: T[], id: string, partial: Partial<T>) {
  return items.map((item) => (item.id === id ? { ...item, ...partial } : item));
}

function mergeFinishing(all: FinishingOption[], changed: FinishingOption[]) {
  const next = new Map(changed.map((item) => [item.id, item]));
  return all.map((item) => next.get(item.id) ?? item);
}

function mapPrices(prices: Record<string, number>, update: (price: number) => number) {
  return Object.fromEntries(Object.entries(prices).map(([id, price]) => [id, update(price)]));
}
