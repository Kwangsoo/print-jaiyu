export type ProductCategory =
  | "business_cards"
  | "flyers"
  | "banners"
  | "apparel"
  | "booklets";

export type OrderStatus =
  | "received"
  | "file_check"
  | "in_production"
  | "quality_check"
  | "ready_or_shipped"
  | "completed"
  | "cancelled";

export const productCategoryLabels: Record<ProductCategory, string> = {
  business_cards: "Business cards",
  flyers: "Flyers",
  banners: "Banners",
  apparel: "Apparel",
  booklets: "Booklets",
};

export const orderStatusLabels: Record<OrderStatus, string> = {
  received: "Received",
  file_check: "File check",
  in_production: "In production",
  quality_check: "Quality check",
  ready_or_shipped: "Ready or shipped",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const orderStatusSequence: OrderStatus[] = [
  "received",
  "file_check",
  "in_production",
  "quality_check",
  "ready_or_shipped",
  "completed",
];

export function isOrderStatus(value: string): value is OrderStatus {
  return value in orderStatusLabels;
}

/** A priced choice stored in products.options_json. */
export type ProductOptionChoice = {
  id: string;
  label: string;
  /** Added to base_price. Zero when the choice is included. */
  price_delta: number;
};

/** A quantity break stored in products.options_json. */
export type ProductQuantityOption = {
  quantity: number;
  /** Price for this quantity, including the selected options when quoted that way. */
  price: number;
};

/**
 * Catalog options for one product.
 * An empty object is valid and means the product has no selectable options yet.
 * `print` is the offset specification edited in /admin/products. The lists above
 * stay in sync with it so the storefront can keep offering size, stock, and finish.
 */
export type ProductOptions = {
  sku?: string;
  createdAt?: string;
  paper_stocks?: ProductOptionChoice[];
  sizes?: ProductOptionChoice[];
  finishes?: ProductOptionChoice[];
  quantities?: ProductQuantityOption[];
  print?: import("@/lib/print-spec").ProductPrintSpec;
};

/** Choice ids saved on an order. Quantity lives in orders.quantity. */
export type SelectedProductOptions = {
  paper_stock_id?: string;
  size_id?: string;
  finish_id?: string;
};

export type Product = {
  id: string;
  name: string;
  slug: string;
  category: ProductCategory;
  description: string;
  /** Decimal dollars, serialized as a string by Postgres numeric. */
  base_price: string;
  turnaround_days: number;
  options_json: ProductOptions;
  image_url: string | null;
  is_active: boolean;
};

export type ProductInsert = {
  id?: string;
  name: string;
  slug: string;
  category: ProductCategory;
  description?: string;
  base_price: number | string;
  turnaround_days: number;
  options_json?: ProductOptions;
  image_url?: string | null;
  is_active?: boolean;
};

export type ProductUpdate = Partial<ProductInsert>;

export type Order = {
  id: string;
  /** Human-readable tracking id, for example JY-2026-0001. */
  order_code: string;
  customer_name: string;
  customer_email: string;
  /** Set when a signed-in customer places the order. Null for guest checkout. */
  customer_user_id: string | null;
  customer_phone: string | null;
  product_id: string;
  selected_options_json: SelectedProductOptions;
  quantity: number;
  /** Decimal dollars, serialized as a string by Postgres numeric. */
  total_price: string;
  /**
   * Object paths inside the private artwork bucket.
   * One path, or a JSON array when the order has several files.
   * Example: ["orders/3f1c.../01-card-front.pdf"]
   */
  artwork_url: string | null;
  notes: string | null;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
};

export type OrderInsert = {
  id?: string;
  /** Omit to let the database assign the next JY-YYYY-NNNN code. */
  order_code?: string;
  customer_name: string;
  customer_email: string;
  customer_user_id?: string | null;
  customer_phone?: string | null;
  product_id: string;
  selected_options_json?: SelectedProductOptions;
  quantity: number;
  total_price: number | string;
  artwork_url?: string | null;
  notes?: string | null;
  status?: OrderStatus;
  created_at?: string;
  updated_at?: string;
};

export type OrderUpdate = Partial<OrderInsert>;

export type OrderStatusHistory = {
  id: string;
  order_id: string;
  status: OrderStatus;
  note: string | null;
  changed_at: string;
};

export type OrderStatusHistoryInsert = {
  id?: string;
  order_id: string;
  status: OrderStatus;
  note?: string | null;
  changed_at?: string;
};

/** Private Supabase Storage bucket for customer print files. */
export const ARTWORK_BUCKET = "artwork";

/** 50 MB. Matches storage.buckets.file_size_limit in supabase/schema.sql. */
export const ARTWORK_MAX_BYTES = 52_428_800;

export const ARTWORK_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/postscript",
  "application/illustrator",
  "application/vnd.adobe.illustrator",
  "image/x-eps",
  "application/eps",
] as const;

export type ArtworkMimeType = (typeof ARTWORK_MIME_TYPES)[number];

export const ARTWORK_EXTENSIONS = ["pdf", "png", "jpg", "jpeg", "ai", "eps"] as const;

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ShopSettingsRow = {
  id: string;
  config: Json;
  updated_at: string;
  updated_by: string;
};

export type Database = {
  public: {
    Tables: {
      products: {
        Row: Product;
        Insert: ProductInsert;
        Update: ProductUpdate;
        Relationships: [
          {
            foreignKeyName: "orders_product_id_fkey";
            columns: ["id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["product_id"];
          },
        ];
      };
      orders: {
        Row: Order;
        Insert: OrderInsert;
        Update: OrderUpdate;
        Relationships: [
          {
            foreignKeyName: "orders_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      order_status_history: {
        Row: OrderStatusHistory;
        Insert: OrderStatusHistoryInsert;
        Update: Partial<OrderStatusHistoryInsert>;
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_settings: {
        Row: ShopSettingsRow;
        Insert: {
          id: string;
          config: Json;
          updated_at?: string;
          updated_by?: string;
        };
        Update: {
          config?: Json;
          updated_at?: string;
          updated_by?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      product_category: ProductCategory;
      order_status: OrderStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
