import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_STORE_SETTINGS } from "../config/storeConfig";
import {
  CategoryId,
  Order,
  Product,
  ProductReview,
  ProductSpecs,
  ProductVariant,
  StoreBanner,
  StoreInfo,
} from "../types/store";

const VALID_CATEGORIES = new Set<CategoryId>([
  "Home Appliances",
  "Kitchen Appliances",
  "Fashion",
  "Health & Body Care",
  "Study & Stationery",
  "Kids Toys & Appliances",
]);

const GENERIC_STORE_NAMES = new Set([
  "",
  "online store",
  "my store",
  "my online store",
  "default store",
  "untitled store",
  "new store",
  "store",
  "storefront",
  "demo store",
  "test store",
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

const noCacheFetch: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    cache: "no-store",
  });

export const supabase: SupabaseClient | null =
  isConfiguredValue(clientSupabaseUrl) &&
  isConfiguredValue(clientSupabaseAnonKey)
    ? createClient(clientSupabaseUrl.trim(), clientSupabaseAnonKey.trim(), {
        global: { fetch: noCacheFetch },
      })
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

function pickString(...values: unknown[]): string {
  for (const val of values) {
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return "";
}

function pickNumber(fallback: number, ...values: unknown[]): number {
  for (const val of values) {
    if (val === null || val === undefined || val === "") continue;
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0) {
      return num;
    }
  }
  return fallback;
}

export function sanitizeThemeColor(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  // Allow valid hex (#RGB, #RRGGBB, #RRGGBBAA), rgb/rgba(), or hsl/hsla()
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return trimmed;
  }
  if (
    /^(rgb|rgba|hsl|hsla)\(\s*[\d.\s%,/-]+\s*\)$/i.test(trimmed) &&
    trimmed.length <= 48
  ) {
    return trimmed;
  }
  return undefined;
}

function normalizeHostname(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/^www\./, "");
}

function getRowStoreId(row: Record<string, unknown>): string {
  const raw = row.id ?? row.store_id;
  return raw !== null && raw !== undefined ? String(raw).trim() : "";
}

function getRowStoreName(row: Record<string, unknown>): string {
  const settingsObj = parseJsonIfString<Record<string, unknown>>(row.settings, {});
  return pickString(
    row.name,
    row.store_name,
    row.shop_name,
    row.business_name,
    row.title,
    settingsObj?.store_name,
    settingsObj?.storeName,
    settingsObj?.name
  );
}

function isGenericPlaceholderStore(row: Record<string, unknown>): boolean {
  const name = getRowStoreName(row).toLowerCase();
  return GENERIC_STORE_NAMES.has(name);
}

function getStoreFreshnessTimestamp(row: Record<string, unknown>): number {
  const updated =
    typeof row.updated_at === "string" ? Date.parse(row.updated_at) : NaN;
  if (!Number.isNaN(updated)) return updated;
  const created =
    typeof row.created_at === "string" ? Date.parse(row.created_at) : NaN;
  if (!Number.isNaN(created)) return created;
  return 0;
}

function rowMatchesDomain(row: Record<string, unknown>, hostname: string): boolean {
  const target = normalizeHostname(hostname);
  if (!target) return false;

  const settingsObj = parseJsonIfString<Record<string, unknown>>(row.settings, {});
  const candidates = [
    row.domain,
    row.custom_domain,
    row.subdomain,
    row.store_domain,
    row.website,
    settingsObj?.domain,
    settingsObj?.custom_domain,
  ];

  return candidates.some((candidate) => {
    if (typeof candidate !== "string" || !candidate.trim()) return false;
    const normalized = normalizeHostname(candidate);
    if (!normalized) return false;
    return normalized === target || target.startsWith(`${normalized}.`);
  });
}

function isRowProductActive(row: Record<string, unknown>): boolean {
  if (!row) return false;
  if (row.is_active === false || row.active === false) return false;
  if (typeof row.status === "string") {
    const status = row.status.trim().toLowerCase();
    if (status === "archived" || status === "inactive" || status === "draft" || status === "deleted") {
      return false;
    }
  }
  return true;
}

