"use client";

import { useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { productCategoryLabels, type Product, type ProductOptionChoice } from "@/lib/database";
import {
  ARTWORK_MAX_FILES,
  formatFileSize,
  validateArtworkMetadata,
} from "@/lib/artwork";
import {
  defaultQuantity,
  estimateReadyDate,
  formatDelta,
  formatMoney,
  formatReadyDate,
  formatTurnaround,
  quoteOrder,
} from "@/lib/product-display";
import { uploadArtworkFile } from "@/lib/upload-artwork";
import { ProductSpecs } from "@/components/product-specs";
import { OrderConfirmation } from "@/components/order-confirmation";
import {
  abandonIncompleteOrder,
  finishOrder,
  prepareOrder,
} from "@/app/order/actions";

export function OrderForm({
  products,
  initialSlug,
}: {
  products: Product[];
  initialSlug?: string;
}) {
  const preset = products.find((product) => product.slug === initialSlug);
  const [productId, setProductId] = useState(preset?.id ?? "");
  const [paperStockId, setPaperStockId] = useState("");
  const [sizeId, setSizeId] = useState("");
  const [finishId, setFinishId] = useState("");
  const [quantity, setQuantity] = useState(defaultQuantity(preset));
  const [files, setFiles] = useState<File[]>([]);
  const [fileMessage, setFileMessage] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<{ label: string; percent: number } | null>(null);
  const [confirmation, setConfirmation] = useState<{
    orderCode: string;
    total: string;
    details: string[];
    files: string[];
    turnaround: string;
    readyDate: string;
    productName: string;
    quantity: number;
  } | null>(null);

  const quotedAt = useQuotedAt();
  const product = products.find((item) => item.id === productId);
  const quote = product
    ? quoteOrder(product, { paperStockId, sizeId, finishId, quantity })
    : null;
  const readyDate =
    product && quotedAt > 0
      ? estimateReadyDate(product.turnaround_days, new Date(quotedAt))
      : null;
  const busy = progress !== null;

  function chooseProduct(nextId: string) {
    const next = products.find((item) => item.id === nextId);
    setProductId(nextId);
    setPaperStockId("");
    setSizeId("");
    setFinishId("");
    setQuantity(defaultQuantity(next));
  }

  function chooseFiles(list: FileList | null) {
    const next = Array.from(list ?? []);
    setFiles(next);
    setError("");
    const issues = next.flatMap((file) => {
      const message = validateArtworkMetadata(file);
      return message ? [`${file.name}: ${message}`] : [];
    });
    if (next.length > ARTWORK_MAX_FILES) {
      issues.push(`Upload up to ${ARTWORK_MAX_FILES} files.`);
    }
    setFileMessage(issues.join(" "));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!product || !quote || busy) {
      return;
    }

    const issues = files.flatMap((file) => {
      const message = validateArtworkMetadata(file);
      return message ? [`${file.name}: ${message}`] : [];
    });
    if (files.length === 0) {
      issues.unshift("Add at least one print-ready file.");
    }
    if (files.length > ARTWORK_MAX_FILES) {
      issues.push(`Upload up to ${ARTWORK_MAX_FILES} files.`);
    }
    if (product.options_json.paper_stocks?.length && !paperStockId) {
      issues.push("Choose a paper stock.");
    }
    if (product.options_json.sizes?.length && !sizeId) {
      issues.push("Choose a size.");
    }
    if (product.options_json.finishes?.length && !finishId) {
      issues.push("Choose a finish.");
    }
    if (issues.length) {
      setError(issues.join(" "));
      return;
    }

    const form = new FormData(event.currentTarget);
    setError("");
    setProgress({ label: "Saving the order", percent: 0 });

    const prepared = await prepareOrder({
      productId,
      paperStockId,
      sizeId,
      finishId,
      quantity,
      customerName: String(form.get("customer_name") ?? ""),
      customerEmail: String(form.get("customer_email") ?? ""),
      customerPhone: String(form.get("customer_phone") ?? ""),
      notes: String(form.get("notes") ?? ""),
      files: files.map((file) => ({ name: file.name, size: file.size, type: file.type })),
    });

    if (prepared.status === "error") {
      setProgress(null);
      setError(prepared.message);
      return;
    }

    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
    let uploadedBytes = 0;

    try {
      for (let index = 0; index < files.length; index += 1) {
        const file = files[index];
        const upload = prepared.uploads[index];
        if (!file || !upload) {
          throw new Error("The artwork upload failed.");
        }

        await uploadArtworkFile(upload, file, (loaded) => {
          const percent = Math.min(99, Math.round(((uploadedBytes + loaded) / totalBytes) * 100));
          setProgress({ label: file.name, percent });
        });
        uploadedBytes += file.size;
      }

      setProgress({ label: "Finishing the order", percent: 100 });
      const finished = await finishOrder(
        prepared.orderId,
        prepared.uploads.map((upload) => upload.path),
      );
      if (finished.status === "error") {
        throw new Error(finished.message);
      }

      const details = [
        choiceLabel(product.options_json.sizes, sizeId),
        choiceLabel(product.options_json.paper_stocks, paperStockId),
        choiceLabel(product.options_json.finishes, finishId),
      ].filter((item): item is string => Boolean(item));

      setConfirmation({
        orderCode: finished.orderCode,
        total: finished.total,
        details,
        files: files.map((file) => file.name),
        turnaround: formatTurnaround(product.turnaround_days),
        readyDate: formatReadyDate(estimateReadyDate(product.turnaround_days)),
        productName: product.name,
        quantity: quote.quantity,
      });
      setProgress(null);
    } catch (uploadError) {
      await abandonIncompleteOrder(prepared.orderId);
      setProgress(null);
      setError(uploadError instanceof Error ? uploadError.message : "The artwork upload failed.");
    }
  }

  if (confirmation) {
    return <OrderConfirmation {...confirmation} />;
  }

  return (
    <form onSubmit={onSubmit} className="grid items-start gap-10 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="grid gap-8">
        {preset && product?.id === preset.id ? (
          <p className="border border-line bg-paper-raised px-4 py-3 text-sm text-ink">
            This order starts with {preset.name}. Change any specification below.
          </p>
        ) : null}
        {initialSlug && !preset ? (
          <p className="border border-line bg-paper-raised px-4 py-3 text-sm text-ink">
            No active product matches “{initialSlug}”. Choose one below.
          </p>
        ) : null}

        <fieldset className="grid gap-5" disabled={busy}>
          <legend className="font-display text-2xl tracking-tight text-ink">The piece</legend>
          <Field label="Product or service" htmlFor="product_id">
            <select
              id="product_id"
              value={productId}
              onChange={(event) => chooseProduct(event.target.value)}
              required
              className={fieldClass}
            >
              <option value="">Choose a product</option>
              {products.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {productCategoryLabels[item.category]}
                </option>
              ))}
            </select>
          </Field>
          {product?.options_json.sizes?.length ? (
            <ChoiceField
              id="size_id"
              label="Size"
              value={sizeId}
              choices={product.options_json.sizes}
              onChange={setSizeId}
            />
          ) : null}
          {product?.options_json.paper_stocks?.length ? (
            <ChoiceField
              id="paper_stock_id"
              label="Paper stock"
              value={paperStockId}
              choices={product.options_json.paper_stocks}
              onChange={setPaperStockId}
            />
          ) : null}
          {product?.options_json.finishes?.length ? (
            <ChoiceField
              id="finish_id"
              label="Finish"
              value={finishId}
              choices={product.options_json.finishes}
              onChange={setFinishId}
            />
          ) : null}
          <Field label="Quantity" htmlFor="quantity">
            {product?.options_json.quantities?.length ? (
              <select
                id="quantity"
                value={quantity}
                onChange={(event) => setQuantity(Number(event.target.value))}
                className={fieldClass}
              >
                {product.options_json.quantities.map((tier) => (
                  <option key={tier.quantity} value={tier.quantity}>
                    {tier.quantity.toLocaleString("en-US")} · {formatMoney(tier.price)}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="quantity"
                type="number"
                min={1}
                step={1}
                value={quantity}
                onChange={(event) => setQuantity(Number(event.target.value))}
                className={fieldClass}
              />
            )}
          </Field>
        </fieldset>

        <fieldset className="grid gap-5" disabled={busy}>
          <legend className="font-display text-2xl tracking-tight text-ink">Contact</legend>
          <Field label="Name" htmlFor="customer_name">
            <input id="customer_name" name="customer_name" required autoComplete="name" className={fieldClass} />
          </Field>
          <Field label="Email" htmlFor="customer_email">
            <input
              id="customer_email"
              name="customer_email"
              type="email"
              required
              autoComplete="email"
              className={fieldClass}
            />
          </Field>
          <Field label="Phone" htmlFor="customer_phone">
            <input
              id="customer_phone"
              name="customer_phone"
              type="tel"
              required
              autoComplete="tel"
              className={fieldClass}
            />
          </Field>
          <Field label="Special printing instructions" htmlFor="notes">
            <textarea id="notes" name="notes" rows={4} className={`${fieldClass} h-auto py-2`} />
          </Field>
        </fieldset>

        <fieldset className="grid gap-3" disabled={busy}>
          <legend className="font-display text-2xl tracking-tight text-ink">Artwork</legend>
          <p className="text-sm leading-6 text-muted">
            PDF, PNG, JPG, AI, or EPS. Up to {ARTWORK_MAX_FILES} files, 50 MB each.
          </p>
          <input
            id="artwork"
            type="file"
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.ai,.eps,application/pdf,image/png,image/jpeg"
            onChange={(event) => chooseFiles(event.target.files)}
            className="text-sm text-ink file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:text-paper"
          />
          {files.length ? (
            <ul className="grid gap-1 text-sm text-muted">
              {files.map((file) => (
                <li key={`${file.name}-${file.size}`}>
                  {file.name} · {formatFileSize(file.size)}
                </li>
              ))}
            </ul>
          ) : null}
          {fileMessage ? <p className="text-sm text-accent">{fileMessage}</p> : null}
        </fieldset>

        {progress ? (
          <div>
            <div className="h-1.5 bg-line" aria-hidden="true">
              <div className="h-full bg-press" style={{ width: `${progress.percent}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted" role="status">
              {progress.label} · {progress.percent}%
            </p>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="border border-accent/40 bg-paper-raised px-4 py-3 text-sm text-ink">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy || !product || Boolean(fileMessage)}
          className="inline-flex h-12 items-center justify-center rounded-full bg-ink px-6 text-sm font-medium text-paper hover:bg-press disabled:opacity-50"
        >
          {busy ? "Sending…" : "Submit order"}
        </button>
      </div>

      <aside className="border border-ink/15 bg-paper-raised p-5 sm:p-6 lg:sticky lg:top-24">
        {product && quote ? (
          <>
            <p className="text-xs font-medium tracking-[0.16em] text-press uppercase">
              Estimate
            </p>
            <h2 className="mt-2 font-display text-3xl tracking-tight text-ink">{product.name}</h2>
            <dl className="mt-6 grid gap-3 border-b border-line pb-6 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">
                  {quote.tier
                    ? `${quote.quantity.toLocaleString("en-US")} tier`
                    : `${quote.quantity.toLocaleString("en-US")} × ${formatMoney(quote.base)}`}
                </dt>
                <dd>{formatMoney(quote.tier ? quote.tier.price : quote.base * quote.quantity)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Specification add-ons</dt>
                <dd>{formatMoney(quote.addOns)}</dd>
              </div>
              <div className="flex justify-between gap-4 text-base text-ink">
                <dt className="font-medium">Estimated total</dt>
                <dd className="font-medium">{formatMoney(quote.total)}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium tracking-[0.14em] text-muted uppercase">
                  Turnaround
                </dt>
                <dd className="mt-1 text-ink">
                  {formatTurnaround(product.turnaround_days)}
                  {readyDate ? `. Ready ${formatReadyDate(readyDate)}.` : null}
                </dd>
                <dd className="mt-1 text-xs leading-5 text-muted">
                  Business days only. After noon, or on a weekend, counting starts the next
                  business morning.
                </dd>
              </div>
            </dl>
            <div className="mt-6">
              <ProductSpecs product={product} variant="full" />
            </div>
          </>
        ) : (
          <p className="text-sm leading-6 text-muted">
            Choose a product to see the live price and turnaround.
          </p>
        )}
      </aside>
    </form>
  );
}

let quotedAt = 0;

function useQuotedAt() {
  return useSyncExternalStore(
    () => () => {},
    () => {
      if (quotedAt === 0) {
        quotedAt = Date.now();
      }
      return quotedAt;
    },
    () => 0,
  );
}

function ChoiceField({
  id,
  label,
  value,
  choices,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  choices: ProductOptionChoice[];
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} required className={fieldClass}>
        <option value="">Choose</option>
        {choices.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.label} ({formatDelta(choice.price_delta)})
          </option>
        ))}
      </select>
    </Field>
  );
}

function choiceLabel(choices: ProductOptionChoice[] | undefined, id: string) {
  return choices?.find((choice) => choice.id === id)?.label;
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

const fieldClass =
  "h-11 w-full border border-line bg-paper px-3 text-sm text-ink outline-none";
