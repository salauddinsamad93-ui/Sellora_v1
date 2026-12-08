import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_STORE_SETTINGS } from "../config/storeConfig";
import {
  Order,
  Product,
  ProductReview,
  ProductSpecs,
  ProductVariant,
  StoreBanner,
  StoreInfo,
} from "../types/store";

const DEFAULT_SUBDOMAIN = "deshbajar.vexiso.com";
const VEXISO_ROOT_SUFFIX = ".vexiso.com";
const DEFAULT_FALLBACK_THEME_COLOR = "#00E5FF";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

function isConfiguredValue(val: string): boolean {
  if (!val) return false;
  if (
    val.includes("your-project-id") ||
    val.includes("your-supabase") ||
    val.startsWith("MY_")
  ) {
    return false;
  }
  return true;
}

const noCacheFetch: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    cache: "no-store",
  });

export const supabase: SupabaseClient | null =
  isConfiguredValue(supabaseUrl) && isConfiguredValue(supabaseAnonKey)
    ? createClient(supabaseUrl, supabaseAnonKey, {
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

function pickOptionalNumber(...values: unknown[]): number | null {
  for (const val of values) {
    if (val === null || val === undefined || val === "") continue;
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0) {
      return num;
    }
  }
  return null;
}

function pickNumber(fallback: number, ...values: unknown[]): number {
  const found = pickOptionalNumber(...values);
  return found !== null ? found : fallback;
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

/**
 * Formats the prefix of `store.subdomain` (before the first `.`) in Title Case.
 * Example: "deshbajar.vexiso.com" -> "Deshbajar", "dhaka-mart.vexiso.com" -> "Dhaka Mart".
 */
export function formatSubdomainTitleCase(subdomain: string): string {
  const trimmed = subdomain.trim();
  if (!trimmed) return "";
  const prefix = trimmed.split(".")[0]?.trim() || "";
  if (!prefix) return "";
  return prefix
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Extracts the tenant slug prefix if hostname ends with `.vexiso.com`.
 * Example: "deshbajar.vexiso.com" -> "deshbajar".
 */
export function extractVexisoSubdomainSlug(hostname: string): string | null {
  const cleanHost = hostname.trim().toLowerCase().replace(/:\d+$/, "");
  if (!cleanHost.endsWith(VEXISO_ROOT_SUFFIX)) return null;
  const prefix = cleanHost.slice(0, -VEXISO_ROOT_SUFFIX.length).trim();
  if (!prefix || prefix === "www") return null;
  return prefix;
}

function dedupeStringsCaseInsensitive(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }
  return result;
}

function parseCategoryList(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return dedupeStringsCaseInsensitive(
      raw.filter((item): item is string => typeof item === "string")
    );
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return dedupeStringsCaseInsensitive(
            parsed.filter((item): item is string => typeof item === "string")
          );
        }
      } catch {
        // fall through to comma split
      }
    }
    return dedupeStringsCaseInsensitive(trimmed.split(","));
  }
  return [];
}

function getRowStoreId(row: Record<string, unknown>): string {
  const raw = row.id ?? row.store_id;
  return raw !== null && raw !== undefined ? String(raw).trim() : "";
}

function isRowStoreActive(row: Record<string, unknown>): boolean {
  if (!row) return false;
  if (row.is_active === false || row.active === false) return false;
  if (typeof row.status === "string") {
    const st = row.status.trim().toLowerCase();
    if (st === "inactive" || st === "suspended" || st === "archived" || st === "deleted") {
      return false;
    }
  }
  return true;
}