export function normalizeSupabaseStore(row: Record<string, unknown>): StoreInfo {
  const settingsObj = parseJsonIfString<Record<string, unknown>>(row.settings, {});
  const themeObj = parseJsonIfString<Record<string, unknown>>(
    row.theme ?? settingsObj?.theme,
    {}
  );
  const deliveryObj = parseJsonIfString<Record<string, unknown>>(
    row.delivery_fees ??
      row.delivery_charges ??
      settingsObj?.delivery_fees ??
      settingsObj?.deliveryFees ??
      settingsObj?.delivery_charges,
    {}
  );

  const id = getRowStoreId(row);
  const slug = pickString(row.slug, row.store_slug, settingsObj?.slug);
  const name = getRowStoreName(row) || slug || "";

  const logoUrl =
    pickString(
      row.logo_url,
      row.logo,
      row.brand_logo,
      row.store_logo,
      row.avatar_url,
      row.icon_url,
      settingsObj?.logo_url,
      settingsObj?.logo
    ) || undefined;

  const bannerUrl =
    pickString(
      row.banner_url,
      row.banner,
      row.hero_banner_url,
      row.hero_banner,
      row.cover_url,
      row.cover_image,
      row.cover_image_url,
      row.hero_image,
      row.hero_image_url,
      row.banner_image,
      row.banner_image_url,
      settingsObj?.banner_url,
      settingsObj?.banner,
      settingsObj?.hero_banner_url,
      settingsObj?.cover_image
    ) || undefined;

  const bannerTitle =
    pickString(
      row.banner_title,
      row.hero_title,
      settingsObj?.banner_title,
      settingsObj?.hero_title
    ) || undefined;

  const bannerSubtitle =
    pickString(
      row.banner_subtitle,
      row.hero_subtitle,
      settingsObj?.banner_subtitle,
      settingsObj?.hero_subtitle
    ) || undefined;

  // Support optional banners array stored directly on the store row or settings JSON
  const rawInlineBanners = parseJsonIfString<unknown>(
    row.banners ?? settingsObj?.banners,
    []
  );
  const storeBanners: StoreBanner[] = Array.isArray(rawInlineBanners)
    ? rawInlineBanners
        .map((item, idx): StoreBanner | null => {
          if (typeof item === "string" && item.trim()) {
            return {
              id: `store-banner-${idx + 1}`,
              title: bannerTitle || name,
              subtitle: bannerSubtitle,
              image: item.trim(),
            };
          }
          if (item && typeof item === "object") {
            const normalized = normalizeSupabaseBanner({
              id: `store-banner-${idx + 1}`,
              ...(item as Record<string, unknown>),
            });
            if (normalized.image || normalized.title) return normalized;
          }
          return null;
        })
        .filter((b): b is StoreBanner => b !== null)
    : [];

  const tagline = pickString(
    row.tagline,
    row.description,
    row.subtitle,
    row.about,
    row.bio,
    settingsObj?.tagline,
    settingsObj?.description
  );

  const domain =
    pickString(
      row.custom_domain,
      row.domain,
      row.store_domain,
      row.subdomain,
      settingsObj?.custom_domain,
      settingsObj?.domain
    ) || undefined;

  const supportPhone = pickString(
    row.support_phone,
    row.phone,
    row.phone_number,
    row.contact_phone,
    row.hotline,
    row.mobile,
    row.whatsapp_number,
    row.whatsapp,
    settingsObj?.support_phone,
    settingsObj?.supportPhone,
    settingsObj?.phone,
    settingsObj?.contact_phone,
    settingsObj?.whatsapp
  );

  const supportEmail = pickString(
    row.support_email,
    row.email,
    row.contact_email,
    settingsObj?.support_email,
    settingsObj?.supportEmail,
    settingsObj?.email,
    settingsObj?.contact_email
  );

  const address = pickString(
    row.address,
    row.store_address,
    row.business_address,
    row.location,
    settingsObj?.address,
    settingsObj?.store_address
  );

  const bkashMerchant = pickString(
    row.bkash_number,
    row.bkash_merchant,
    row.bkash,
    settingsObj?.bkash_number,
    settingsObj?.bkash_merchant,
    settingsObj?.bkashMerchant,
    settingsObj?.bkash
  );

  const nagadMerchant = pickString(
    row.nagad_number,
    row.nagad_merchant,
    row.nagad,
    settingsObj?.nagad_number,
    settingsObj?.nagad_merchant,
    settingsObj?.nagadMerchant,
    settingsObj?.nagad
  );

  const insideDhaka = pickNumber(
    DEFAULT_STORE_SETTINGS.deliveryFees.insideDhaka,
    row.inside_dhaka_fee,
    row.inside_dhaka_charge,
    row.delivery_fee_inside_dhaka,
    row.delivery_charge_inside_dhaka,
    row.dhaka_delivery_charge,
    row.inside_dhaka_delivery,
    row.delivery_charge,
    row.shipping_fee,
    deliveryObj?.inside_dhaka,
    deliveryObj?.insideDhaka,
    settingsObj?.inside_dhaka_fee,
    settingsObj?.inside_dhaka_charge,
    settingsObj?.delivery_fee_inside_dhaka,
    settingsObj?.delivery_charge_inside_dhaka,
    settingsObj?.delivery_charge
  );

  const outsideDhaka = pickNumber(
    DEFAULT_STORE_SETTINGS.deliveryFees.outsideDhaka,
    row.outside_dhaka_fee,
    row.outside_dhaka_charge,
    row.delivery_fee_outside_dhaka,
    row.delivery_charge_outside_dhaka,
    row.outside_dhaka_delivery,
    deliveryObj?.outside_dhaka,
    deliveryObj?.outsideDhaka,
    settingsObj?.outside_dhaka_fee,
    settingsObj?.outside_dhaka_charge,
    settingsObj?.delivery_fee_outside_dhaka,
    settingsObj?.delivery_charge_outside_dhaka
  );

  const advancePaymentDiscount = pickNumber(
    DEFAULT_STORE_SETTINGS.advancePaymentDiscount,
    row.advance_payment_discount,
    row.advance_discount,
    settingsObj?.advance_payment_discount,
    settingsObj?.advancePaymentDiscount,
    settingsObj?.advance_discount
  );

  const primaryColor = sanitizeThemeColor(
    pickString(
      row.theme_color,
      row.primary_color,
      row.brand_color,
      row.accent_color,
      row.color,
      themeObj?.theme_color,
      themeObj?.primary_color,
      themeObj?.primaryColor,
      settingsObj?.theme_color,
      settingsObj?.themeColor,
      settingsObj?.primary_color,
      settingsObj?.primaryColor,
      settingsObj?.brand_color
    )
  );

  return {
    id,
    slug,
    name,
    logoUrl,
    bannerUrl,
    bannerTitle,
    bannerSubtitle,
    storeBanners,
    tagline,
    domain,
    supportPhone,
    supportEmail,
    address,
    bkashMerchant,
    nagadMerchant,
    deliveryFees: {
      insideDhaka,
      outsideDhaka,
    },
    advancePaymentDiscount,
    primaryColor,
    createdAt: typeof row.created_at === "string" ? row.created_at : undefined,
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : undefined,
  };
}

