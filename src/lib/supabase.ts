import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { STORE_CONFIG } from "../config/storeConfig";
import {
  CategoryId,
  Order,
  Product,
  ProductReview,
  ProductSpecs,
  ProductVariant,
  StoreBanner,
} from "../types/store";

const VALID_CATEGORIES = new Set<CategoryId>([
  "Home Appliances",
  "Kitchen Appliances",
  "Fashion",
  "Health & Body Care",
  "Study & Stationery",
  "Kids Toys & Appliances",
]);

function isConfiguredValue(val: string | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (
    trimmed.includes("your-project-id") ||
    trimmed.includes("your-supabase") ||
    trimmed.startsWith("MY_")
  ) {
    return false;
  }
  return true;
}

const clientSupabaseUrl = import.meta.env.VITE_SUPABASE_URL as
  | string
  | undefined;
const clientSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as
  | string
  | undefined;
const configuredStoreId = import.meta.env.VITE_STORE_ID as string | undefined;

export const supabase: SupabaseClient | null =
  isConfiguredValue(clientSupabaseUrl) &&
  isConfiguredValue(clientSupabaseAnonKey)
    ? createClient(clientSupabaseUrl.trim(), clientSupabaseAnonKey.trim())
    : null;

function parseJsonIfString<T>(value: unknown, fallback: T): T {
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return (value as T) ?? fallback;
}

function normalizeImages(row: Record<string, unknown>): string[] {
  const rawImages = parseJsonIfString<unknown>(row.images, null);
  if (Array.isArray(rawImages)) {
    return rawImages
      .filter((img): img is string => typeof img === "string" && img.trim().length > 0)
      .map((img) => img.trim());
  }
  const single =
    (typeof row.image_url === "string" && row.image_url.trim()) ||
    (typeof row.image === "string" && row.image.trim()) ||
    (typeof row.thumbnail === "string" && row.thumbnail.trim()) ||
    "";
  return single ? [single] : [];
}

function normalizeCategory(raw: unknown): CategoryId {
  if (typeof raw === "string" && VALID_CATEGORIES.has(raw as CategoryId)) {
    return raw as CategoryId;
  }
  return (typeof raw === "string" && raw.trim()
    ? raw.trim()
    : "Home Appliances") as CategoryId;
}

function normalizeVariants(row: Record<string, unknown>, fallbackPrice: number, fallbackStock: number): ProductVariant[] {
  const parsed = parseJsonIfString<unknown>(row.variants, []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === "object"))
    .map((v, idx) => ({
      id: String(v.id ?? `var-${idx + 1}`),
      label: String(v.label ?? v.name ?? `Option ${idx + 1}`),
      color: typeof v.color === "string" ? v.color : undefined,
      size: typeof v.size === "string" ? v.size : undefined,
      price: Number.isFinite(Number(v.price)) ? Number(v.price) : fallbackPrice,
      stock: Number.isFinite(Number(v.stock)) ? Number(v.stock) : fallbackStock,
    }));
}

function normalizeReviews(row: Record<string, unknown>): ProductReview[] {
  const parsed = parseJsonIfString<unknown>(row.reviews, []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
    .map((r, idx) => ({
      id: String(r.id ?? `rev-${idx + 1}`),
      author: String(r.author ?? r.customer_name ?? "Customer"),
      location: String(r.location ?? ""),
      rating: Number.isFinite(Number(r.rating)) ? Number(r.rating) : 5,
      date: String(r.date ?? r.created_at ?? ""),
      verified: Boolean(r.verified ?? true),
      variant: typeof r.variant === "string" ? r.variant : undefined,
      comment: String(r.comment ?? r.body ?? ""),
      photos: Array.isArray(r.photos)
        ? r.photos.filter((p): p is string => typeof p === "string")
        : [],
      videos: Array.isArray(r.videos) ? (r.videos as ProductReview["videos"]) : undefined,
      seller_reply:
        typeof r.seller_reply === "string" ? r.seller_reply : undefined,
      seller_reply_date:
        typeof r.seller_reply_date === "string"
          ? r.seller_reply_date
          : undefined,
    }));
}

function normalizeSpecs(row: Record<string, unknown>): ProductSpecs {
  const parsed = parseJsonIfString<unknown>(row.specs, {});
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }
  const specs: ProductSpecs = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v === "string") {
      specs[k] = v;
    } else if (Array.isArray(v)) {
      specs[k] = v.map(String);
    } else if (v !== null && v !== undefined) {
      specs[k] = String(v);
    }
  }
  return specs;
}

