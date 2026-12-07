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

const DEFAULT_FALLBACK_STORE_NAME = "Deshbajar";
const DEFAULT_FALLBACK_THEME_COLOR = "#00E5FF";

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

/**
 * Returns dark slate `#0f172a` for bright colors (like cyan `#00E5FF`, yellow, lime)
 * and crisp `#ffffff` for darker colors so text/icons on primary buttons stay legible.
 */
export function getContrastTextColor(color: string): "#0f172a" | "#ffffff" {
  const hex = color.trim();
  let r = 0;
  let g = 229;
  let b = 255;

  const shortHex = /^#([0-9a-fA-F]{3})$/.exec(hex);
  const fullHex = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(hex);
  const rgbMatch = /^rgba?\(\s*(\d+)\s*[,\s]\s*(\d+)\s*[,\s]\s*(\d+)/i.exec(hex);

  if (shortHex) {
    r = parseInt(shortHex[1][0] + shortHex[1][0], 16);
    g = parseInt(shortHex[1][1] + shortHex[1][1], 16);
    b = parseInt(shortHex[1][2] + shortHex[1][2], 16);
  } else if (fullHex) {
    r = parseInt(fullHex[1].slice(0, 2), 16);
    g = parseInt(fullHex[1].slice(2, 4), 16);
    b = parseInt(fullHex[1].slice(4, 6), 16);
  } else if (rgbMatch) {
    r = Number(rgbMatch[1]);
    g = Number(rgbMatch[2]);
    b = Number(rgbMatch[3]);
  } else {
    return "#0f172a";
  }

  // Perceived luminance (0..1)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance >= 0.58 ? "#0f172a" : "#ffffff";
}

function getRowStoreId(row: Record<string, unknown>): string {
  const raw = row.id ?? row.store_id;
  return raw !== null && raw !== undefined ? String(raw).trim() : "";
}

function getAllRowStoreNames(row: Record<string, unknown>): string[] {
  const settingsObj = parseJsonIfString<Record<string, unknown>>(row.settings, {});
  const candidates = [
    row.name,
    row.store_name,
    row.shop_name,
    row.business_name,
    row.title,
    row.slug,
    row.store_slug,
    settingsObj?.name,
    settingsObj?.store_name,
    settingsObj?.storeName,
    settingsObj?.shop_name,
    settingsObj?.title,
  ];
  return candidates
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim());
}

function getRowStoreName(row: Record<string, unknown>): string {
  const settingsObj = parseJsonIfString<Record<string, unknown>>(row.settings, {});
  return (
    pickString(
      row.name,
      row.store_name,
      row.shop_name,
      row.business_name,
      row.title,
      settingsObj?.name,
      settingsObj?.store_name,
      settingsObj?.storeName,
      settingsObj?.shop_name,
      settingsObj?.title
    ) || DEFAULT_FALLBACK_STORE_NAME
  );
}

function getRowTimestamp(row: Record<string, unknown>): number {
  const created =
    typeof row.created_at === "string" ? Date.parse(row.created_at) : NaN;
  if (!Number.isNaN(created)) return created;
  const updated =
    typeof row.updated_at === "string" ? Date.parse(row.updated_at) : NaN;
  if (!Number.isNaN(updated)) return updated;
  return 0;
}

function sortRowsNewestFirst(
  rows: Record<string, unknown>[]
): Record<string, unknown>[] {
  return rows
    .map((row, idx) => ({ row, idx, ts: getRowTimestamp(row) }))
    .sort((a, b) => {
      if (b.ts !== a.ts) return b.ts - a.ts;
      // Fallback: later rows in array are treated as newer
      return b.idx - a.idx;
    })
    .map((item) => item.row);
}

function isRowProductActive(row: Record<string, unknown>): boolean {
  if (!row) return false;
  if (row.is_active === false || row.active === false) return false;
  if (typeof row.status === "string") {
    const status = row.status.trim().toLowerCase();
    if (
      status === "archived" ||
      status === "inactive" ||
      status === "draft" ||
      status === "deleted"
    ) {
      return false;
    }
  }
  return true;
}

