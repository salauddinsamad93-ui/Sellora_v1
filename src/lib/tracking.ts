import type {
  CartItem,
  LandingPageRecord,
  OrderItem,
  Product,
  StoreInfo,
} from "../types/store";

export interface TrackingConfig {
  fbPixelId?: string;
  tiktokPixelId?: string;
  ga4MeasurementId?: string;
  gtmContainerId?: string;
  customPixelCode?: string;
}

export interface TrackingLineItem {
  id: string;
  name: string;
  category?: string;
  variant?: string;
  price: number;
  quantity: number;
}

export type TrackingItemInput =
  | Product
  | CartItem
  | OrderItem
  | {
      id?: string;
      product_id?: string;
      name: string;
      category?: string;
      variant?: string;
      variant_label?: string;
      price?: number;
      selling_price?: number;
      unit_price?: number;
      final_agreed_price?: number;
      quantity?: number;
    };

interface FbqFn {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: (...args: unknown[]) => void;
  loaded: boolean;
  version: string;
}

interface TtqApi {
  methods?: string[];
  _i?: Record<string, unknown[] & { _u?: string }>;
  _t?: Record<string, number>;
  _o?: Record<string, Record<string, unknown>>;
  _e?: unknown[];
  page: (...args: unknown[]) => void;
  track: (event: string, payload?: Record<string, unknown>, opts?: Record<string, unknown>) => void;
  identify: (...args: unknown[]) => void;
  instances: (id: string) => TtqApi;
  load: (id: string, opts?: Record<string, unknown>) => void;
  setAndDefer: (target: Record<string, unknown>, method: string) => void;
  instance: (id: string) => TtqApi;
  [key: string]: unknown;
}

