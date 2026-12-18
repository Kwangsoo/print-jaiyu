import {
  productCategoryLabels,
  type Product,
  type ProductCategory,
  type ProductOptionChoice,
  type ProductQuantityOption,
} from "@/lib/database";
import { quoteSpec } from "@/lib/print-spec";

export function isProductCategory(value: string): value is ProductCategory {
  return value in productCategoryLabels;
}

export const categorySummaries: Record<ProductCategory, string> = {
  business_cards: "Cards on house stocks, with the size and finish chosen per order.",
  flyers: "Single-sheet color pieces, from handouts up to poster size.",
  banners: "Large-format prints for events, windows, and job sites.",
  apparel: "Printed shirts and other wearables, quoted by size and quantity.",
  booklets: "Saddle-stitched programs, booklets, and short catalogs.",
};

export function formatMoney(value: number | string) {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) {
    return "—";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

export function formatDelta(amount: number) {
  if (amount === 0) {
    return "included";
  }

  const formatted = formatMoney(Math.abs(amount));
  return amount > 0 ? `+${formatted}` : `−${formatted}`;
}

export function formatTurnaround(days: number) {
  if (days <= 0) {
    return "Same day";
  }

  if (days === 1) {
    return "1 business day";
  }

  return `${days} business days`;
}

function isWeekend(date: Date) {
  const day = date.getDay();
  return day === 0 || day === 6;
}

function nextBusinessDay(date: Date) {
  const next = new Date(date);
  do {
    next.setDate(next.getDate() + 1);
  } while (isWeekend(next));
  return next;
}

/**
 * Business-day ready date. After noon or on a weekend, counting starts the
 * next business morning. A same-day job stays on that starting day.
 */
export function estimateReadyDate(turnaroundDays: number, now = new Date(), timeZone?: string) {
  const zoned = timeZone ? zonedReadyDate(turnaroundDays, now, timeZone) : null;
  if (zoned) {
    return zoned;
  }

  let date = new Date(now);
  date.setHours(12, 0, 0, 0);
  if (isWeekend(date) || now.getHours() >= 12) {
    date = nextBusinessDay(date);
  }

  let remaining = Math.max(0, Math.floor(turnaroundDays));
  while (remaining > 0) {
    date = nextBusinessDay(date);
    remaining -= 1;
  }

  return date;
}

export function formatReadyDate(date: Date, mode: "local" | "utc" = "local") {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    ...(mode === "utc" ? { timeZone: "UTC" } : {}),
  }).format(date);
}

function zonedReadyDate(turnaroundDays: number, now: Date, timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const read = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value);
    const year = read("year");
    const month = read("month");
    const day = read("day");
    let hour = read("hour");
    if (hour === 24) {
      hour = 0;
    }
    if (![year, month, day, hour].every((value) => Number.isInteger(value))) {
      return null;
    }

    let cursor = { year, month, day };
    if (isCalendarWeekend(cursor) || hour >= 12) {
      cursor = nextCalendarDay(cursor);
      while (isCalendarWeekend(cursor)) {
        cursor = nextCalendarDay(cursor);
      }
    }

    let remaining = Math.max(0, Math.floor(turnaroundDays));
    while (remaining > 0) {
      cursor = nextCalendarDay(cursor);
      while (isCalendarWeekend(cursor)) {
        cursor = nextCalendarDay(cursor);
      }
      remaining -= 1;
    }

    return new Date(Date.UTC(cursor.year, cursor.month - 1, cursor.day, 12));
  } catch {
    return null;
  }
}

function nextCalendarDay(cursor: { year: number; month: number; day: number }) {
  const next = new Date(Date.UTC(cursor.year, cursor.month - 1, cursor.day + 1));
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
}

function isCalendarWeekend(cursor: { year: number; month: number; day: number }) {
  const day = new Date(Date.UTC(cursor.year, cursor.month - 1, cursor.day)).getUTCDay();
  return day === 0 || day === 6;
}