function normalizeImages(row: Record<string, unknown>): string[] {
  const rawImages = parseJsonIfString<unknown>(row.images, null);
  if (Array.isArray(rawImages)) {
    const urls = rawImages
      .map((img) => {
        if (typeof img === "string") return img.trim();
        if (img && typeof img === "object") {
          const obj = img as Record<string, unknown>;
          return pickString(obj.url, obj.src, obj.image_url, obj.image);
        }
        return "";
      })
      .filter((u) => u.length > 0);
    if (urls.length > 0) return urls;
  }

  const single = pickString(
    row.image_url,
    row.image,
    row.thumbnail_url,
    row.thumbnail,
    row.main_image,
    row.photo_url
  );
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

function normalizeVariants(
  row: Record<string, unknown>,
  fallbackPrice: number,
  fallbackStock: number
): ProductVariant[] {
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
      videos: Array.isArray(r.videos)
        ? (r.videos as ProductReview["videos"])
        : undefined,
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
  const name = pickString(row.name, row.title, row.product_name);
  const sellingPrice = pickNumber(
    0,
    row.selling_price,
    row.sale_price,
    row.discount_price,
    row.price
  );
  const compareAtPrice = pickNumber(
    sellingPrice,
    row.compare_at_price,
    row.original_price,
    row.regular_price,
    row.mrp,
    row.price
  );
  const rawStock =
    row.stock ?? row.stock_quantity ?? row.quantity ?? row.inventory;
  const stock =
    rawStock === undefined || rawStock === null || rawStock === ""
      ? 10
      : Math.max(0, Number(rawStock) || 0);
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
    store_id: String(row.store_id ?? ""),
    name,
    slug,
    category: normalizeCategory(row.category),
    selling_price: sellingPrice,
    compare_at_price: Math.max(sellingPrice, compareAtPrice),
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
    image: pickString(row.image, row.image_url, row.banner_url, row.url),
    gradient: typeof row.gradient === "string" ? row.gradient : undefined,
  };
}

export interface ActiveStoreQuery {
  storeSlug?: string | null;
  storeId?: string | null;
  domain?: string | null;
}