declare global {
  interface Window {
    fbq?: FbqFn;
    _fbq?: unknown;
    ttq?: TtqApi;
    TiktokAnalyticsObject?: string;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const DEFAULT_CURRENCY = "BDT";

const initializedFbIds = new Set<string>();
const initializedTiktokIds = new Set<string>();
const initializedGa4Ids = new Set<string>();
const initializedGtmIds = new Set<string>();
const injectedCustomCodeKeys = new Set<string>();
const trackedPageViewKeys = new Set<string>();

let activeConfig: TrackingConfig = {};

function sanitizeFbPixelId(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return "";
  const clean = raw.trim();
  return /^\d{5,25}$/.test(clean) ? clean : "";
}

function sanitizeTiktokPixelId(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return "";
  const clean = raw.trim();
  return /^[A-Za-z0-9_-]{5,40}$/.test(clean) ? clean : "";
}

function sanitizeGa4Id(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return "";
  const clean = raw.trim().toUpperCase();
  return /^(G|GT|AW|UA)-[A-Z0-9-]{4,24}$/.test(clean) ? clean : "";
}

function sanitizeGtmId(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return "";
  const clean = raw.trim().toUpperCase();
  return /^GTM-[A-Z0-9]{4,20}$/.test(clean) ? clean : "";
}

function isSafeScriptSrc(rawSrc: string): string | null {
  try {
    const parsed = new URL(rawSrc.trim(), window.location.origin);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function ensureFacebookPixelInitialized(rawId?: string): boolean {
  const pixelId = sanitizeFbPixelId(rawId);
  if (!pixelId || typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  if (!window.fbq) {
    const fbqShim = function (...args: unknown[]) {
      if (fbqShim.callMethod) {
        fbqShim.callMethod(...args);
      } else {
        fbqShim.queue.push(args);
      }
    } as FbqFn;
    if (!window._fbq) {
      window._fbq = fbqShim;
    }
    fbqShim.push = fbqShim;
    fbqShim.loaded = true;
    fbqShim.version = "2.0";
    fbqShim.queue = [];
    window.fbq = fbqShim;
  }

  if (!document.querySelector('script[data-vexiso-tracking="fb"]')) {
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    script.setAttribute("data-vexiso-tracking", "fb");
    document.head.appendChild(script);
  }

  if (!initializedFbIds.has(pixelId)) {
    window.fbq("init", pixelId);
    initializedFbIds.add(pixelId);
  }

  return true;
}

function ensureTikTokStub(): TtqApi | null {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  if (!window.ttq) {
    window.TiktokAnalyticsObject = "ttq";
    const ttqObj = [] as unknown as Record<string, unknown>;
    const methods = [
      "page",
      "track",
      "identify",
      "instances",
      "debug",
      "on",
      "off",
      "once",
      "ready",
      "alias",
      "group",
      "enableCookie",
      "disableCookie",
      "holdConsent",
      "revokeConsent",
      "grantConsent",
    ];
    ttqObj.methods = methods;
    ttqObj.setAndDefer = function (target: Record<string, unknown>, method: string) {
      target[method] = function (...args: unknown[]) {
        (target as unknown as unknown[]).push([method, ...args]);
      };
    };
    for (let i = 0; i < methods.length; i++) {
      (ttqObj.setAndDefer as (t: Record<string, unknown>, m: string) => void)(
        ttqObj,
        methods[i]
      );
    }
    ttqObj.instance = function (id: string) {
      const inst = ((ttqObj._i as Record<string, unknown[]>)?.[id] || []) as unknown as Record<
        string,
        unknown
      >;
      for (let i = 0; i < methods.length; i++) {
        (ttqObj.setAndDefer as (t: Record<string, unknown>, m: string) => void)(
          inst,
          methods[i]
        );
      }
      return inst as unknown as TtqApi;
    };
    ttqObj.load = function (pixelId: string, opts?: Record<string, unknown>) {
      const baseUrl = "https://analytics.tiktok.com/i18n/pixel/events.js";
      const iMap = (ttqObj._i as Record<string, unknown[] & { _u?: string }>) || {};
      ttqObj._i = iMap;
      iMap[pixelId] = [];
      iMap[pixelId]._u = baseUrl;
      const tMap = (ttqObj._t as Record<string, number>) || {};
      ttqObj._t = tMap;
      tMap[pixelId] = Date.now();
      const oMap = (ttqObj._o as Record<string, Record<string, unknown>>) || {};
      ttqObj._o = oMap;
      oMap[pixelId] = opts || {};

      const selector = `script[data-vexiso-tracking="tiktok"][data-pixel-id="${pixelId}"]`;
      if (!document.querySelector(selector)) {
        const script = document.createElement("script");
        script.type = "text/javascript";
        script.async = true;
        script.src = `${baseUrl}?sdkid=${encodeURIComponent(pixelId)}&lib=ttq`;
        script.setAttribute("data-vexiso-tracking", "tiktok");
        script.setAttribute("data-pixel-id", pixelId);
        document.head.appendChild(script);
      }
    };

    window.ttq = ttqObj as unknown as TtqApi;
  }

  return window.ttq;
}

function ensureTikTokPixelInitialized(rawId?: string): boolean {
  const pixelId = sanitizeTiktokPixelId(rawId);
  if (!pixelId) return false;
  const ttq = ensureTikTokStub();
  if (!ttq) return false;

  if (!initializedTiktokIds.has(pixelId)) {
    ttq.load(pixelId);
    initializedTiktokIds.add(pixelId);
  }
  return true;
}

function ensureDataLayer(): unknown[] | null {
  if (typeof window === "undefined") return null;
  if (!Array.isArray(window.dataLayer)) {
    window.dataLayer = [];
  }
  return window.dataLayer;
}

function ensureGa4Initialized(rawId?: string): boolean {
  const measurementId = sanitizeGa4Id(rawId);
  if (
    !measurementId ||
    typeof window === "undefined" ||
    typeof document === "undefined"
  ) {
    return false;
  }

  const dataLayer = ensureDataLayer();
  if (!dataLayer) return false;

  if (!window.gtag) {
    // gtag.js expects the native `arguments` object pushed into dataLayer
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      dataLayer.push(arguments);
    };
    window.gtag("js", new Date());
  }

  if (
    !document.querySelector(
      `script[data-vexiso-tracking="ga4"][data-measurement-id="${measurementId}"]`
    )
  ) {
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
      measurementId
    )}`;
    script.setAttribute("data-vexiso-tracking", "ga4");
    script.setAttribute("data-measurement-id", measurementId);
    document.head.appendChild(script);
  }

  if (!initializedGa4Ids.has(measurementId)) {
    window.gtag("config", measurementId, { send_page_view: false });
    initializedGa4Ids.add(measurementId);
  }

  return true;
}

function ensureGtmInitialized(rawId?: string): boolean {
  const containerId = sanitizeGtmId(rawId);
  if (
    !containerId ||
    typeof window === "undefined" ||
    typeof document === "undefined"
  ) {
    return false;
  }

  const dataLayer = ensureDataLayer();
  if (!dataLayer) return false;

  if (!initializedGtmIds.has(containerId)) {
    dataLayer.push({
      "gtm.start": Date.now(),
      event: "gtm.js",
    });

    if (
      !document.querySelector(
        `script[data-vexiso-tracking="gtm"][data-container-id="${containerId}"]`
      )
    ) {
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(
        containerId
      )}`;
      script.setAttribute("data-vexiso-tracking", "gtm");
      script.setAttribute("data-container-id", containerId);
      document.head.appendChild(script);
    }

    initializedGtmIds.add(containerId);
  }

  return true;
}

const SAFE_SCRIPT_ATTRS = new Set([
  "async",
  "defer",
  "type",
  "crossorigin",
  "referrerpolicy",
  "nomodule",
  "charset",
  "id",
]);

function injectCustomPixelCode(rawCode?: string): boolean {
  if (
    !rawCode ||
    typeof rawCode !== "string" ||
    typeof window === "undefined" ||
    typeof document === "undefined"
  ) {
    return false;
  }

  const trimmed = rawCode.trim();
  if (!trimmed) return false;
  if (injectedCustomCodeKeys.has(trimmed)) return true;
  injectedCustomCodeKeys.add(trimmed);

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, "text/html");

    // 1. Safely append domain/site verification <meta> tags if included
    const metas = doc.querySelectorAll("meta[name][content]");
    metas.forEach((metaEl) => {
      const name = (metaEl.getAttribute("name") || "").trim();
      const content = (metaEl.getAttribute("content") || "").trim();
      if (!name || !content) return;
      if (
        !document.head.querySelector(
          `meta[name="${CSS.escape(name)}"][content="${CSS.escape(content)}"]`
        )
      ) {
        const nextMeta = document.createElement("meta");
        nextMeta.setAttribute("name", name);
        nextMeta.setAttribute("content", content);
        nextMeta.setAttribute("data-vexiso-custom-pixel", "true");
        document.head.appendChild(nextMeta);
      }
    });

    // 2. Parse <script> tags into real DOM <script> nodes in document.head
    const scripts = doc.querySelectorAll("script");
    if (scripts.length > 0) {
      scripts.forEach((oldScript) => {
        const srcAttr = oldScript.getAttribute("src");
        const inlineCode = oldScript.textContent || "";

        if (srcAttr) {
          const safeSrc = isSafeScriptSrc(srcAttr);
          if (!safeSrc) return;

          const newScript = document.createElement("script");
          Array.from(oldScript.attributes).forEach((attr) => {
            const attrName = attr.name.toLowerCase();
            if (
              attrName.startsWith("on") ||
              attrName === "src"
            ) {
              return;
            }
            if (SAFE_SCRIPT_ATTRS.has(attrName) || attrName.startsWith("data-")) {
              newScript.setAttribute(attr.name, attr.value);
            }
          });
          newScript.src = safeSrc;
          if (!oldScript.hasAttribute("async")) {
            newScript.async = true;
          }
          newScript.setAttribute("data-vexiso-custom-pixel", "true");
          document.head.appendChild(newScript);
        } else if (inlineCode.trim()) {
          const newScript = document.createElement("script");
          const scriptType = oldScript.getAttribute("type");
          if (scriptType && !scriptType.toLowerCase().includes("html")) {
            newScript.type = scriptType;
          }
          newScript.textContent = inlineCode;
          newScript.setAttribute("data-vexiso-custom-pixel", "true");
          document.head.appendChild(newScript);
        }
      });
      return true;
    }

    // 3. Fallback if seller pasted raw JS without wrapping <script>...</script> tags
    if (!trimmed.startsWith("<")) {
      const rawScript = document.createElement("script");
      rawScript.textContent = trimmed;
      rawScript.setAttribute("data-vexiso-custom-pixel", "true");
      document.head.appendChild(rawScript);
      return true;
    }
  } catch {
    // ignore malformed custom snippets safely
  }

  return false;
}

