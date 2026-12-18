import type { ProductCategory, ProductOptions } from "@/lib/database";

export const colorCodes = ["1/0", "1/1", "2/0", "2/2", "2/1", "4/0", "4/4", "4/1", "4/4+1PMS"] as const;

export type ColorCode = (typeof colorCodes)[number];

export type ColorOption = {
  id: string;
  code: ColorCode;
  label: string;
  inkType: "black" | "pms" | "cmyk" | "cmyk_pms";
  requiresPmsInput: boolean;
  setupFee: number;
  enabled: boolean;
};

export type PaperStockOption = {
  id: string;
  name: string;
  weight: string;
  finish: "uncoated" | "gloss" | "matte" | "silk" | "ncr" | "specialty";
  priceMultiplier: number;
  isDefault: boolean;
  enabled: boolean;
};

export type SizeOption = {
  id: string;
  label: string;
  widthInches: number;
  heightInches: number;
  priceModifier: number;
  isDefault: boolean;
  enabled: boolean;
};

export type FinishingOption = {
  id: string;
  category: "coating" | "folding" | "bindery" | "packaging";
  name: string;
  setupFee: number;
  ratePerThousand: number;
  enabled: boolean;
};

export type QuantityTier = {
  quantity: number;
  /** Keyed by color option id so 1/0 black and 1/0 PMS can be priced apart. */
  pricesByColorCode: Record<string, number>;
};

export type TurnaroundOption = {
  id: string;
  label: string;
  businessDaysMin: number;
  businessDaysMax: number;
  feeType: "flat" | "percent";
  feeValue: number;
  enabled: boolean;
};

export type ProofOption = {
  id: string;
  label: string;
  fee: number;
  extraDays: number;
  enabled: boolean;
};

export type CustomSizeBounds = {
  enabled: boolean;
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
};

export type ProductPrintSpec = {
  minQuantity: number;
  bleedInches: number;
  safetyInches: number;
  minDpi: number;
  acceptedFormats: string[];
  customSize: CustomSizeBounds;
  proofOptions: ProofOption[];
  colors: ColorOption[];
  sizes: SizeOption[];
  papers: PaperStockOption[];
  finishing: FinishingOption[];
  quantityTiers: QuantityTier[];
  turnarounds: TurnaroundOption[];
  updatedAt: string;
};

export type ProductDraft = {
  name: string;
  slug: string;
  sku: string;
  category: ProductCategory;
  description: string;
  imageUrl: string;
  isActive: boolean;
  specs: ProductPrintSpec;
};

export const printPresets = [
  { id: "blank", label: "Blank product", detail: "A full-color starting point you can trim down." },
  { id: "business-cards", label: "Business cards", detail: "3.5 × 2 in cards, 14 pt cover, color or black." },
  { id: "flyers", label: "Flyers & brochures", detail: "Letter and tabloid sheets with common folds." },
  { id: "ncr", label: "NCR carbonless forms", detail: "Spot-color multi-part forms on carbonless stock." },
  { id: "envelopes", label: "Envelopes", detail: "#10 envelopes in one or two spot colors." },
  { id: "postcards", label: "Postcards", detail: "4 × 6 and 5 × 7 cards on coated cover." },
  { id: "booklets", label: "Booklets / catalogs", detail: "Saddle-stitched booklets with color covers." },
] as const;

export type PrintPresetId = (typeof printPresets)[number]["id"];

export const acceptedFormatChoices = ["PDF/X-1a", "PDF", "AI", "EPS", "PSD", "TIFF"] as const;

const colorFactor: Record<string, number> = {
  "1-0-k": 0.45,
  "1-1-k": 0.62,
  "1-0-pms": 0.55,
  "1-1-pms": 0.75,
  "2-0": 0.7,
  "2-2": 0.95,
  "2-1": 0.85,
  "4-0": 0.82,
  "4-4": 1,
  "4-1": 0.9,
  "4-4-pms": 1.28,
};

export function isPrintPreset(value: string): value is PrintPresetId {
  return printPresets.some((preset) => preset.id === value);
}

