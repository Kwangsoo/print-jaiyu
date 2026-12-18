"use client";

import { useActionState, useState } from "react";
import { createProductAction } from "@/app/admin/products/actions";
import { buttonClass, Field, fieldClass, FormMessage } from "@/components/text-field";
import { productCategoryLabels, type ProductCategory } from "@/lib/database";
import { presetCategory, printPresets, slugifyName, type PrintPresetId } from "@/lib/print-spec";

const categories = Object.keys(productCategoryLabels) as ProductCategory[];

export function NewProductForm() {
  const [message, action, pending] = useActionState(createProductAction, "");
  const [preset, setPreset] = useState<PrintPresetId>("blank");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [nameEdited, setNameEdited] = useState(false);
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [descriptionEdited, setDescriptionEdited] = useState(false);
  const [category, setCategory] = useState<ProductCategory>("business_cards");
  const [categoryEdited, setCategoryEdited] = useState(false);

  function choosePreset(next: PrintPresetId) {
    setPreset(next);
    const chosen = printPresets.find((item) => item.id === next);
    if (!nameEdited) {
      const nextName = next === "blank" ? "" : (chosen?.label ?? "");
      setName(nextName);
      if (!slugEdited) {
        setSlug(slugifyName(nextName));
      }
    }
    if (!descriptionEdited) {
      setDescription(next === "blank" ? "" : (chosen?.detail ?? ""));
    }
    if (!categoryEdited) {
      setCategory(presetCategory(next));
    }
  }

  return (
    <form action={action} className="mt-8 grid max-w-3xl gap-6">
      <fieldset className="grid gap-3">
        <legend className="text-sm font-medium text-ink">Start from</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {printPresets.map((item) => (
            <label key={item.id} className="flex gap-3 border border-line px-3 py-3 text-sm has-[:checked]:border-ink">
              <input
                type="radio"
                name="preset"
                value={item.id}
                checked={preset === item.id}
                onChange={() => choosePreset(item.id)}
              />
              <span>
                <span className="block font-medium text-ink">{item.label}</span>
                <span className="mt-1 block text-muted">{item.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Product name" htmlFor="product-name">
          <input
            id="product-name"
            name="name"
            required
            value={name}
            onChange={(event) => {
              const next = event.target.value;
              setNameEdited(true);
              setName(next);
              if (!slugEdited) {
                setSlug(slugifyName(next));
              }
            }}
            className={fieldClass}
          />
        </Field>
        <Field label="Slug" htmlFor="product-slug">
          <input
            id="product-slug"
            name="slug"
            required
            value={slug}
            onChange={(event) => {
              setSlugEdited(true);
              setSlug(event.target.value);
            }}
            className={fieldClass}
          />
        </Field>
        <Field label="SKU" htmlFor="product-sku">
          <input id="product-sku" name="sku" required maxLength={40} className={fieldClass} />
        </Field>
        <Field label="Category" htmlFor="product-category">
          <select
            id="product-category"
            name="category"
            value={category}
            onChange={(event) => {
              setCategoryEdited(true);
              setCategory(event.target.value as ProductCategory);
            }}
            className={fieldClass}
          >
            {categories.map((item) => (
              <option key={item} value={item}>
                {productCategoryLabels[item]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Short description" htmlFor="product-description">
        <textarea
          id="product-description"
          name="description"
          rows={4}
          value={description}
          onChange={(event) => {
            setDescriptionEdited(true);
            setDescription(event.target.value);
          }}
          className={`${fieldClass} h-auto py-2`}
        />
      </Field>
      <Field label="Image address" htmlFor="product-image">
        <input id="product-image" name="imageUrl" type="url" placeholder="https://" className={fieldClass} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" name="isActive" />
        Show on the storefront now
      </label>
      <p className="text-sm leading-6 text-muted">
        Leave this off to save a hidden draft. Color, paper, sizes, and prices from the preset can be changed on the next screen.
      </p>
      <FormMessage message={message} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Saving…" : "Create product"}
      </button>
    </form>
  );
}