export function mergeTrackingConfig(
  store?: Partial<StoreInfo> | null,
  landingPage?: Partial<LandingPageRecord> | null
): TrackingConfig {
  const fbPixelId =
    sanitizeFbPixelId(landingPage?.fb_pixel_id) ||
    sanitizeFbPixelId(store?.storePixelId) ||
    undefined;

  const tiktokPixelId =
    sanitizeTiktokPixelId(landingPage?.tiktok_pixel_id) ||
    sanitizeTiktokPixelId(store?.tiktokPixelId) ||
    undefined;

  const ga4MeasurementId =
    sanitizeGa4Id(landingPage?.ga4_measurement_id) ||
    sanitizeGa4Id(store?.ga4MeasurementId) ||
    undefined;

  const gtmContainerId =
    sanitizeGtmId(landingPage?.gtm_container_id) ||
    sanitizeGtmId(store?.gtmContainerId) ||
    undefined;

  const customPixelCode =
    (landingPage?.custom_pixel_code && landingPage.custom_pixel_code.trim()) ||
    (store?.customPixelCode && store.customPixelCode.trim()) ||
    undefined;

  return {
    fbPixelId,
    tiktokPixelId,
    ga4MeasurementId,
    gtmContainerId,
    customPixelCode,
  };
}

export function initTrackingPixels(config: TrackingConfig): TrackingConfig {
  const normalized: TrackingConfig = {
    fbPixelId: sanitizeFbPixelId(config.fbPixelId) || undefined,
    tiktokPixelId: sanitizeTiktokPixelId(config.tiktokPixelId) || undefined,
    ga4MeasurementId: sanitizeGa4Id(config.ga4MeasurementId) || undefined,
    gtmContainerId: sanitizeGtmId(config.gtmContainerId) || undefined,
    customPixelCode: config.customPixelCode?.trim() || undefined,
  };

  activeConfig = normalized;

  if (normalized.fbPixelId) {
    ensureFacebookPixelInitialized(normalized.fbPixelId);
  }
  if (normalized.tiktokPixelId) {
    ensureTikTokPixelInitialized(normalized.tiktokPixelId);
  }
  if (normalized.ga4MeasurementId) {
    ensureGa4Initialized(normalized.ga4MeasurementId);
  }
  if (normalized.gtmContainerId) {
    ensureGtmInitialized(normalized.gtmContainerId);
  }
  if (normalized.customPixelCode) {
    injectCustomPixelCode(normalized.customPixelCode);
  }

  return activeConfig;
}