export function slugifyName(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function presetCategory(id: PrintPresetId): ProductCategory {
  if (id === "flyers" || id === "ncr" || id === "postcards") {
    return "flyers";
  }
  if (id === "booklets") {
    return "booklets";
  }
  return "business_cards";
}

export function buildPreset(id: PrintPresetId): { name: string; description: string; specs: ProductPrintSpec } {
  const enabled = presetEnabled(id);
  const bases = presetBases(id);
  return {
    name: presetName(id),
    description: presetDescription(id),
    specs: {
      ...baseSpec(enabled.colors),
      sizes: applySizes(enabled.sizes, enabled.defaultSize),
      papers: applyPapers(enabled.papers, enabled.defaultPaper),
      finishing: applyFinishing(enabled.finishing),
      quantityTiers: buildTiers(bases),
      turnarounds: standardTurnarounds(id === "ncr" || id === "envelopes"),
    },
  };
}

export function specFromLegacy(options: ProductOptions, turnaroundDays: number): ProductPrintSpec {
  const specs = buildPreset("blank").specs;
  if (options.sizes?.length) {
    specs.sizes = specs.sizes.map((size) => ({ ...size, enabled: false, isDefault: false }));
    for (const choice of options.sizes) {
      const existing = specs.sizes.find((size) => size.id === choice.id || size.label === choice.label);
      if (existing) {
        existing.enabled = true;
        existing.priceModifier = money(choice.price_delta);
      } else {
        specs.sizes.push({
          id: choice.id,
          label: choice.label,
          widthInches: 0,
          heightInches: 0,
          priceModifier: money(choice.price_delta),
          isDefault: false,
          enabled: true,
        });
      }
    }
    const first = specs.sizes.find((size) => size.enabled);
    if (first) {
      first.isDefault = true;
    }
  }
  if (options.paper_stocks?.length) {
    specs.papers = specs.papers.map((paper) => ({ ...paper, enabled: false, isDefault: false }));
    for (const choice of options.paper_stocks) {
      const existing = specs.papers.find((paper) => paper.id === choice.id || paper.name === choice.label);
      if (existing) {
        existing.enabled = true;
      } else {
        specs.papers.push({
          id: choice.id,
          name: choice.label,
          weight: "",
          finish: "specialty",
          priceMultiplier: 1,
          isDefault: false,
          enabled: true,
        });
      }
    }
    const first = specs.papers.find((paper) => paper.enabled);
    if (first) {
      first.isDefault = true;
    }
  }
  if (options.finishes?.length) {
    for (const choice of options.finishes) {
      const existing = specs.finishing.find((item) => item.id === choice.id || item.name === choice.label);
      if (existing) {
        existing.enabled = true;
        existing.setupFee = money(choice.price_delta);
      } else {
        specs.finishing.push({
          id: choice.id,
          category: "coating",
          name: choice.label,
          setupFee: money(choice.price_delta),
          ratePerThousand: 0,
          enabled: true,
        });
      }
    }
  }
  if (options.quantities?.length) {
    specs.quantityTiers = options.quantities.map((tier) => ({
      quantity: tier.quantity,
      pricesByColorCode: Object.fromEntries(specs.colors.map((color) => [color.id, money(tier.price)])),
    }));
    specs.minQuantity = options.quantities[0]?.quantity ?? 1;
  }
  const standard = specs.turnarounds[0];
  if (standard) {
    standard.businessDaysMin = Math.max(0, turnaroundDays);
    standard.businessDaysMax = Math.max(standard.businessDaysMin, turnaroundDays);
  }
  return specs;
}

export function projectStorefront(specs: ProductPrintSpec): ProductOptions {
  const color = specs.colors.find((item) => item.enabled);
  return {
    sizes: specs.sizes
      .filter((size) => size.enabled)
      .map((size) => ({ id: size.id, label: size.label, price_delta: money(size.priceModifier) })),
    paper_stocks: specs.papers
      .filter((paper) => paper.enabled)
      .map((paper) => ({ id: paper.id, label: paper.name, price_delta: 0 })),
    finishes: specs.finishing
      .filter((item) => item.enabled && (item.category === "coating" || item.category === "folding"))
      .map((item) => ({ id: item.id, label: item.name, price_delta: 0 })),
    quantities: specs.quantityTiers.map((tier) => ({
      quantity: tier.quantity,
      price: money(color ? (tier.pricesByColorCode[color.id] ?? 0) : 0),
    })),
  };
}

export function catalogNumbers(specs: ProductPrintSpec) {
  const color = specs.colors.find((item) => item.enabled);
  const tiers = [...specs.quantityTiers].sort((a, b) => a.quantity - b.quantity);
  const low = tiers[0]?.quantity;
  const turnaround = specs.turnarounds.find((item) => item.enabled);
  return {
    basePrice: low && color ? money((tiers[0]?.pricesByColorCode[color.id] ?? 0) / low) : 0,
    turnaroundDays: turnaround?.businessDaysMax ?? 0,
  };
}

export function colorBadges(specs: ProductPrintSpec | undefined, legacy = false) {
  if (!specs) {
    return legacy ? ["Not configured"] : [];
  }
  const badges: string[] = [];
  if (specs.colors.some((color) => color.enabled && color.code.startsWith("1/"))) {
    badges.push("1-Color");
  }
  if (specs.colors.some((color) => color.enabled && color.code.startsWith("2/"))) {
    badges.push("2-Color");
  }
  if (specs.colors.some((color) => color.enabled && (color.code.startsWith("4/") || color.code.startsWith("4")))) {
    badges.push("Full Color (CMYK)");
  }
  return badges.length ? badges : ["No color"];
}

export function matchesColorFilter(specs: ProductPrintSpec | undefined, filter: string) {
  if (!filter) {
    return true;
  }
  if (!specs) {
    return false;
  }
  return specs.colors.some((color) => color.enabled && color.code.startsWith(`${filter}/`));
}

export function quantitySpan(specs: ProductPrintSpec | undefined, legacy?: { quantity: number }[]) {
  const quantities = specs?.quantityTiers.map((tier) => tier.quantity) ?? legacy?.map((tier) => tier.quantity) ?? [];
  if (!quantities.length) {
    return "No tiers";
  }
  const sorted = [...quantities].sort((a, b) => a - b);
  const low = sorted[0] ?? 0;
  const high = sorted[sorted.length - 1] ?? low;
  if (low === high) {
    return `${low.toLocaleString("en-US")} pcs`;
  }
  return `${low.toLocaleString("en-US")} – ${high.toLocaleString("en-US")} pcs`;
}

export type SpecQuote = {
  lines: { label: string; amount: number }[];
  total: number;
  days: number;
  note: string;
};

export function quoteSpec(
  specs: ProductPrintSpec,
  selection: {
    colorId: string;
    sizeId: string;
    paperId: string;
    finishingIds: string[];
    turnaroundId: string;
    proofId: string;
    quantity: number;
  },
): { ok: true; quote: SpecQuote } | { ok: false; message: string } {
  const color = specs.colors.find((item) => item.id === selection.colorId && item.enabled);
  const tier = specs.quantityTiers.find((item) => item.quantity === selection.quantity);
  if (!color || !tier) {
    return { ok: false, message: "Choose an enabled color and a quantity tier." };
  }
  const colorRun = money(tier.pricesByColorCode[color.id] ?? 0);
  const size = specs.sizes.find((item) => item.id === selection.sizeId && item.enabled);
  const paper = specs.papers.find((item) => item.id === selection.paperId && item.enabled);
  const turnaround = specs.turnarounds.find((item) => item.id === selection.turnaroundId && item.enabled);
  const proof = specs.proofOptions.find((item) => item.id === selection.proofId && item.enabled);
  const finishing = specs.finishing.filter((item) => item.enabled && selection.finishingIds.includes(item.id));
  const sizeAmount = money(size?.priceModifier ?? 0);
  const paperAmount = money(colorRun * ((paper?.priceMultiplier ?? 1) - 1));
  const finishAmount = money(
    finishing.reduce((sum, item) => sum + item.setupFee + (item.ratePerThousand * selection.quantity) / 1000, 0),
  );
  const turnAmount = money(
    !turnaround ? 0 : turnaround.feeType === "flat" ? turnaround.feeValue : (colorRun * turnaround.feeValue) / 100,
  );
  const proofAmount = money(proof?.fee ?? 0);
  const setup = money(color.setupFee);
  const lines = [
    { label: `${color.label} · ${selection.quantity.toLocaleString("en-US")}`, amount: colorRun },
    { label: "Plate / wash-up", amount: setup },
    { label: size?.label ?? "Size", amount: sizeAmount },
    { label: paper ? paper.name : "Paper", amount: paperAmount },
    { label: "Finishing", amount: finishAmount },
    { label: turnaround?.label ?? "Turnaround", amount: turnAmount },
    { label: proof?.label ?? "Proof", amount: proofAmount },
  ].filter((line) => line.amount !== 0 || line.label.startsWith(color.label));
  const total = money(colorRun + setup + sizeAmount + paperAmount + finishAmount + turnAmount + proofAmount);
  const days = (turnaround?.businessDaysMax ?? 0) + (proof?.extraDays ?? 0);
  const note =
    selection.quantity < specs.minQuantity
      ? `This is below the ${specs.minQuantity.toLocaleString("en-US")} minimum.`
      : "";
  return { ok: true, quote: { lines, total, days, note } };
}

export function validateDraft(draft: ProductDraft, skuTaken: boolean, slugTaken: boolean) {
  if (!draft.name.trim()) {
    return "Enter a product name.";
  }
  if (draft.name.trim().length > 120) {
    return "Keep the product name under 120 characters.";
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug)) {
    return "Use a lowercase slug with hyphens, such as standard-flyers.";
  }
  if (slugTaken) {
    return "That slug is already used.";
  }
  if (!draft.sku.trim()) {
    return "Enter a SKU.";
  }
  if (draft.sku.trim().length > 40) {
    return "Keep the SKU under 40 characters.";
  }
  if (skuTaken) {
    return "That SKU is already used.";
  }
  if (draft.description.length > 2000) {
    return "Keep the description under 2,000 characters.";
  }
  if (draft.imageUrl && !isHttpUrl(draft.imageUrl)) {
    return "Use an http or https image address, or leave it blank.";
  }
  const moneyError = nonNegativeSpec(draft.specs);
  if (moneyError) {
    return moneyError;
  }
  if (!draft.isActive) {
    return "";
  }
  if (!draft.specs.colors.some((color) => color.enabled)) {
    return "Turn on at least one color before showing this product.";
  }
  if (!draft.specs.sizes.some((size) => size.enabled)) {
    return "Turn on at least one size before showing this product.";
  }
  if (!draft.specs.papers.some((paper) => paper.enabled)) {
    return "Turn on at least one paper before showing this product.";
  }
  if (!draft.specs.turnarounds.some((item) => item.enabled)) {
    return "Turn on at least one turnaround before showing this product.";
  }
  if (!draft.specs.quantityTiers.length) {
    return "Add a quantity tier before showing this product.";
  }
  for (const tier of draft.specs.quantityTiers) {
    for (const color of draft.specs.colors) {
      if (color.enabled && !Number.isFinite(tier.pricesByColorCode[color.id])) {
        return `Enter a ${color.code} price for ${tier.quantity.toLocaleString("en-US")}.`;
      }
    }
  }
  const smallest = Math.min(...draft.specs.quantityTiers.map((tier) => tier.quantity));
  if (draft.specs.minQuantity > smallest) {
    return "The minimum quantity cannot be higher than the smallest tier.";
  }
  return "";
}