function rowMatchesSlug(row: Record<string, unknown>, rawSlug: string): boolean {
  const cleanInput = rawSlug.trim().toLowerCase();
  if (!cleanInput) return false;

  const baseSlug = cleanInput.endsWith(VEXISO_ROOT_SUFFIX)
    ? cleanInput.slice(0, -VEXISO_ROOT_SUFFIX.length)
    : cleanInput.split(".")[0];
  const fullSubdomain = `${baseSlug}${VEXISO_ROOT_SUFFIX}`;

  const subdomain =
    typeof row.subdomain === "string" ? row.subdomain.trim().toLowerCase() : "";
  if (subdomain) {
    if (
      subdomain === fullSubdomain ||
      subdomain === cleanInput ||
      subdomain === baseSlug ||
      subdomain.startsWith(`${baseSlug}.`)
    ) {
      return true;
    }
  }

  const slug =
    typeof row.slug === "string"
      ? row.slug.trim().toLowerCase()
      : typeof row.store_slug === "string"
      ? row.store_slug.trim().toLowerCase()
      : "";
  if (slug && (slug === baseSlug || slug === cleanInput)) {
    return true;
  }

  return false;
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
  const subdomain = pickString(row.subdomain, settingsObj?.subdomain);
  const slug =
    pickString(row.slug, row.store_slug, settingsObj?.slug) ||
    (subdomain ? subdomain.split(".")[0] : "");

  // Store Name: format prefix of `store.subdomain` (before `.`) in Title Case
  const subdomainTitleName = formatSubdomainTitleCase(subdomain);
  const name =
    subdomainTitleName ||
    pickString(
      row.name,
      row.store_name,
      row.shop_name,
      row.business_name,
      row.title,
      settingsObj?.name,
      settingsObj?.store_name,
      settingsObj?.storeName
    );

  const logoUrl =
    pickString(
      row.logo_url,
      row.logo,
      row.avatar_url,
      row.brand_logo,
      row.store_logo,
      settingsObj?.logo_url,
      settingsObj?.logo
    ) || undefined;

  const bannerUrl =
    pickString(
      row.banner_url,
      row.banner,
      row.hero_banner_url,
      row.cover_image_url,
      settingsObj?.banner_url
    ) || undefined;

  const bannerTitle =
    pickString(
      row.banner_title,
      row.hero_title,
      settingsObj?.banner_title
    ) || undefined;

  const bannerSubtitle =
    pickString(
      row.banner_subtitle,
      row.hero_subtitle,
      settingsObj?.banner_subtitle
    ) || undefined;

  const announcementText = pickString(
    row.announcement_text,
    row.announcement,
    settingsObj?.announcement_text
  );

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

  const customCategories = parseCategoryList(
    row.custom_categories ?? settingsObj?.custom_categories
  );
  const storeCategories = parseCategoryList(
    row.category ?? settingsObj?.category
  );

  const tagline = pickString(
    row.tagline,
    settingsObj?.tagline
  );

  const domain =
    pickString(
      row.custom_domain,
      row.domain,
      row.subdomain,
      settingsObj?.custom_domain
    ) || undefined;

  const whatsappNumber = pickString(
    row.whatsapp_number,
    row.whatsapp,
    settingsObj?.whatsapp_number
  );

  const supportPhone = pickString(
    row.whatsapp_number,
    row.support_phone,
    row.phone,
    row.phone_number,
    row.contact_phone,
    settingsObj?.whatsapp_number,
    settingsObj?.support_phone
  );

  const supportEmail = pickString(
    row.support_email,
    row.email,
    row.contact_email,
    settingsObj?.support_email,
    settingsObj?.supportEmail
  );

  const address = pickString(
    row.address,
    row.store_address,
    row.business_address,
    settingsObj?.address
  );

  const bkashMerchant = pickString(
    row.bkash_number,
    row.bkash_merchant,
    row.bkash,
    settingsObj?.bkash_number
  );

  const nagadMerchant = pickString(
    row.nagad_number,
    row.nagad_merchant,
    row.nagad,
    settingsObj?.nagad_number
  );

  const deliveryInsideDhaka = pickOptionalNumber(
    row.delivery_inside_dhaka,
    row.inside_dhaka_fee,
    row.inside_dhaka_charge,
    row.delivery_fee_inside_dhaka,
    row.delivery_charge_inside_dhaka,
    deliveryObj?.inside_dhaka,
    deliveryObj?.insideDhaka,
    settingsObj?.delivery_inside_dhaka
  );

  const deliveryOutsideDhaka = pickOptionalNumber(
    row.delivery_outside_dhaka,
    row.outside_dhaka_fee,
    row.outside_dhaka_charge,
    row.delivery_fee_outside_dhaka,
    row.delivery_charge_outside_dhaka,
    deliveryObj?.outside_dhaka,
    deliveryObj?.outsideDhaka,
    settingsObj?.delivery_outside_dhaka
  );

  const advancePaymentDiscount = pickNumber(
    DEFAULT_STORE_SETTINGS.advancePaymentDiscount,
    row.advance_payment_discount,
    row.advance_discount,
    settingsObj?.advance_payment_discount
  );

  const primaryColor =
    sanitizeThemeColor(
      pickString(
        row.primary_color,
        row.theme_color,
        row.brand_color,
        row.color,
        row.accent_color,
        themeObj?.primary_color,
        themeObj?.primaryColor,
        themeObj?.theme_color,
        settingsObj?.primary_color,
        settingsObj?.primaryColor,
        settingsObj?.theme_color
      )
    ) || DEFAULT_FALLBACK_THEME_COLOR;

  return {
    id,
    slug,
    subdomain,
    name,
    logoUrl,
    bannerUrl,
    bannerTitle,
    bannerSubtitle,
    announcementText,
    storeBanners,
    customCategories,
    storeCategories,
    tagline,
    domain,
    whatsappNumber,
    supportPhone,
    supportEmail,
    address,
    bkashMerchant,
    nagadMerchant,
    deliveryInsideDhaka,
    deliveryOutsideDhaka,
    deliveryFees: {
      insideDhaka:
        deliveryInsideDhaka ?? DEFAULT_STORE_SETTINGS.deliveryFees.insideDhaka,
      outsideDhaka:
        deliveryOutsideDhaka ?? DEFAULT_STORE_SETTINGS.deliveryFees.outsideDhaka,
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

function normalizeCategory(raw: unknown): string {
  if (typeof raw === "string") {
    return raw.trim();
  }
  return "";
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
      typeof row.category === "string" && row.category.trim()
        ? row.category.trim()
        : undefined,
    image: pickString(row.image, row.image_url, row.banner_url, row.url),
    gradient: typeof row.gradient === "string" ? row.gradient : undefined,
  };
}

export interface ActiveStoreQuery {
  storeSlug?: string | null;
  storeId?: string | null;
  hostname?: string | null;
}

export interface SupabaseDiagnostics {
  hasUrl: boolean;
  hasAnonKey: boolean;
  urlPreview: string;
  storeCount: number;
  productCount: number;
  matchedStoreId: string;
  errorMessage: string | null;
}

export interface StorefrontBundle {
  store: StoreInfo;
  products: Product[];
  banners: StoreBanner[];
  diagnostics: SupabaseDiagnostics;
}

/**
 * Multi-tenant store resolution:
 * 1. Check `?store_id=` or `?store=` in URL, OR subdomain prefix if `hostname` ends with `.vexiso.com`.
 * 2. Match against `stores` where `id = store_id` OR `subdomain` equals `<slug>.vexiso.com` / starts with `<slug>.` (case-insensitive).
 * 3. If visited directly without a parameter (`vexiso-store.netlify.app`), load the store with
 *    `subdomain = 'deshbajar.vexiso.com'` or the latest active store in `stores`.
 */
function resolveStoreRowFromList(
  storeRows: Record<string, unknown>[],
  query: ActiveStoreQuery
): {
  resolvedStoreRow: Record<string, unknown> | null;
  resolvedStoreId: string;
} {
  const urlStoreId = query.storeId?.trim() || "";
  const hostSlug = query.hostname
    ? extractVexisoSubdomainSlug(query.hostname)
    : null;
  const effectiveSlug = (query.storeSlug?.trim() || hostSlug || "").toLowerCase();

  let resolvedStoreRow: Record<string, unknown> | null = null;
  let resolvedStoreId = "";

  // 1. Explicit store_id match
  if (urlStoreId) {
    resolvedStoreRow =
      storeRows.find((row) => getRowStoreId(row) === urlStoreId) || null;
    resolvedStoreId = resolvedStoreRow
      ? getRowStoreId(resolvedStoreRow)
      : urlStoreId;
    return { resolvedStoreRow, resolvedStoreId };
  }

  // 2. Explicit ?store= or *.vexiso.com subdomain match
  if (effectiveSlug) {
    resolvedStoreRow =
      storeRows.find((row) => rowMatchesSlug(row, effectiveSlug)) || null;
    if (resolvedStoreRow) {
      resolvedStoreId = getRowStoreId(resolvedStoreRow);
      return { resolvedStoreRow, resolvedStoreId };
    }
  }

  // 3. Direct visit fallback: subdomain = 'deshbajar.vexiso.com', else latest active store
  if (storeRows.length > 0) {
    const defaultMatch = storeRows.find((row) =>
      rowMatchesSlug(row, DEFAULT_SUBDOMAIN)
    );
    if (defaultMatch) {
      return {
        resolvedStoreRow: defaultMatch,
        resolvedStoreId: getRowStoreId(defaultMatch),
      };
    }

    const activeStores = storeRows.filter(isRowStoreActive);
    const pool = activeStores.length > 0 ? activeStores : storeRows;
    const newestFirst = sortRowsNewestFirst(pool);
    resolvedStoreRow = newestFirst[0] || null;
    resolvedStoreId = resolvedStoreRow ? getRowStoreId(resolvedStoreRow) : "";
  }

  return { resolvedStoreRow, resolvedStoreId };
}

function formatSupabaseError(err: {
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
} | null | undefined): string {
  if (!err) return "Unknown Supabase error";
  const parts = [err.message || "Supabase request failed"];
  if (err.code) parts.push(`code: ${err.code}`);
  if (err.hint) parts.push(`hint: ${err.hint}`);
  return parts.join(" | ");
}

/**
 * Fetches live multi-tenant store, products (isolated to `store_id === store.id`, newest-first),
 * and banners STRICTLY from Supabase. NEVER returns mock or fallback products.
 */
export async function fetchStorefrontDataFromSupabase(
  query: ActiveStoreQuery = {}
): Promise<StorefrontBundle> {
  const hostname =
    query.hostname ??
    (typeof window !== "undefined" ? window.location.hostname : "");

  const hasValidUrl = isConfiguredValue(supabaseUrl);
  const hasValidKey = isConfiguredValue(supabaseAnonKey);
  const urlPreview = supabaseUrl ? supabaseUrl.slice(0, 25) : "(missing)";

  // 1. Direct browser Supabase client when VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY are configured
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
      const rawProductRows =
        !productsRes.error && Array.isArray(productsRes.data)
          ? (productsRes.data as Record<string, unknown>[])
          : [];

      const { resolvedStoreRow, resolvedStoreId } = resolveStoreRowFromList(
        storeRows,
        { ...query, hostname }
      );

      const store = normalizeSupabaseStore(resolvedStoreRow, resolvedStoreId);

      // Filter products strictly where store_id === store.id, ordered newest-first in JS
      const matchingProducts = resolvedStoreId
        ? sortRowsNewestFirst(rawProductRows)
            .filter(
              (p) => String(p.store_id ?? "").trim() === String(resolvedStoreId)
            )
            .filter(isRowProductActive)
            .map(normalizeSupabaseProduct)
            .filter((p) => p.id.length > 0 && p.name.length > 0)
        : [];

      // Optional live banners table scoped to resolvedStoreId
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

      let errorMessage: string | null = null;
      if (storesRes.error) {
        errorMessage = `stores query error: ${formatSupabaseError(storesRes.error)}`;
      } else if (storeRows.length === 0) {
        errorMessage =
          "Supabase query succeeded, but 0 rows were returned from 'stores' (check RLS SELECT policy or table rows).";
      } else if (productsRes.error) {
        errorMessage = `products query error: ${formatSupabaseError(productsRes.error)}`;
      }

      return {
        store,
        products: matchingProducts,
        banners: tableBanners,
        diagnostics: {
          hasUrl: hasValidUrl,
          hasAnonKey: hasValidKey,
          urlPreview,
          storeCount: storeRows.length,
          productCount: matchingProducts.length,
          matchedStoreId: resolvedStoreId,
          errorMessage,
        },
      };
    } catch (err) {
      return {
        store: normalizeSupabaseStore(null),
        products: [],
        banners: [],
        diagnostics: {
          hasUrl: hasValidUrl,
          hasAnonKey: hasValidKey,
          urlPreview,
          storeCount: 0,
          productCount: 0,
          matchedStoreId: "",
          errorMessage:
            err instanceof Error ? err.message : "Failed to connect to Supabase.",
        },
      };
    }
  }

  // Missing or placeholder VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY diagnostic message
  const missingEnvMessage = !supabaseUrl
    ? "VITE_SUPABASE_URL is missing in browser environment."
    : !hasValidUrl
    ? "VITE_SUPABASE_URL is still a placeholder value."
    : !supabaseAnonKey
    ? "VITE_SUPABASE_ANON_KEY is missing in browser environment."
    : "VITE_SUPABASE_ANON_KEY is still a placeholder value.";

  // 2. Fallback check against server-side Supabase proxy (/api/storefront) if available
  try {
    const params = new URLSearchParams();
    if (query.storeId?.trim()) params.set("store_id", query.storeId.trim());
    if (query.storeSlug?.trim()) params.set("store", query.storeSlug.trim());
    if (hostname.trim()) params.set("host", hostname.trim());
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
        diagnostics: {
          hasUrl: hasValidUrl,
          hasAnonKey: hasValidKey,
          urlPreview,
          storeCount: 0,
          productCount: 0,
          matchedStoreId: "",
          errorMessage: `${missingEnvMessage} (/api/storefront returned HTTP ${response.status})`,
        },
      };
    }

    const payload = (await response.json()) as {
      store?: Record<string, unknown> | null;
      storeId?: string;
      storeCount?: number;
      errorMessage?: string | null;
      urlPreview?: string;
      products?: unknown[];
      banners?: unknown[];
      connected?: boolean;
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

    const storeCount =
      typeof payload.storeCount === "number"
        ? payload.storeCount
        : payload.store
        ? 1
        : 0;

    return {
      store,
      products,
      banners,
      diagnostics: {
        hasUrl: hasValidUrl,
        hasAnonKey: hasValidKey,
        urlPreview: hasValidUrl
          ? urlPreview
          : payload.urlPreview && payload.urlPreview !== "(missing)"
          ? payload.urlPreview
          : urlPreview,
        storeCount,
        productCount: products.length,
        matchedStoreId: store.id,
        errorMessage: payload.errorMessage || missingEnvMessage,
      },
    };
  } catch {
    return {
      store: normalizeSupabaseStore(null),
      products: [],
      banners: [],
      diagnostics: {
        hasUrl: hasValidUrl,
        hasAnonKey: hasValidKey,
        urlPreview,
        storeCount: 0,
        productCount: 0,
        matchedStoreId: "",
        errorMessage: missingEnvMessage,
      },
    };
  }
}

/**
 * Fetches live customer orders from Supabase (`orders` table) scoped to customer & store.
 * NEVER returns demo or mock orders.
 */
export async function fetchOrdersFromSupabase(
  customerId: string,
  storeId?: string
): Promise<Order[] | null> {
  if (!customerId) return [];

  if (supabase) {
    try {
      let queryBuilder = supabase
        .from("orders")
        .select("*")
        .eq("customer_id", customerId);
      if (storeId) {
        queryBuilder = queryBuilder.eq("store_id", storeId);
      }
      const { data, error } = await queryBuilder;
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
    if (storeId) params.set("store_id", storeId);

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
  const payload: Order = {
    ...order,
    store_id: order.store_id,
  };

  if (supabase) {
    try {
      await supabase.from("orders").insert([payload]);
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
      body: JSON.stringify(payload),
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