function normalizeTrackingItem(
  input: TrackingItemInput,
  qtyOverride?: number
): TrackingLineItem {
  const raw = input as Record<string, unknown>;
  const id = String(raw.product_id || raw.id || "item").trim() || "item";
  const name = String(raw.name || "Product").trim() || "Product";
  const category =
    typeof raw.category === "string" && raw.category.trim()
      ? raw.category.trim()
      : undefined;
  const variant =
    typeof raw.variant_label === "string" && raw.variant_label.trim()
      ? raw.variant_label.trim()
      : typeof raw.variant === "string" && raw.variant.trim()
      ? raw.variant.trim()
      : undefined;

  const rawPrice =
    raw.final_agreed_price ?? raw.unit_price ?? raw.selling_price ?? raw.price ?? 0;
  const price = Math.max(0, Number(rawPrice) || 0);

  const rawQty = qtyOverride ?? raw.quantity ?? 1;
  const quantity = Math.max(1, Math.round(Number(rawQty) || 1));

  return {
    id,
    name,
    category,
    variant,
    price,
    quantity,
  };
}

function hasFbTracking(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.fbq === "function" &&
    (Boolean(activeConfig.fbPixelId) || Boolean(activeConfig.customPixelCode))
  );
}

function hasTiktokTracking(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.ttq) &&
    (Boolean(activeConfig.tiktokPixelId) || Boolean(activeConfig.customPixelCode))
  );
}