/**
 * Resolves the active store STRICTLY from Supabase `stores` table:
 * 1. `?store_id=` URL parameter (exact id match)
 * 2. `?store=` URL parameter (slug or name match)
 * 3. Current domain match against store domain/custom_domain/subdomain
 * 4. Smart seller store selection: excludes generic "Online Store" placeholders
 *    when a real named store exists, prefers stores that have products in `products`,
 *    and breaks ties by most recently updated (`updated_at` / `created_at` DESC).
 */
export async function fetchActiveStoreFromSupabase(
  query: ActiveStoreQuery = {}
): Promise<StoreInfo | null> {
  const storeId = query.storeId?.trim() || "";
  const storeSlug = query.storeSlug?.trim() || "";
  const domain =
    query.domain?.trim() ||
    (typeof window !== "undefined" ? window.location.hostname : "");

  // 1. Direct client-side Supabase query when VITE_SUPABASE_* env vars are configured
  if (supabase) {
    try {
      if (storeId) {
        const { data } = await supabase
          .from("stores")
          .select("*")
          .eq("id", storeId)
          .limit(1);
        if (Array.isArray(data) && data[0]) {
          return normalizeSupabaseStore(data[0] as Record<string, unknown>);
        }
      }

      if (storeSlug) {
        const bySlug = await supabase
          .from("stores")
          .select("*")
          .ilike("slug", storeSlug)
          .limit(1);
        if (Array.isArray(bySlug.data) && bySlug.data[0]) {
          return normalizeSupabaseStore(bySlug.data[0] as Record<string, unknown>);
        }
        const byName = await supabase
          .from("stores")
          .select("*")
          .ilike("name", storeSlug)
          .limit(1);
        if (Array.isArray(byName.data) && byName.data[0]) {
          return normalizeSupabaseStore(byName.data[0] as Record<string, unknown>);
        }
      }

      // Fetch stores ordered by updated_at DESC (fallback created_at DESC -> unordered)
      let rows: Record<string, unknown>[] = [];
      const byUpdated = await supabase
        .from("stores")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(100);

      if (!byUpdated.error && Array.isArray(byUpdated.data)) {
        rows = byUpdated.data as Record<string, unknown>[];
      } else {
        const byCreated = await supabase
          .from("stores")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100);
        if (!byCreated.error && Array.isArray(byCreated.data)) {
          rows = byCreated.data as Record<string, unknown>[];
        } else {
          const fallback = await supabase.from("stores").select("*").limit(100);
          if (!fallback.error && Array.isArray(fallback.data)) {
            rows = fallback.data as Record<string, unknown>[];
          }
        }
      }

      if (rows.length === 0) return null;

      // Check explicit domain match
      if (domain) {
        const domainMatch = rows.find((row) => rowMatchesDomain(row, domain));
        if (domainMatch) {
          return normalizeSupabaseStore(domainMatch);
        }
      }

      // Exclude generic "Online Store" placeholders when a real named store exists
      const namedStores = rows.filter((row) => !isGenericPlaceholderStore(row));
      const candidates = namedStores.length > 0 ? namedStores : rows;

      // Prefer stores that actually have products in the `products` table
      const productCounts = new Map<string, number>();
      try {
        const { data: prodRows } = await supabase
          .from("products")
          .select("store_id")
          .limit(1000);
        if (Array.isArray(prodRows)) {
          for (const p of prodRows as Record<string, unknown>[]) {
            const sid = p?.store_id ? String(p.store_id).trim() : "";
            if (sid) {
              productCounts.set(sid, (productCounts.get(sid) || 0) + 1);
            }
          }
        }
      } catch {
        // continue with freshness ordering
      }

      const storesWithProducts = candidates.filter(
        (row) => (productCounts.get(getRowStoreId(row)) || 0) > 0
      );
      const pool = storesWithProducts.length > 0 ? storesWithProducts : candidates;

      const sorted = [...pool].sort((a, b) => {
        const tsDiff =
          getStoreFreshnessTimestamp(b) - getStoreFreshnessTimestamp(a);
        if (tsDiff !== 0) return tsDiff;
        return (
          (productCounts.get(getRowStoreId(b)) || 0) -
          (productCounts.get(getRowStoreId(a)) || 0)
        );
      });

      return normalizeSupabaseStore(sorted[0]);
    } catch {
      return null;
    }
  }

  // 2. Server-side Supabase proxy (/api/store) with strict no-cache
  try {
    const params = new URLSearchParams();
    if (storeId) params.set("store_id", storeId);
    if (storeSlug) params.set("store", storeSlug);
    if (domain) params.set("domain", domain);
    params.set("_t", String(Date.now()));

    const response = await fetch(`/api/store?${params.toString()}`, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      store?: Record<string, unknown> | null;
    };
    if (!payload.store || typeof payload.store !== "object") return null;
    return normalizeSupabaseStore(payload.store);
  } catch {
    return null;
  }
}

