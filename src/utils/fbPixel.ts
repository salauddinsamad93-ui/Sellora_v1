interface FbqFn {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: (...args: unknown[]) => void;
  loaded: boolean;
  version: string;
}

declare global {
  interface Window {
    fbq?: FbqFn;
    _fbq?: unknown;
  }
}

const initializedPixelIds = new Set<string>();
const trackedPageViews = new Set<string>();

function sanitizePixelId(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return "";
  const clean = raw.trim();
  return /^\d{5,25}$/.test(clean) ? clean : "";
}

function ensureFbqLoaded(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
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

    const existingScript = document.querySelector(
      'script[data-vexiso-fb-pixel="true"]'
    );
    if (!existingScript) {
      const script = document.createElement("script");
      script.async = true;
      script.src = "https://connect.facebook.net/en_US/fbevents.js";
      script.setAttribute("data-vexiso-fb-pixel", "true");
      document.head.appendChild(script);
    }
  }
  return Boolean(window.fbq);
}

export function initFacebookPixel(
  rawPixelId?: string | null,
  pageKey = "default"
): boolean {
  const pixelId = sanitizePixelId(rawPixelId);
  if (!pixelId) return false;
  if (!ensureFbqLoaded() || !window.fbq) return false;

  if (!initializedPixelIds.has(pixelId)) {
    window.fbq("init", pixelId);
    initializedPixelIds.add(pixelId);
  }

  const pvKey = `${pixelId}:${pageKey}`;
  if (!trackedPageViews.has(pvKey)) {
    window.fbq("track", "PageView");
    trackedPageViews.add(pvKey);
  }

  return true;
}

export function trackFacebookPixelInitiateCheckout(params: {
  pixelId?: string | null;
  value: number;
  currency?: string;
  contentName?: string;
  contentIds?: string[];
  numItems?: number;
}): void {
  const pixelId = sanitizePixelId(params.pixelId);
  if (!pixelId) return;
  if (!ensureFbqLoaded() || !window.fbq) return;

  if (!initializedPixelIds.has(pixelId)) {
    window.fbq("init", pixelId);
    initializedPixelIds.add(pixelId);
  }

  const payload: Record<string, unknown> = {
    content_name: params.contentName || "Product Offer",
    value: Math.max(0, Number(params.value) || 0),
    currency: params.currency || "BDT",
    num_items: Math.max(1, Number(params.numItems) || 1),
  };

  if (params.contentIds && params.contentIds.length > 0) {
    payload.content_ids = params.contentIds;
    payload.content_type = "product";
  }

  window.fbq("track", "InitiateCheckout", payload);
}

export function trackFacebookPixelPurchase(params: {
  pixelId?: string | null;
  value: number;
  currency?: string;
  contentIds?: string[];
  contentName?: string;
  numItems?: number;
  orderCode?: string;
}): void {
  const pixelId = sanitizePixelId(params.pixelId);
  if (!pixelId) return;
  if (!ensureFbqLoaded() || !window.fbq) return;

  if (!initializedPixelIds.has(pixelId)) {
    window.fbq("init", pixelId);
    initializedPixelIds.add(pixelId);
  }

  const payload: Record<string, unknown> = {
    content_name: params.contentName || "Product Offer",
    value: Math.max(0, Number(params.value) || 0),
    currency: params.currency || "BDT",
    content_type: "product",
    num_items: Math.max(1, Number(params.numItems) || 1),
  };

  if (params.contentIds && params.contentIds.length > 0) {
    payload.content_ids = params.contentIds;
  }

  if (params.orderCode) {
    window.fbq("track", "Purchase", payload, { eventID: params.orderCode });
  } else {
    window.fbq("track", "Purchase", payload);
  }
}
