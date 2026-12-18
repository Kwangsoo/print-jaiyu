import type { ProductOptionChoice, ProductOptions, ProductQuantityOption } from "@/lib/database";
import { parseStoredSpec } from "@/lib/print-spec";

export function readProductOptions(value: unknown): ProductOptions {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const record = value as Record<string, unknown>;
  const print = parseStoredSpec(record);
  return {
    ...(typeof record.sku === "string" ? { sku: record.sku } : {}),
    ...(typeof record.createdAt === "string" ? { createdAt: record.createdAt } : {}),
    paper_stocks: asChoices(record.paper_stocks),
    sizes: asChoices(record.sizes),
    finishes: asChoices(record.finishes),
    quantities: asQuantities(record.quantities),
    ...(print ? { print } : {}),
  };
}

function asChoices(value: unknown): ProductOptionChoice[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const choices = value.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return [];
    }
    const record = item as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.label !== "string") {
      return [];
    }
    return [{ id: record.id, label: record.label, price_delta: asDecimal(record.price_delta) }];
  });

  return choices.length ? choices : undefined;
}

function asQuantities(value: unknown): ProductQuantityOption[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const tiers = value.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return [];
    }
    const record = item as Record<string, unknown>;
    const quantity = asWholeNumber(record.quantity);
    if (quantity < 1) {
      return [];
    }
    return [{ quantity, price: asDecimal(record.price) }];
  });

  return tiers.length ? tiers : undefined;
}

function asDecimal(value: unknown) {
  const amount = typeof value === "number" ? value : Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function asWholeNumber(value: unknown) {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) {
    return 0;
  }
  return Math.max(0, Math.floor(amount));
}