export function normalizeSupabaseStore(
  row: Record<string, unknown> | null,
  fallbackStoreId = ""
): StoreInfo {
  if (!row) {
    return {
      ...DEFAULT_STORE_SETTINGS,
      id: fallbackStoreId,
      name: DEFAULT_FALLBACK_STORE_NAME,
      primaryColor: DEFAULT_FALLBACK_THEME_COLOR,
    };
  }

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

  const id = getRowStoreId(row) || fallbackStoreId;
  const slug = pickString(row.slug, row.store_slug, settingsObj?.slug);
  const name = getRowStoreName(row);

  const logoUrl =
    pickString(
      row.logo_url,
      row.logo,
      row.avatar_url,
      row.brand_logo,
      row.store_logo,
      row.icon_url,
      settingsObj?.logo_url,
      settingsObj?.logo,
      settingsObj?.avatar_url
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

  const primaryColor =
    sanitizeThemeColor(
      pickString(
        row.theme_color,
        row.primary_color,
        row.brand_color,
        row.color,
        row.accent_color,
        themeObj?.theme_color,
        themeObj?.primary_color,
        themeObj?.primaryColor,
        themeObj?.brand_color,
        themeObj?.color,
        settingsObj?.theme_color,
        settingsObj?.themeColor,
        settingsObj?.primary_color,
        settingsObj?.primaryColor,
        settingsObj?.brand_color,
        settingsObj?.color
      )
    ) || DEFAULT_FALLBACK_THEME_COLOR;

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
}

export interface StorefrontBundle {
  store: StoreInfo;
  products: Product[];
  banners: StoreBanner[];
}

/**
 * Resolves the active store and matching products from raw `stores` and `products` arrays:
 * 1. First check `?store_id=` or `?store=` in the URL.
 * 2. Next, find a row in `stores` where any name field matches "Deshbajar" (case-insensitive),
 *    or pick the last row in `stores`.
 * 3. If `stores` is empty or fails, take the `store_id` from the most recent row in `products`.
 */
function resolveStoreAndProductsFromRows(
  storeRows: Record<string, unknown>[],
  productRows: Record<string, unknown>[],
  query: ActiveStoreQuery
): {
  resolvedStoreRow: Record<string, unknown> | null;
  resolvedStoreId: string;
  matchingProducts: Product[];
} {
  const urlStoreId = query.storeId?.trim() || "";
  const urlStoreSlug = query.storeSlug?.trim().toLowerCase() || "";

  let resolvedStoreRow: Record<string, unknown> | null = null;
  let resolvedStoreId = "";

  // Priority 1: ?store_id= or ?store= in the URL
  if (urlStoreId) {
    resolvedStoreRow =
      storeRows.find((row) => getRowStoreId(row) === urlStoreId) || null;
    resolvedStoreId = resolvedStoreRow
      ? getRowStoreId(resolvedStoreRow)
      : urlStoreId;
  } else if (urlStoreSlug) {
    resolvedStoreRow =
      storeRows.find((row) =>
        getAllRowStoreNames(row).some(
          (candidate) => candidate.toLowerCase() === urlStoreSlug
        )
      ) ||
      storeRows.find((row) =>
        getAllRowStoreNames(row).some((candidate) =>
          candidate.toLowerCase().includes(urlStoreSlug)
        )
      ) ||
      null;
    if (resolvedStoreRow) {
      resolvedStoreId = getRowStoreId(resolvedStoreRow);
    }
  }

  // Priority 2: Row in `stores` where any name field matches "Deshbajar" (case-insensitive), or last row in `stores`
  if (!resolvedStoreRow && !resolvedStoreId && storeRows.length > 0) {
    const deshbajarMatch =
      storeRows.find((row) =>
        getAllRowStoreNames(row).some(
          (candidate) => candidate.toLowerCase() === "deshbajar"
        )
      ) ||
      storeRows.find((row) =>
        getAllRowStoreNames(row).some((candidate) =>
          candidate.toLowerCase().includes("deshbajar")
        )
      );

    resolvedStoreRow = deshbajarMatch || storeRows[storeRows.length - 1];
    resolvedStoreId = getRowStoreId(resolvedStoreRow);
  }

  // Sort all fetched product rows newest-first in JavaScript (never fails on missing columns)
  const newestFirstProducts = sortRowsNewestFirst(productRows);

  // Priority 3: If `stores` is empty or fails, take the `store_id` from the most recent row in `products`
  if (!resolvedStoreId && newestFirstProducts.length > 0) {
    const rowWithStoreId = newestFirstProducts.find(
      (p) => p?.store_id !== null && p?.store_id !== undefined && String(p.store_id).trim().length > 0
    );
    if (rowWithStoreId) {
      resolvedStoreId = String(rowWithStoreId.store_id).trim();
    }
  }

  // Filter products matching resolvedStoreId (newest first)
  const filteredProductRows = resolvedStoreId
    ? newestFirstProducts.filter(
        (p) => String(p.store_id ?? "").trim() === resolvedStoreId
      )
    : [];

  const matchingProducts = filteredProductRows
    .filter(isRowProductActive)
    .map(normalizeSupabaseProduct)
    .filter((p) => p.id.length > 0 && p.name.length > 0);

  return {
    resolvedStoreRow,
    resolvedStoreId,
    matchingProducts,
  };
}

/**
 * Fetches live store, products, and banners STRICTLY from Supabase using `.select('*')`
 * with NO `.order()` clauses (so it never throws 400 on missing columns like `updated_at`).
 * NEVER returns mock or fallback products.
 */
export async function fetchStorefrontDataFromSupabase(
  query: ActiveStoreQuery = {}
): Promise<StorefrontBundle> {
  // 1. Direct browser Supabase client when VITE_SUPABASE_* env vars are configured
  if (supabase) {
    try {
      const [storesRes, productsRes] = await Promise.all([
        supabase.from("stores").select("*"),
        supabase.from("products").select("*"),
      ]);

      const storeRows =
        !storesRes.error && Array.isArray(storesRes.data)
          ? (storesRes.data as Record<string, unknown>[])
          : [];
      const productRows =
        !productsRes.error && Array.isArray(productsRes.data)
          ? (productsRes.data as Record<string, unknown>[])
          : [];

      const { resolvedStoreRow, resolvedStoreId, matchingProducts } =
        resolveStoreAndProductsFromRows(storeRows, productRows, query);

      const store = normalizeSupabaseStore(resolvedStoreRow, resolvedStoreId);

      // Optional live banners table (also plain .select('*') without .order())
      let tableBanners: StoreBanner[] = [];
      if (resolvedStoreId) {
        try {
          const bannersRes = await supabase
            .from("banners")
            .select("*")
            .eq("store_id", resolvedStoreId);
          if (!bannersRes.error && Array.isArray(bannersRes.data)) {
            tableBanners = sortRowsNewestFirst(
              bannersRes.data as Record<string, unknown>[]
            )
              .filter((row) => row && row.is_active !== false)
              .map(normalizeSupabaseBanner)
              .filter(
                (b) => b.id.length > 0 && (b.title.length > 0 || b.image.length > 0)
              );
          }
        } catch {
          tableBanners = [];
        }
      }

      return {
        store,
        products: matchingProducts,
        banners: tableBanners,
      };
    } catch {
      return {
        store: normalizeSupabaseStore(null),
        products: [],
        banners: [],
      };
    }
  }

  // 2. Server-side Supabase proxy (/api/storefront) with strict no-cache
  try {
    const params = new URLSearchParams();
    if (query.storeId?.trim()) params.set("store_id", query.storeId.trim());
    if (query.storeSlug?.trim()) params.set("store", query.storeSlug.trim());
    params.set("_t", String(Date.now()));

    const response = await fetch(`/api/storefront?${params.toString()}`, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
    });
    if (!response.ok) {
      return {
        store: normalizeSupabaseStore(null),
        products: [],
        banners: [],
      };
    }

    const payload = (await response.json()) as {
      store?: Record<string, unknown> | null;
      storeId?: string;
      products?: unknown[];
      banners?: unknown[];
    };

    const store = normalizeSupabaseStore(
      payload.store && typeof payload.store === "object" ? payload.store : null,
      typeof payload.storeId === "string" ? payload.storeId : ""
    );

    const products = Array.isArray(payload.products)
      ? payload.products
          .filter((row): row is Record<string, unknown> =>
            Boolean(row && typeof row === "object")
          )
          .filter(isRowProductActive)
          .map(normalizeSupabaseProduct)
          .filter((p) => p.id.length > 0 && p.name.length > 0)
      : [];

    const banners = Array.isArray(payload.banners)
      ? payload.banners
          .filter((row): row is Record<string, unknown> =>
            Boolean(row && typeof row === "object")
          )
          .filter((row) => row.is_active !== false)
          .map(normalizeSupabaseBanner)
          .filter(
            (b) => b.id.length > 0 && (b.title.length > 0 || b.image.length > 0)
          )
      : [];

    return { store, products, banners };
  } catch {
    return {
      store: normalizeSupabaseStore(null),
      products: [],
      banners: [],
    };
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
        .eq("customer_id", customerId);
      if (error || !Array.isArray(data)) return null;
      return sortRowsNewestFirst(
        data as Record<string, unknown>[]
      ) as unknown as Order[];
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