export function parseDraft(value: unknown): ProductDraft | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as Record<string, unknown>;
  const category = typeof record.category === "string" ? record.category : "";
  if (!isCategory(category)) {
    return null;
  }
  const specs = parseSpec(record.specs);
  if (!specs) {
    return null;
  }
  return {
    name: clip(record.name, 120),
    slug: clip(record.slug, 80).toLowerCase(),
    sku: clip(record.sku, 40).toUpperCase(),
    category,
    description: clip(record.description, 2000),
    imageUrl: clip(record.imageUrl, 500),
    isActive: record.isActive === true,
    specs,
  };
}

export function parseStoredSpec(value: unknown): ProductPrintSpec | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  return parseSpec(record.print) ?? undefined;
}

function parseSpec(value: unknown): ProductPrintSpec | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  return {
    minQuantity: whole(record.minQuantity, 1, 1_000_000),
    bleedInches: nonNegative(record.bleedInches, 0.125),
    safetyInches: nonNegative(record.safetyInches, 0.125),
    minDpi: whole(record.minDpi, 300, 2400),
    acceptedFormats: stringList(record.acceptedFormats, acceptedFormatChoices),
    customSize: parseBounds(record.customSize),
    proofOptions: mergeProofs(record.proofOptions),
    colors: mergeColors(record.colors),
    sizes: mergeSizes(record.sizes),
    papers: mergePapers(record.papers),
    finishing: mergeFinishing(record.finishing),
    quantityTiers: parseTiers(record.quantityTiers),
    turnarounds: mergeTurnarounds(record.turnarounds),
    updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : "",
  };
}