function hasGa4Tracking(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.gtag === "function" &&
    (Boolean(activeConfig.ga4MeasurementId) || Boolean(activeConfig.customPixelCode))
  );
}

function hasGtmTracking(): boolean {
  return (
    typeof window !== "undefined" &&
    Array.isArray(window.dataLayer) &&
    (Boolean(activeConfig.gtmContainerId) || Boolean(activeConfig.customPixelCode))
  );
}

function toGa4Items(items: TrackingLineItem[]) {
  return items.map((item) => ({
    item_id: item.id,
    item_name: item.name,
    item_category: item.category,
    item_variant: item.variant,
    price: item.price,
    quantity: item.quantity,
  }));
}

function toTiktokContents(items: TrackingLineItem[]) {
  return items.map((item) => ({
    content_id: item.id,
    content_name: item.name,
    content_category: item.category,
    content_type: "product",
    price: item.price,
    quantity: item.quantity,
  }));
}

export function trackPageView(pageKey?: string): void {
  if (typeof window === "undefined") return;

  const dedupeKey = pageKey
    ? `${activeConfig.fbPixelId || ""}|${activeConfig.tiktokPixelId || ""}|${
        activeConfig.ga4MeasurementId || ""
      }|${activeConfig.gtmContainerId || ""}|${pageKey}`
    : null;

  if (dedupeKey) {
    if (trackedPageViewKeys.has(dedupeKey)) return;
    trackedPageViewKeys.add(dedupeKey);
  }

  const pageLocation = window.location.href;
  const pageTitle = document.title;

  if (hasFbTracking() && window.fbq) {
    window.fbq("track", "PageView");
  }

  if (hasTiktokTracking() && window.ttq) {
    window.ttq.page();
  }

  if (hasGa4Tracking() && window.gtag) {
    window.gtag("event", "page_view", {
      page_location: pageLocation,
      page_title: pageTitle,
    });
  }

  if (hasGtmTracking() && window.dataLayer) {
    window.dataLayer.push({
      event: "page_view",
      page_location: pageLocation,
      page_title: pageTitle,
    });
  }
}

export function trackViewContent(product: TrackingItemInput): void {
  if (typeof window === "undefined") return;
  const item = normalizeTrackingItem(product, 1);

  if (hasFbTracking() && window.fbq) {
    window.fbq("track", "ViewContent", {
      content_ids: [item.id],
      content_name: item.name,
      content_category: item.category,
      content_type: "product",
      value: item.price,
      currency: DEFAULT_CURRENCY,
    });
  }

  if (hasTiktokTracking() && window.ttq) {
    window.ttq.track("ViewContent", {
      contents: toTiktokContents([item]),
      content_id: item.id,
      content_name: item.name,
      content_type: "product",
      value: item.price,
      currency: DEFAULT_CURRENCY,
    });
  }

  if (hasGa4Tracking() && window.gtag) {
    window.gtag("event", "view_item", {
      currency: DEFAULT_CURRENCY,
      value: item.price,
      items: toGa4Items([item]),
    });
  }

  if (hasGtmTracking() && window.dataLayer) {
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push({
      event: "view_item",
      ecommerce: {
        currency: DEFAULT_CURRENCY,
        value: item.price,
        items: toGa4Items([item]),
      },
    });
  }
}