/**
 * Fetches live products STRICTLY from Supabase `products` table filtered by `store_id`,
 * ordered by `created_at` descending. NEVER returns mock or fallback products.
 */
export async function fetchProductsFromSupabase(
  storeId: string
): Promise<Product[]> {
  const cleanStoreId = storeId.trim();
  if (!cleanStoreId) return [];

  // 1. Direct client-side Supabase query
  if (supabase) {
    try {
      let rows: Record<string, unknown>[] = [];
      const ordered = await supabase
        .from("products")
        .select("*")
        .eq("store_id", cleanStoreId)
        .order("created_at", { ascending: false });

      if (!ordered.error && Array.isArray(ordered.data)) {
        rows = ordered.data as Record<string, unknown>[];
      } else {
        const fallback = await supabase
          .from("products")
          .select("*")
          .eq("store_id", cleanStoreId);
        if (!fallback.error && Array.isArray(fallback.data)) {
          rows = fallback.data as Record<string, unknown>[];
        }
      }

      return rows
        .filter(isRowProductActive)
        .map(normalizeSupabaseProduct)
        .filter((p) => p.id.length > 0 && p.name.length > 0);
    } catch {
      return [];
    }
  }

  // 2. Server-side Supabase proxy (/api/products) with strict no-cache
  try {
    const params = new URLSearchParams({
      store_id: cleanStoreId,
      _t: String(Date.now()),
    });
    const response = await fetch(`/api/products?${params.toString()}`, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as { products?: unknown[] };
    if (!Array.isArray(payload.products)) return [];
    return payload.products
      .filter((row): row is Record<string, unknown> =>
        Boolean(row && typeof row === "object")
      )
      .filter(isRowProductActive)
      .map(normalizeSupabaseProduct)
      .filter((p) => p.id.length > 0 && p.name.length > 0);
  } catch {
    return [];
  }
}

/**
 * Fetches live banners STRICTLY from Supabase `banners` table for the active store.
 * Returns [] if the table is empty, absent, or fails—NEVER returns hardcoded banners.
 */
export async function fetchBannersFromSupabase(
  storeId: string
): Promise<StoreBanner[]> {
  const cleanStoreId = storeId.trim();
  if (!cleanStoreId) return [];

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("banners")
        .select("*")
        .eq("store_id", cleanStoreId)
        .order("created_at", { ascending: false });

      if (error || !Array.isArray(data)) {
        const fallback = await supabase
          .from("banners")
          .select("*")
          .eq("store_id", cleanStoreId);
        if (fallback.error || !Array.isArray(fallback.data)) {
          return [];
        }
        return fallback.data
          .filter((row) => row && row.is_active !== false)
          .map((row) => normalizeSupabaseBanner(row as Record<string, unknown>))
          .filter((b) => b.id.length > 0 && (b.title.length > 0 || b.image.length > 0));
      }

      return data
        .filter((row) => row && row.is_active !== false)
        .map((row) => normalizeSupabaseBanner(row as Record<string, unknown>))
        .filter((b) => b.id.length > 0 && (b.title.length > 0 || b.image.length > 0));
    } catch {
      return [];
    }
  }

  try {
    const params = new URLSearchParams({
      store_id: cleanStoreId,
      _t: String(Date.now()),
    });
    const response = await fetch(`/api/banners?${params.toString()}`, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as { banners?: unknown[] };
    if (!Array.isArray(payload.banners)) return [];
    return payload.banners
      .filter((row): row is Record<string, unknown> =>
        Boolean(row && typeof row === "object")
      )
      .filter((row) => row.is_active !== false)
      .map(normalizeSupabaseBanner)
      .filter((b) => b.id.length > 0 && (b.title.length > 0 || b.image.length > 0));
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
    const params = new URLSearchParams({
      customer_id: customerId,
      _t: String(Date.now()),
    });
    const response = await fetch(`/api/orders?${params.toString()}`, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
    });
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
      cache: "no-store",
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
      cache: "no-store",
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
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderIds }),
    });
  } catch {
    // ignore
  }
}