function nonNegativeSpec(specs: ProductPrintSpec) {
  if (specs.minQuantity < 1 || specs.minDpi < 72) {
    return "Use a minimum quantity of at least 1 and at least 72 DPI.";
  }
  if (specs.customSize.enabled) {
    const bounds = specs.customSize;
    if (bounds.minWidth <= 0 || bounds.minHeight <= 0 || bounds.minWidth > bounds.maxWidth || bounds.minHeight > bounds.maxHeight) {
      return "Custom size bounds need a positive minimum below the maximum.";
    }
  }
  for (const color of specs.colors) {
    if (color.setupFee < 0) {
      return "Color setup fees cannot be negative.";
    }
  }
  for (const size of specs.sizes) {
    if (size.priceModifier < 0 || size.widthInches < 0 || size.heightInches < 0) {
      return "Size prices and dimensions cannot be negative.";
    }
  }
  for (const paper of specs.papers) {
    if (paper.priceMultiplier < 0) {
      return "Paper multipliers cannot be negative.";
    }
  }
  for (const item of specs.finishing) {
    if (item.setupFee < 0 || item.ratePerThousand < 0) {
      return "Finishing fees cannot be negative.";
    }
  }
  for (const tier of specs.quantityTiers) {
    if (tier.quantity < 1) {
      return "Quantity tiers start at 1.";
    }
    if (Object.values(tier.pricesByColorCode).some((price) => price < 0)) {
      return "Tier prices cannot be negative.";
    }
  }
  for (const item of specs.turnarounds) {
    if (item.feeValue < 0 || item.businessDaysMin < 0 || item.businessDaysMax < item.businessDaysMin) {
      return "Check the turnaround days and fees.";
    }
  }
  return "";
}

function colorCatalog(): ColorOption[] {
  const rows: [string, ColorCode, string, ColorOption["inkType"], boolean][] = [
    ["1-0-k", "1/0", "1/0 Black front", "black", false],
    ["1-1-k", "1/1", "1/1 Black both sides", "black", false],
    ["1-0-pms", "1/0", "1/0 PMS front", "pms", true],
    ["1-1-pms", "1/1", "1/1 PMS both sides", "pms", true],
    ["2-0", "2/0", "2/0 Two colors front", "pms", true],
    ["2-2", "2/2", "2/2 Two colors both sides", "pms", true],
    ["2-1", "2/1", "2/1 Two front, one back", "pms", true],
    ["4-0", "4/0", "4/0 CMYK front", "cmyk", false],
    ["4-4", "4/4", "4/4 CMYK both sides", "cmyk", false],
    ["4-1", "4/1", "4/1 CMYK front, black back", "cmyk", false],
    ["4-4-pms", "4/4+1PMS", "4/4 + 1 PMS", "cmyk_pms", true],
  ];
  return rows.map(([id, code, label, inkType, requiresPmsInput]) => ({
    id,
    code,
    label,
    inkType,
    requiresPmsInput,
    setupFee: inkType === "black" || inkType === "cmyk" ? 0 : 45,
    enabled: false,
  }));
}