/**
 * Normalizes a Supabase products table row into the Customer Panel Product model.
 * Internal merchant fields (buying_price, min_price) are strictly zeroed out.
 */
export function normalizeSupabaseProduct(row: Record<string, unknown>): Product {
  const name = String(row.name ?? row.title ?? "").trim();
  const sellingPrice = Number(row.selling_price ?? row.price ?? 0) || 0;
  const compareAtPrice =
    Number(
      row.compare_at_price ??
        row.original_price ??
        row.regular_price ??
        sellingPrice
    ) || sellingPrice;
  const stock = Number(row.stock ?? row.stock_quantity ?? row.quantity ?? 0) || 0;
  const reviews = normalizeReviews(row);
  const reviewCount =
    Number(row.review_count ?? reviews.length) || reviews.length;
  const rating = Number(row.rating ?? 0) || 0;
  const slug =
    typeof row.slug === "string" && row.slug.trim()
      ? row.slug.trim()
      : name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || String(row.id ?? "");

  return {
    id: String(row.id ?? ""),
    store_id: String(row.store_id ?? STORE_CONFIG.store_id),
    name,
    slug,
    category: normalizeCategory(row.category),
    selling_price: sellingPrice,
    compare_at_price: compareAtPrice,
    buying_price: 0,
    min_price: 0,
    stock,
    sold_count: Number(row.sold_count ?? row.sales_count ?? 0) || 0,
    rating,
    review_count: reviewCount,
    images: normalizeImages(row),
    visualKey: typeof row.visual_key === "string" ? row.visual_key : undefined,
    fb_video_url:
      typeof row.fb_video_url === "string"
        ? row.fb_video_url
        : typeof row.video_url === "string"
        ? row.video_url
        : undefined,
    video_duration:
      typeof row.video_duration === "string" ? row.video_duration : undefined,
    video_highlights: Array.isArray(row.video_highlights)
      ? row.video_highlights.map(String)
      : undefined,
    description: String(row.description ?? ""),
    specs: normalizeSpecs(row),
    variants: normalizeVariants(row, sellingPrice, stock),
    reviews,
  };
}

export function normalizeSupabaseBanner(row: Record<string, unknown>): StoreBanner {
  return {
    id: String(row.id ?? ""),
    kicker: typeof row.kicker === "string" ? row.kicker : undefined,
    kickerBn:
      typeof row.kicker_bn === "string"
        ? row.kicker_bn
        : typeof row.kickerBn === "string"
        ? row.kickerBn
        : undefined,
    title: String(row.title ?? ""),
    titleBn:
      typeof row.title_bn === "string"
        ? row.title_bn
        : typeof row.titleBn === "string"
        ? row.titleBn
        : undefined,
    subtitle: typeof row.subtitle === "string" ? row.subtitle : undefined,
    subtitleBn:
      typeof row.subtitle_bn === "string"
        ? row.subtitle_bn
        : typeof row.subtitleBn === "string"
        ? row.subtitleBn
        : undefined,
    cta: typeof row.cta === "string" ? row.cta : undefined,
    ctaBn:
      typeof row.cta_bn === "string"
        ? row.cta_bn
        : typeof row.ctaBn === "string"
        ? row.ctaBn
        : undefined,
    searchQuery:
      typeof row.search_query === "string"
        ? row.search_query
        : typeof row.searchQuery === "string"
        ? row.searchQuery
        : undefined,
    category:
      typeof row.category === "string" &&
      VALID_CATEGORIES.has(row.category as CategoryId)
        ? (row.category as CategoryId)
        : undefined,
    image: String(row.image ?? row.image_url ?? ""),
    gradient: typeof row.gradient === "string" ? row.gradient : undefined,
  };
}

/**
 * Fetches live products STRICTLY from the connected Supabase database.
 * NEVER returns hardcoded, mock, sample, or fallback products.
 */