export function trackAddToCart(itemInput: TrackingItemInput, qty = 1): void {
  if (typeof window === "undefined") return;
  const item = normalizeTrackingItem(itemInput, qty);
  const value = Math.max(0, Number((item.price * item.quantity).toFixed(2)));

  if (hasFbTracking() && window.fbq) {
    window.fbq("track", "AddToCart", {
      content_ids: [item.id],
      content_name: item.name,
      content_category: item.category,
      content_type: "product",
      value,
      currency: DEFAULT_CURRENCY,
      num_items: item.quantity,
    });
  }

  if (hasTiktokTracking() && window.ttq) {
    window.ttq.track("AddToCart", {
      contents: toTiktokContents([item]),
      content_id: item.id,
      content_name: item.name,
      content_type: "product",
      value,
      currency: DEFAULT_CURRENCY,
      quantity: item.quantity,
    });
  }

  if (hasGa4Tracking() && window.gtag) {
    window.gtag("event", "add_to_cart", {
      currency: DEFAULT_CURRENCY,
      value,
      items: toGa4Items([item]),
    });
  }

  if (hasGtmTracking() && window.dataLayer) {
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push({
      event: "add_to_cart",
      ecommerce: {
        currency: DEFAULT_CURRENCY,
        value,
        items: toGa4Items([item]),
      },
    });
  }
}

export function trackInitiateCheckout(
  itemsInput: TrackingItemInput[],
  total: number
): void {
  if (typeof window === "undefined") return;
  const items = itemsInput.map((it) => normalizeTrackingItem(it));
  const value = Math.max(0, Number(total) || 0);
  const numItems = items.reduce((sum, it) => sum + it.quantity, 0) || 1;
  const contentIds = items.map((it) => it.id).filter(Boolean);
  const contentName =
    items
      .map((it) => it.name)
      .join(", ")
      .slice(0, 120) || "Checkout";

  if (hasFbTracking() && window.fbq) {
    window.fbq("track", "InitiateCheckout", {
      content_ids: contentIds,
      content_name: contentName,
      content_type: "product",
      value,
      currency: DEFAULT_CURRENCY,
      num_items: numItems,
    });
  }

  if (hasTiktokTracking() && window.ttq) {
    window.ttq.track("InitiateCheckout", {
      contents: toTiktokContents(items),
      value,
      currency: DEFAULT_CURRENCY,
    });
  }

  if (hasGa4Tracking() && window.gtag) {
    window.gtag("event", "begin_checkout", {
      currency: DEFAULT_CURRENCY,
      value,
      items: toGa4Items(items),
    });
  }

  if (hasGtmTracking() && window.dataLayer) {
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push({
      event: "begin_checkout",
      ecommerce: {
        currency: DEFAULT_CURRENCY,
        value,
        items: toGa4Items(items),
      },
    });
  }
}

export function trackPurchase(
  orderId: string,
  itemsInput: TrackingItemInput[],
  grandTotal: number
): void {
  if (typeof window === "undefined") return;
  const items = itemsInput.map((it) => normalizeTrackingItem(it));
  const value = Math.max(0, Number(grandTotal) || 0);
  const numItems = items.reduce((sum, it) => sum + it.quantity, 0) || 1;
  const contentIds = items.map((it) => it.id).filter(Boolean);
  const contentName =
    items
      .map((it) => it.name)
      .join(", ")
      .slice(0, 120) || "Order Purchase";
  const cleanOrderId = String(orderId || "").trim() || `ORD-${Date.now()}`;

  if (hasFbTracking() && window.fbq) {
    window.fbq(
      "track",
      "Purchase",
      {
        content_ids: contentIds,
        content_name: contentName,
        content_type: "product",
        value,
        currency: DEFAULT_CURRENCY,
        num_items: numItems,
      },
      { eventID: cleanOrderId }
    );
  }

  if (hasTiktokTracking() && window.ttq) {
    window.ttq.track("CompletePayment", {
      contents: toTiktokContents(items),
      value,
      currency: DEFAULT_CURRENCY,
      order_id: cleanOrderId,
    });
  }

  if (hasGa4Tracking() && window.gtag) {
    window.gtag("event", "purchase", {
      transaction_id: cleanOrderId,
      currency: DEFAULT_CURRENCY,
      value,
      items: toGa4Items(items),
    });
  }

  if (hasGtmTracking() && window.dataLayer) {
    window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push({
      event: "purchase",
      ecommerce: {
        transaction_id: cleanOrderId,
        currency: DEFAULT_CURRENCY,
        value,
        items: toGa4Items(items),
      },
    });
  }
}