function sizeCatalog(): SizeOption[] {
  const rows: [string, string, number, number][] = [
    ["size-3-5x2", "3.5 × 2 in", 3.5, 2],
    ["size-4x6", "4 × 6 in", 4, 6],
    ["size-5x7", "5 × 7 in", 5, 7],
    ["size-8-5x11", "8.5 × 11 in", 8.5, 11],
    ["size-8-5x14", "8.5 × 14 in", 8.5, 14],
    ["size-11x17", "11 × 17 in", 11, 17],
    ["size-10-env", "#10 envelope 4.125 × 9.5 in", 4.125, 9.5],
  ];
  return rows.map(([id, label, widthInches, heightInches]) => ({
    id,
    label,
    widthInches,
    heightInches,
    priceModifier: 0,
    isDefault: false,
    enabled: false,
  }));
}

function paperCatalog(): PaperStockOption[] {
  const rows: [string, string, string, PaperStockOption["finish"]][] = [
    ["paper-70-text", "70 lb uncoated text", "70 lb", "uncoated"],
    ["paper-80-text", "80 lb uncoated text", "80 lb", "uncoated"],
    ["paper-100-cover-u", "100 lb uncoated cover", "100 lb", "uncoated"],
    ["paper-24-bond", "24 lb writing / bond", "24 lb", "uncoated"],
    ["paper-80-gloss-text", "80 lb gloss text", "80 lb", "gloss"],
    ["paper-100-gloss-text", "100 lb gloss text", "100 lb", "gloss"],
    ["paper-100-gloss-cover", "100 lb gloss cover", "100 lb", "gloss"],
    ["paper-12pt", "12 pt C1S / C2S", "12 pt", "gloss"],
    ["paper-14pt", "14 pt C2S", "14 pt", "silk"],
    ["paper-16pt", "16 pt C2S", "16 pt", "gloss"],
    ["paper-80-silk-text", "80 lb matte / silk text", "80 lb", "silk"],
    ["paper-100-silk-text", "100 lb matte / silk text", "100 lb", "silk"],
    ["paper-14pt-silk", "14 pt silk / matte cover", "14 pt", "matte"],
    ["paper-ncr-2", "2-part NCR (white / canary)", "2-part", "ncr"],
    ["paper-ncr-3", "3-part NCR (white / canary / pink)", "3-part", "ncr"],
    ["paper-ncr-4", "4-part NCR", "4-part", "ncr"],
    ["paper-linen", "Linen / laid text", "70 lb", "specialty"],
  ];
  return rows.map(([id, name, weight, finish]) => ({
    id,
    name,
    weight,
    finish,
    priceMultiplier: 1,
    isDefault: false,
    enabled: false,
  }));
}

function finishingCatalog(): FinishingOption[] {
  const rows: [string, FinishingOption["category"], string, number, number][] = [
    ["coat-none", "coating", "No coating", 0, 0],
    ["coat-aq-gloss", "coating", "Aqueous gloss", 25, 15],
    ["coat-aq-matte", "coating", "Aqueous matte", 25, 15],
    ["coat-aq-satin", "coating", "Aqueous satin", 25, 15],
    ["coat-uv", "coating", "UV coating, front", 60, 40],
    ["coat-uv-both", "coating", "UV coating, both sides", 90, 55],
    ["coat-soft", "coating", "Soft-touch / velvet laminate", 75, 80],
    ["coat-matte-lam", "coating", "Matte laminate", 50, 45],
    ["coat-gloss-lam", "coating", "Gloss laminate", 50, 45],
    ["fold-flat", "folding", "Flat (no fold)", 0, 0],
    ["fold-half", "folding", "Half-fold", 20, 12],
    ["fold-tri", "folding", "Tri-fold (letter fold)", 25, 15],
    ["fold-z", "folding", "Z-fold", 25, 15],
    ["fold-gate", "folding", "Gate fold", 40, 22],
    ["fold-accordion", "folding", "Accordion fold", 40, 22],
    ["bind-score", "bindery", "Scoring / creasing", 20, 10],
    ["bind-perf", "bindery", "Perforation", 25, 12],
    ["bind-drill", "bindery", "Hole drilling", 20, 8],
    ["bind-number", "bindery", "Numbering", 35, 18],
    ["bind-pad-50", "bindery", "Padding, pads of 50", 30, 20],
    ["bind-round", "bindery", "Corner rounding", 15, 8],
    ["bind-saddle", "bindery", "Saddle-stitched", 40, 25],
    ["bind-perfect", "bindery", "Perfect bound", 80, 60],
    ["bind-coil", "bindery", "Coil / Wire-O", 70, 55],
    ["pack-shrink", "packaging", "Shrink wrapping / bundling", 15, 10],
  ];
  return rows.map(([id, category, name, setupFee, ratePerThousand]) => ({
    id,
    category,
    name,
    setupFee,
    ratePerThousand,
    enabled: false,
  }));
}