export async function fetchProductsFromSupabase(): Promise<Product[]> {
  // 1. Direct client-side Supabase query when VITE_SUPABASE_* env vars are configured
  if (supabase) {
    try {
      let query = supabase.from("products").select("*");
      if (isConfiguredValue(configuredStoreId)) {
        query = query.eq("store_id", configuredStoreId.trim());
      }
      const { data, error } = await query;
      if (error || !Array.isArray(data)) {
        return [];
      }
      return data
        .filter((row) => row && row.is_active !== false)
        .map((row) => normalizeSupabaseProduct(row as Record<string, unknown>))
        .filter((p) => p.id.length > 0 && p.name.length > 0);
    } catch {
      return [];
    }
  }

  // 2. Server-side Supabase proxy (/api/products) when SUPABASE_* env vars are configured on the server
  try {
    const response = await fetch("/api/products", {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as { products?: unknown[] };
    if (!Array.isArray(payload.products)) return [];
    return payload.products
      .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === "object"))
      .filter((row) => row.is_active !== false)
      .map(normalizeSupabaseProduct)
      .filter((p) => p.id.length > 0 && p.name.length > 0);
  } catch {
    return [];
  }
}

/**
 * Fetches live banners STRICTLY from the connected Supabase database (`banners` table).
 * Returns [] if the table is empty, absent, or fails—NEVER returns hardcoded banners.
 */
export async function fetchBannersFromSupabase(): Promise<StoreBanner[]> {
  if (supabase) {
    try {
      const { data, error } = await supabase.from("banners").select("*");
      if (error || !Array.isArray(data)) {
        return [];
      }
      return data
        .filter((row) => row && row.is_active !== false)
        .map((row) => normalizeSupabaseBanner(row as Record<string, unknown>))
        .filter((b) => b.id.length > 0 && b.title.length > 0);
    } catch {
      return [];
    }
  }

  try {
    const response = await fetch("/api/banners", {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as { banners?: unknown[] };
    if (!Array.isArray(payload.banners)) return [];
    return payload.banners
      .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === "object"))
      .filter((row) => row.is_active !== false)
      .map(normalizeSupabaseBanner)
      .filter((b) => b.id.length > 0 && b.title.length > 0);
  } catch {
    return [];
  }
}

/**
 * Fetches live customer orders from Supabase (`orders` table) if available.
 * Returns null if Supabase orders table is unavailable so caller can use only real user-placed orders.
 * NEVER returns demo or mock orders.
 */
export async function fetchOrdersFromSupabase(
  customerId: string
): Promise<Order[] | null> {
  if (!customerId) return [];

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false });
      if (error || !Array.isArray(data)) return null;
      return data as Order[];
    } catch {
      return null;
    }
  }

  try {
    const response = await fetch(
      `/api/orders?customer_id=${encodeURIComponent(customerId)}`,
      { headers: { Accept: "application/json" } }
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      orders?: Order[];
      connected?: boolean;
    };
    if (!payload.connected || !Array.isArray(payload.orders)) return null;
    return payload.orders;
  } catch {
    return null;
  }
}

export async function createOrderInSupabase(order: Order): Promise<void> {
  if (supabase) {
    try {
      await supabase.from("orders").insert([order]);
    } catch {
      // ignore if orders table schema differs
    }
    return;
  }

  try {
    await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(order),
    });
  } catch {
    // ignore network failure
  }
}

export async function updateOrderStatusInSupabase(
  orderId: string,
  updates: Partial<Pick<Order, "status" | "cancelled_at">>
): Promise<void> {
  if (supabase) {
    try {
      await supabase.from("orders").update(updates).eq("order_id", orderId);
    } catch {
      // ignore
    }
    return;
  }

  try {
    await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
  } catch {
    // ignore
  }
}

export async function deleteOrdersInSupabase(orderIds: string[]): Promise<void> {
  if (orderIds.length === 0) return;

  if (supabase) {
    try {
      await supabase.from("orders").delete().in("order_id", orderIds);
    } catch {
      // ignore
    }
    return;
  }

  try {
    await fetch("/api/orders", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderIds }),
    });
  } catch {
    // ignore
  }
}
