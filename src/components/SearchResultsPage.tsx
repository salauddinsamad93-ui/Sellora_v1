import React, { useState, useEffect, useMemo } from "react";
import {
  SlidersHorizontal,
  X,
  ArrowLeft,
  ArrowUpDown,
  RotateCcw,
} from "lucide-react";
import { CategoryId, Product, SortOption } from "../types/store";
import {
  extractDynamicSpecFacets,
  productMatchesSpecFilter,
  formatTaka,
} from "../utils/formatters";
import ProductCard from "./ProductCard";

interface SearchResultsPageProps {
  products: Product[];
  searchQuery: string;
  selectedCategory: CategoryId | null;
  onBackHome: () => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export default function SearchResultsPage({
  products,
  searchQuery,
  selectedCategory,
  onBackHome,
  onOpenProduct,
  onQuickAdd,
}: SearchResultsPageProps) {
  const [sortBy, setSortBy] = useState<SortOption>("recommended");
  const [selectedSpecs, setSelectedSpecs] = useState<Record<string, string[]>>({});
  const [maxPriceFilter, setMaxPriceFilter] = useState<number | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // 1. Base matching products from search query or category
  const baseMatches = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory && p.category !== selectedCategory) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const specText = Object.values(p.specs || {})
          .flat()
          .join(" ")
          .toLowerCase();
        const matchesText =
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          specText.includes(q);
        if (!matchesText) return false;
      }
      return true;
    });
  }, [products, searchQuery, selectedCategory]);

  // 2. Dynamically compute available specs & price bounds strictly from baseMatches
  const dynamicFacets = useMemo(
    () => extractDynamicSpecFacets(baseMatches),
    [baseMatches]
  );

  const priceBounds = useMemo(() => {
    if (baseMatches.length === 0) return { min: 0, max: 0 };
    const prices = baseMatches.map((p) => p.selling_price);
    return {
      min: Math.min(...prices),
      max: Math.max(...prices),
    };
  }, [baseMatches]);

  // Reset filters whenever query or category changes so irrelevant options never linger
  useEffect(() => {
    setSelectedSpecs({});
    setMaxPriceFilter(null);
    setSortBy("recommended");
  }, [searchQuery, selectedCategory]);

  // 3. Apply active dynamic spec filters + price filter + sorting
  const filteredAndSorted = useMemo(() => {
    const filtered = baseMatches.filter((product) => {
      if (maxPriceFilter !== null && product.selling_price > maxPriceFilter) {
        return false;
      }
      for (const [specKey, selectedValues] of Object.entries(selectedSpecs)) {
        if (!productMatchesSpecFilter(product, specKey, selectedValues)) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...filtered];
    if (sortBy === "top_selling") {
      sorted.sort((a, b) => b.sold_count - a.sold_count);
    } else if (sortBy === "price_asc") {
      sorted.sort((a, b) => a.selling_price - b.selling_price);
    } else if (sortBy === "price_desc") {
      sorted.sort((a, b) => b.selling_price - a.selling_price);
    } else {
      sorted.sort(
        (a, b) =>
          b.rating * 40 + b.sold_count * 0.2 - (a.rating * 40 + a.sold_count * 0.2)
      );
    }
    return sorted;
  }, [baseMatches, selectedSpecs, maxPriceFilter, sortBy]);

  const toggleSpecValue = (specKey: string, value: string) => {
    setSelectedSpecs((prev) => {
      const current = prev[specKey] || [];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      const updated = { ...prev };
      if (next.length === 0) {
        delete updated[specKey];
      } else {
        updated[specKey] = next;
      }
      return updated;
    });
  };

  const activeFilterCount =
    Object.values(selectedSpecs).reduce((sum, arr) => sum + arr.length, 0) +
    (maxPriceFilter !== null && maxPriceFilter < priceBounds.max ? 1 : 0);

  const resetAllFilters = () => {
    setSelectedSpecs({});
    setMaxPriceFilter(null);
  };

  const facetEntries = Object.entries(dynamicFacets);

  const FilterPanelContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-zinc-950">Filter Specifications</h2>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset ({activeFilterCount})
          </button>
        )}
      </div>

      {/* Dynamic Price Filter — shown only when price varies across matches */}
      {baseMatches.length > 0 && priceBounds.max > priceBounds.min && (
        <div className="border-t border-zinc-100 pt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-zinc-900">Price</span>
            <span className="text-xs font-semibold text-emerald-800 tabular-nums">
              Up to {formatTaka(maxPriceFilter ?? priceBounds.max)}
            </span>
          </div>
          <input
            type="range"
            min={priceBounds.min}
            max={priceBounds.max}
            step={10}
            value={maxPriceFilter ?? priceBounds.max}
            onChange={(e) => setMaxPriceFilter(Number(e.target.value))}
            aria-label="Maximum price filter"
            className="w-full accent-emerald-700 cursor-pointer"
          />
          <div className="flex justify-between text-xs text-zinc-500 tabular-nums">
            <span>{formatTaka(priceBounds.min)}</span>
            <span>{formatTaka(priceBounds.max)}</span>
          </div>
        </div>
      )}

      {/* Context-Aware Spec Filters Generated Strictly from Matching Products */}
      {facetEntries.map(([specKey, options]) => (
        <div key={specKey} className="border-t border-zinc-100 pt-4">
          <h3 className="text-sm font-semibold text-zinc-900 mb-3">{specKey}</h3>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {options.map((opt) => {
              const checked = (selectedSpecs[specKey] || []).includes(opt);
              return (
                <label
                  key={opt}
                  className="flex items-center gap-2.5 cursor-pointer group min-h-[28px]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSpecValue(specKey, opt)}
                    className="w-4 h-4 rounded border-zinc-300 text-emerald-700 focus:ring-emerald-700 cursor-pointer"
                  />
                  <span
                    className={`text-sm transition-colors ${
                      checked
                        ? "font-semibold text-emerald-800"
                        : "text-zinc-600 group-hover:text-zinc-950"
                    }`}
                  >
                    {opt}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  const headingTitle = selectedCategory
    ? selectedCategory
    : `Results for “${searchQuery}”`;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Header Row & Sort Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200/80 mb-6">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-950 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950">
            {headingTitle}
          </h1>
          <p className="text-sm text-zinc-500 tabular-nums">
            Showing {filteredAndSorted.length} of {baseMatches.length} products
            {facetEntries.length > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span>{facetEntries.length} matching spec filters</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {baseMatches.length > 0 && (
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden h-10 px-4 rounded-lg bg-white border border-zinc-300 text-sm font-semibold text-zinc-800 flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4 text-emerald-700" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="text-emerald-700 font-bold tabular-nums">
                  ({activeFilterCount})
                </span>
              )}
            </button>
          )}

          <div className="relative flex items-center flex-1 sm:flex-initial">
            <ArrowUpDown className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="w-full sm:w-auto h-10 pl-9 pr-8 rounded-lg bg-white border border-zinc-300 text-sm font-medium text-zinc-800 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 outline-none cursor-pointer"
            >
              <option value="recommended">Mixed / Recommended</option>
              <option value="top_selling">Top Selling</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Active Filter Controls */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {Object.entries(selectedSpecs).map(([key, values]) =>
            values.map((val) => (
              <button
                key={`${key}-${val}`}
                type="button"
                onClick={() => toggleSpecValue(key, val)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-900 text-xs font-medium transition-colors"
              >
                <span>
                  {key}: {val}
                </span>
                <X className="w-3.5 h-3.5 text-zinc-500" />
              </button>
            ))
          )}
          {maxPriceFilter !== null && maxPriceFilter < priceBounds.max && (
            <button
              type="button"
              onClick={() => setMaxPriceFilter(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-900 text-xs font-medium transition-colors tabular-nums"
            >
              <span>Max Price: {formatTaka(maxPriceFilter)}</span>
              <X className="w-3.5 h-3.5 text-zinc-500" />
            </button>
          )}
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-xs font-semibold text-emerald-700 hover:underline px-2 py-1"
          >
            Clear all
          </button>
        </div>
      )}

      {baseMatches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-10 text-center space-y-3">
          <p className="text-lg font-bold text-zinc-900">
            No products matched your search
          </p>
          <p className="text-sm text-zinc-500 max-w-md mx-auto">
            Try searching for &ldquo;Shirt&rdquo;, &ldquo;Charger Fan&rdquo;,
            &ldquo;Kettle&rdquo;, or &ldquo;Trimmer&rdquo;, or browse departments on
            the homepage.
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors"
          >
            Back to Homepage
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Context-Aware Filter Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 bg-white rounded-xl border border-zinc-200/90 p-5 sticky top-20">
            {FilterPanelContent}
          </aside>

          {/* Filtered Results Grid */}
          <div className="lg:col-span-9">
            {filteredAndSorted.length === 0 ? (
              <div className="bg-white rounded-xl border border-zinc-200 p-10 text-center space-y-3">
                <p className="font-semibold text-zinc-900">
                  No products match this combination of specifications
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6">
                {filteredAndSorted.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onOpenProduct={onOpenProduct}
                    onQuickAdd={onQuickAdd}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Slide-Over Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[2px]"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div className="relative ml-auto w-80 max-w-[85vw] bg-white h-full p-5 overflow-y-auto shadow-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-200">
                <span className="font-bold text-zinc-950">Filters</span>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  aria-label="Close filters"
                  className="p-2 rounded-lg hover:bg-zinc-100 text-zinc-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {FilterPanelContent}
            </div>

            <button
              type="button"
              onClick={() => setMobileFilterOpen(false)}
              className="mt-6 w-full py-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm tabular-nums"
            >
              Show {filteredAndSorted.length} Products
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