function proofCatalog(): ProofOption[] {
  return [
    { id: "proof-pdf", label: "Free digital PDF proof", fee: 0, extraDays: 0, enabled: true },
    { id: "proof-hard", label: "Hardcopy press proof", fee: 65, extraDays: 2, enabled: false },
    { id: "proof-none", label: "No proof (print ready)", fee: 0, extraDays: 0, enabled: true },
  ];
}

function standardTurnarounds(spot: boolean): TurnaroundOption[] {
  return [
    { id: "turn-standard", label: "Standard production", businessDaysMin: spot ? 5 : 5, businessDaysMax: spot ? 7 : 7, feeType: "flat", feeValue: 0, enabled: true },
    { id: "turn-rush", label: "Expedited / rush", businessDaysMin: 3, businessDaysMax: 4, feeType: "percent", feeValue: 25, enabled: true },
    { id: "turn-next", label: "Next-day / priority offset", businessDaysMin: 1, businessDaysMax: 2, feeType: "percent", feeValue: 50, enabled: false },
  ];
}

function baseSpec(colorIds: string[]): ProductPrintSpec {
  return {
    minQuantity: 250,
    bleedInches: 0.125,
    safetyInches: 0.125,
    minDpi: 300,
    acceptedFormats: ["PDF/X-1a", "AI", "EPS", "TIFF"],
    customSize: { enabled: false, minWidth: 2, maxWidth: 17, minHeight: 2, maxHeight: 22 },
    proofOptions: proofCatalog(),
    colors: colorCatalog().map((color) => ({ ...color, enabled: colorIds.includes(color.id) })),
    sizes: sizeCatalog(),
    papers: paperCatalog(),
    finishing: finishingCatalog(),
    quantityTiers: [],
    turnarounds: standardTurnarounds(false),
    updatedAt: "",
  };
}

function presetEnabled(id: PrintPresetId) {
  if (id === "business-cards") {
    return { colors: ["4-4", "4-0", "1-0-k", "1-1-k"], sizes: ["size-3-5x2"], defaultSize: "size-3-5x2", papers: ["paper-14pt", "paper-16pt", "paper-100-cover-u"], defaultPaper: "paper-14pt", finishing: ["coat-none", "coat-aq-matte", "coat-matte-lam", "coat-soft", "fold-flat", "bind-round"] };
  }
  if (id === "flyers") {
    return { colors: ["4-4", "4-0", "4-1"], sizes: ["size-8-5x11", "size-11x17", "size-8-5x14"], defaultSize: "size-8-5x11", papers: ["paper-100-gloss-text", "paper-80-gloss-text", "paper-100-silk-text"], defaultPaper: "paper-100-gloss-text", finishing: ["coat-none", "coat-aq-gloss", "coat-aq-matte", "fold-flat", "fold-half", "fold-tri", "fold-z"] };
  }
  if (id === "ncr") {
    return { colors: ["1-0-k", "1-1-k", "2-0", "2-1"], sizes: ["size-8-5x11", "size-8-5x14"], defaultSize: "size-8-5x11", papers: ["paper-ncr-2", "paper-ncr-3", "paper-ncr-4"], defaultPaper: "paper-ncr-3", finishing: ["fold-flat", "bind-number", "bind-perf", "bind-pad-50"] };
  }
  if (id === "envelopes") {
    return { colors: ["1-0-k", "1-0-pms", "2-0"], sizes: ["size-10-env"], defaultSize: "size-10-env", papers: ["paper-24-bond", "paper-linen"], defaultPaper: "paper-24-bond", finishing: ["fold-flat"] };
  }
  if (id === "postcards") {
    return { colors: ["4-4", "4-0"], sizes: ["size-4x6", "size-5x7"], defaultSize: "size-4x6", papers: ["paper-14pt", "paper-16pt", "paper-100-gloss-cover"], defaultPaper: "paper-14pt", finishing: ["coat-none", "coat-aq-gloss", "coat-uv"] };
  }
  if (id === "booklets") {
    return { colors: ["4-4", "4-1"], sizes: ["size-8-5x11", "size-11x17"], defaultSize: "size-8-5x11", papers: ["paper-100-gloss-text", "paper-80-silk-text", "paper-100-gloss-cover"], defaultPaper: "paper-100-gloss-text", finishing: ["coat-none", "coat-aq-gloss", "fold-flat", "bind-saddle", "bind-perfect"] };
  }
  return { colors: ["4-4", "4-0"], sizes: ["size-8-5x11"], defaultSize: "size-8-5x11", papers: ["paper-100-gloss-text"], defaultPaper: "paper-100-gloss-text", finishing: ["coat-none", "fold-flat"] };
}

