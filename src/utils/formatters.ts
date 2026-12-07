import { DEFAULT_STORE_SETTINGS } from "../config/storeConfig";
import { Product } from "../types/store";

export function formatTaka(amount: number): string {
  const num = Math.round(Number(amount) || 0);
  return `৳${num.toLocaleString("en-IN")}`;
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
