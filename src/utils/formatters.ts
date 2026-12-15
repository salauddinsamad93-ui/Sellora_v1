import { DEFAULT_STORE_SETTINGS } from "../config/storeConfig";
import { Product, StoreInfo } from "../types/store";

export function formatTaka(amount: number): string {
  const num = Math.round(Number(amount) || 0);
  return `৳${num.toLocaleString("en-IN")}`;
}

export function getFlashSaleStockProgress(product: Product): {
  remainingStock: number;
  claimedPercent: number;
} {
  const remainingStock =
    typeof product.stock === "number" && Number.isFinite(product.stock)
      ? Math.max(0, product.stock)
      : 12;

  if (remainingStock === 0) {
    return { remainingStock: 0, claimedPercent: 100 };
  }

  const sold = Math.max(0, Number(product.sold_count) || 0);
  const claimedPercent =
    sold > 0
      ? Math.min(
          94,
          Math.max(55, Math.round((sold / (sold + remainingStock)) * 100))
        )
      : Math.min(94, Math.max(55, 100 - remainingStock * 2));

  return { remainingStock, claimedPercent };
}

export function isProductFreeDelivery(
  product: Product,
  store?: StoreInfo
): boolean {
  if (product.free_delivery) return true;
  if (
    store &&
    (store.deliveryInsideDhaka === 0 || store.deliveryOutsideDhaka === 0)
  ) {
    return true;
  }

  if (product.specs && typeof product.specs === "object") {
    for (const [k, v] of Object.entries(product.specs)) {
      const text = `${k} ${Array.isArray(v) ? v.join(" ") : String(v)}`.toLowerCase();
      if (
        text.includes("free delivery") ||
        text.includes("free shipping") ||
        text.includes("ফ্রি ডেলিভারি")
      ) {
        return true;
      }
    }
  }

  if (
    store &&
    store.advancePaymentDiscount > 0 &&
    product.compare_at_price > product.selling_price
  ) {
    return true;
  }

  return false;
}

export function normalizeBDPhone(phone: string): string {
  return (phone || "").replace(/[\s-]/g, "");
}

export function validateBDPhone(phone: string): boolean {
  const cleaned = normalizeBDPhone(phone);
  return /^01[3-9]\d{8}$/.test(cleaned);
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((email || "").trim());
}

export function calculateDeliveryFee(
  district?: string,
  fees: { insideDhaka: number; outsideDhaka: number } = DEFAULT_STORE_SETTINGS.deliveryFees
): number {
  if (!district) return fees.insideDhaka;
  const normalized = district.trim().toLowerCase();
  return normalized === "dhaka" ? fees.insideDhaka : fees.outsideDhaka;
}

export function isInsideDhaka(district?: string): boolean {
  if (!district) return true;
  return district.trim().toLowerCase() === "dhaka";
}

/**
 * Dynamically extracts filterable specification facets strictly from matching products' `specs` JSON.
 * Never returns empty or irrelevant facets.
 */
export function extractDynamicSpecFacets(
  products: Product[]
): Record<string, string[]> {
  const facetMap: Record<string, Set<string>> = {};

  products.forEach((product) => {
    if (!product.specs || typeof product.specs !== "object") return;
    Object.entries(product.specs).forEach(([specKey, specVal]) => {
      if (!facetMap[specKey]) {
        facetMap[specKey] = new Set<string>();
      }
      if (Array.isArray(specVal)) {
        specVal.forEach((v) => {
          const str = String(v).trim();
          if (str) facetMap[specKey].add(str);
        });
      } else if (specVal !== null && specVal !== undefined) {
        const str = String(specVal).trim();
        if (str) facetMap[specKey].add(str);
      }
    });
  });

  const facets: Record<string, string[]> = {};
  Object.entries(facetMap).forEach(([key, set]) => {
    if (set.size > 0) {
      facets[key] = Array.from(set).sort((a, b) => a.localeCompare(b));
    }
  });
  return facets;
}

export function productMatchesSpecFilter(
  product: Product,
  specKey: string,
  selectedValues: string[]
): boolean {
  if (!selectedValues || selectedValues.length === 0) return true;
  const val = product?.specs?.[specKey];
  if (val === undefined || val === null) return false;

  if (Array.isArray(val)) {
    return val.some((item) => selectedValues.includes(String(item)));
  }
  return selectedValues.includes(String(val));
}