function presetBases(id: PrintPresetId) {
  if (id === "business-cards") {
    return [250, 500, 1000, 2500, 5000].map((quantity, index) => ({ quantity, base: [95, 125, 175, 310, 480][index] ?? 95 }));
  }
  if (id === "ncr" || id === "envelopes") {
    return [250, 500, 1000, 2500, 5000].map((quantity, index) => ({ quantity, base: [140, 190, 280, 520, 860][index] ?? 140 }));
  }
  if (id === "booklets") {
    return [100, 250, 500, 1000].map((quantity, index) => ({ quantity, base: [320, 540, 860, 1400][index] ?? 320 }));
  }
  return [250, 500, 1000, 2500, 5000, 10000].map((quantity, index) => ({ quantity, base: [180, 240, 340, 620, 980, 1600][index] ?? 180 }));
}

function presetName(id: PrintPresetId) {
  if (id === "blank") {
    return "";
  }
  return printPresets.find((preset) => preset.id === id)?.label ?? "";
}

function presetDescription(id: PrintPresetId) {
  if (id === "business-cards") {
    return "Standard cards on 14 pt cover. Full color or black ink, with laminate as an option.";
  }
  if (id === "flyers") {
    return "Color sheets and folded brochures on gloss or silk text.";
  }
  if (id === "ncr") {
    return "Carbonless forms in one or two spot colors, numbered or padded on request.";
  }
  if (id === "envelopes") {
    return "#10 envelopes printed in black or PMS on writing stock.";
  }
  if (id === "postcards") {
    return "Full-color postcards on coated cover.";
  }
  if (id === "booklets") {
    return "Saddle-stitched booklets with a color cover and text pages.";
  }
  return "";
}

function buildTiers(bases: { quantity: number; base: number }[]): QuantityTier[] {
  const colors = colorCatalog();
  return bases.map((tier) => ({
    quantity: tier.quantity,
    pricesByColorCode: Object.fromEntries(
      colors.map((color) => [color.id, money(tier.base * (colorFactor[color.id] ?? 1))]),
    ),
  }));
}

function applySizes(ids: string[], defaultId: string) {
  return sizeCatalog().map((size) => ({
    ...size,
    enabled: ids.includes(size.id),
    isDefault: size.id === defaultId,
    priceModifier: size.id === "size-11x17" ? 40 : size.id === "size-8-5x14" ? 15 : 0,
  }));
}

function applyPapers(ids: string[], defaultId: string) {
  return paperCatalog().map((paper) => ({
    ...paper,
    enabled: ids.includes(paper.id),
    isDefault: paper.id === defaultId,
    priceMultiplier: paper.id === defaultId ? 1 : paper.finish === "specialty" || paper.finish === "ncr" ? 1.15 : 1.08,
  }));
}

function applyFinishing(ids: string[]) {
  return finishingCatalog().map((item) => ({ ...item, enabled: ids.includes(item.id) }));
}

function mergeColors(value: unknown): ColorOption[] {
  const saved = arrayOf(value);
  return colorCatalog().map((color) => {
    const row = saved.find((item) => item.id === color.id);
    if (!row) {
      return color;
    }
    return {
      ...color,
      setupFee: nonNegative(row.setupFee, color.setupFee),
      requiresPmsInput: typeof row.requiresPmsInput === "boolean" ? row.requiresPmsInput : color.requiresPmsInput,
      enabled: row.enabled === true,
    };
  });
}

function mergeSizes(value: unknown) {
  const saved = arrayOf(value).slice(0, 40);
  const catalog = sizeCatalog();
  const merged = catalog.map((size) => overlaySize(size, saved.find((item) => item.id === size.id)));
  const extras = saved
    .filter((item) => !catalog.some((size) => size.id === item.id))
    .map((item) => overlaySize({ id: clip(item.id, 60) || "custom-size", label: "Custom size", widthInches: 0, heightInches: 0, priceModifier: 0, isDefault: false, enabled: false }, item));
  return oneDefault([...merged, ...extras]);
}

function overlaySize(base: SizeOption, row: Record<string, unknown> | undefined): SizeOption {
  if (!row) {
    return base;
  }
  return {
    ...base,
    label: clip(row.label, 80) || base.label,
    widthInches: nonNegative(row.widthInches, base.widthInches),
    heightInches: nonNegative(row.heightInches, base.heightInches),
    priceModifier: nonNegative(row.priceModifier, base.priceModifier),
    isDefault: row.isDefault === true,
    enabled: row.enabled === true,
  };
}

function mergePapers(value: unknown) {
  const saved = arrayOf(value);
  const papers = paperCatalog().map((paper) => {
    const row = saved.find((item) => item.id === paper.id);
    if (!row) {
      return paper;
    }
    return {
      ...paper,
      priceMultiplier: nonNegative(row.priceMultiplier, 1),
      isDefault: row.isDefault === true,
      enabled: row.enabled === true,
    };
  });
  const extras = saved
    .filter((item) => !papers.some((paper) => paper.id === item.id))
    .slice(0, 12)
    .map((item) => ({
      id: clip(item.id, 60) || "custom-paper",
      name: clip(item.name, 80) || "Custom stock",
      weight: clip(item.weight, 40),
      finish: paperFinish(item.finish),
      priceMultiplier: nonNegative(item.priceMultiplier, 1),
      isDefault: item.isDefault === true,
      enabled: item.enabled === true,
    }));
  return oneDefault([...papers, ...extras]);
}