export function choiceLabels(choices: ProductOptionChoice[] | undefined) {
  if (!choices?.length) {
    return "Set per order";
  }

  return choices.map((choice) => choice.label).join(", ");
}

export function pricingSummary(product: Product) {
  const tiers = product.options_json.quantities;
  if (!tiers?.length) {
    return `${formatMoney(product.base_price)} each`;
  }

  return tiers
    .map((tier) => `${tier.quantity.toLocaleString("en-US")} for ${formatMoney(tier.price)}`)
    .join(" · ");
}

export function safeImageUrl(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.toString();
    }
  } catch {
    return null;
  }

  return null;
}

export function orderHref(slug: string) {
  return `/order?product=${encodeURIComponent(slug)}`;
}

export function catalogHref(category?: ProductCategory, query?: string) {
  const params = new URLSearchParams();
  if (category) {
    params.set("category", category);
  }
  if (query) {
    params.set("q", query);
  }

  const search = params.toString();
  return search ? `/products?${search}` : "/products";
}

export function filterProducts(
  products: Product[],
  category?: ProductCategory,
  query?: string,
) {
  const needle = query?.trim().toLowerCase() ?? "";

  return products.filter((product) => {
    if (category && product.category !== category) {
      return false;
    }

    if (!needle) {
      return true;
    }

    return searchableText(product).includes(needle);
  });
}

export type Quote = {
  quantity: number;
  base: number;
  addOns: number;
  tier: ProductQuantityOption | null;
  total: number;
};

export function quoteOrder(
  product: Product,
  input: {
    paperStockId?: string;
    sizeId?: string;
    finishId?: string;
    quantity: number;
  },
): Quote {
  const quantity = Number.isFinite(input.quantity)
    ? Math.max(1, Math.floor(input.quantity))
    : 1;
  const options = product.options_json;
  const addOns = [input.paperStockId, input.sizeId, input.finishId].reduce(
    (sum, id, index) => {
      const list = [options.paper_stocks, options.sizes, options.finishes][index];
      const choice = list?.find((item) => item.id === id);
      return sum + (choice?.price_delta ?? 0);
    },
    0,
  );
  const base = Number(product.base_price);
  const safeBase = Number.isFinite(base) ? base : 0;
  const tier = options.quantities?.find((item) => item.quantity === quantity) ?? null;
  if (options.print) {
    const color = options.print.colors.find((item) => item.enabled);
    const turnaround = options.print.turnarounds.find((item) => item.enabled);
    const quoted = quoteSpec(options.print, {
      colorId: color?.id ?? "",
      sizeId: input.sizeId ?? "",
      paperId: input.paperStockId ?? "",
      finishingIds: input.finishId ? [input.finishId] : [],
      turnaroundId: turnaround?.id ?? "",
      proofId: "",
      quantity,
    });
    if (quoted.ok) {
      const run = tier ? tier.price : safeBase * quantity;
      return {
        quantity,
        base: safeBase,
        addOns: Math.round((quoted.quote.total - run) * 100) / 100,
        tier,
        total: quoted.quote.total,
      };
    }
  }
  const rawTotal = (tier ? tier.price : safeBase * quantity) + addOns;
  const total = Math.round(rawTotal * 100) / 100;

  return {
    quantity,
    base: safeBase,
    addOns,
    tier,
    total,
  };
}

export function defaultQuantity(product: Product | undefined) {
  return product?.options_json.quantities?.[0]?.quantity ?? 1;
}

function searchableText(product: Product) {
  const options = product.options_json;
  const labels = [
    product.name,
    product.description,
    productCategoryLabels[product.category],
    product.category.replace(/_/g, " "),
    ...(options.paper_stocks ?? []).map((choice) => choice.label),
    ...(options.sizes ?? []).map((choice) => choice.label),
    ...(options.finishes ?? []).map((choice) => choice.label),
  ];

  return labels.join(" ").toLowerCase();
}