function mergeFinishing(value: unknown) {
  const saved = arrayOf(value);
  const catalog = finishingCatalog();
  const merged = catalog.map((item) => {
    const row = saved.find((entry) => entry.id === item.id);
    if (!row) {
      return item;
    }
    return {
      ...item,
      setupFee: nonNegative(row.setupFee, item.setupFee),
      ratePerThousand: nonNegative(row.ratePerThousand, item.ratePerThousand),
      enabled: row.enabled === true,
    };
  });
  return merged;
}

function mergeTurnarounds(value: unknown) {
  const saved = arrayOf(value);
  const defaults = standardTurnarounds(false);
  const merged = defaults.map((item) => {
    const row = saved.find((entry) => entry.id === item.id);
    if (!row) {
      return item;
    }
    const min = whole(row.businessDaysMin, item.businessDaysMin, 60);
    const max = Math.max(min, whole(row.businessDaysMax, item.businessDaysMax, 60));
    return {
      ...item,
      label: clip(row.label, 80) || item.label,
      businessDaysMin: min,
      businessDaysMax: max,
      feeType: row.feeType === "percent" ? "percent" : "flat",
      feeValue: nonNegative(row.feeValue, 0),
      enabled: row.enabled === true,
    } satisfies TurnaroundOption;
  });
  return merged.some((item) => item.enabled) ? merged : defaults;
}

function mergeProofs(value: unknown) {
  const saved = arrayOf(value);
  return proofCatalog().map((proof) => {
    const row = saved.find((item) => item.id === proof.id);
    if (!row) {
      return proof;
    }
    return {
      ...proof,
      fee: nonNegative(row.fee, proof.fee),
      extraDays: whole(row.extraDays, proof.extraDays, 30),
      enabled: row.enabled === true,
    };
  });
}

function parseTiers(value: unknown): QuantityTier[] {
  const colors = colorCatalog().map((color) => color.id);
  const tiers = arrayOf(value)
    .slice(0, 24)
    .map((row) => {
      const quantity = whole(row.quantity, 0, 1_000_000);
      const prices = row.pricesByColorCode;
      const pricesByColorCode: Record<string, number> = {};
      if (prices && typeof prices === "object" && !Array.isArray(prices)) {
        for (const id of colors) {
          pricesByColorCode[id] = nonNegative((prices as Record<string, unknown>)[id], 0);
        }
      }
      return { quantity, pricesByColorCode };
    })
    .filter((tier) => tier.quantity > 0);
  const seen = new Set<number>();
  return tiers.filter((tier) => {
    if (seen.has(tier.quantity)) {
      return false;
    }
    seen.add(tier.quantity);
    return true;
  });
}

function parseBounds(value: unknown): CustomSizeBounds {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    enabled: record.enabled === true,
    minWidth: nonNegative(record.minWidth, 2),
    maxWidth: nonNegative(record.maxWidth, 17),
    minHeight: nonNegative(record.minHeight, 2),
    maxHeight: nonNegative(record.maxHeight, 22),
  };
}

function oneDefault<T extends { isDefault: boolean; enabled: boolean }>(items: T[]) {
  const chosen = items.findIndex((item) => item.enabled && item.isDefault);
  const fallback = items.findIndex((item) => item.enabled);
  const keep = chosen >= 0 ? chosen : fallback;
  return items.map((item, index) => ({ ...item, isDefault: index === keep }));
}

function arrayOf(value: unknown) {
  if (!Array.isArray(value)) {
    return [] as Record<string, unknown>[];
  }
  return value.filter((item) => item && typeof item === "object") as Record<string, unknown>[];
}

function paperFinish(value: unknown): PaperStockOption["finish"] {
  if (value === "uncoated" || value === "gloss" || value === "matte" || value === "silk" || value === "ncr" || value === "specialty") {
    return value;
  }
  return "specialty";
}

function stringList(value: unknown, allowed: readonly string[]) {
  if (!Array.isArray(value)) {
    return ["PDF/X-1a"];
  }
  const picked = value.filter((item): item is string => typeof item === "string" && allowed.includes(item));
  return picked.length ? picked : ["PDF/X-1a"];
}

function isCategory(value: string): value is ProductCategory {
  return value === "business_cards" || value === "flyers" || value === "banners" || value === "apparel" || value === "booklets";
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function clip(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function nonNegative(value: unknown, fallback: number) {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) {
    return fallback;
  }
  return money(amount);
}

function whole(value: unknown, fallback: number, max: number) {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) {
    return fallback;
  }
  return Math.min(max, Math.max(0, Math.floor(amount)));
}

function money(value: number) {
  return Math.round(value * 100) / 100;
}
