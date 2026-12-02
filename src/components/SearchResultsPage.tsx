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

  useEffect(() => {
    setSelectedSpecs({});
    setMaxPriceFilter(null);
    setSortBy("recommended");
  }, [searchQuery, selectedCategory]);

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
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-zinc-950">Filters</h2>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-xs font-semibold text-[#F85606] hover:underline flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset ({activeFilterCount})
          </button>
        )}
      </div>

      {/* Dynamic Price Filter */}
      {baseMatches.length > 0 && priceBounds.max > priceBounds.min && (
        <div className="border-t border-zinc-100 pt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-900 uppercase tracking-wide">
              Price
            </span>
            <span className="text-xs font-bold text-[#F85606] tabular-nums">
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
            className="w-full accent-[#F85606] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-zinc-500 tabular-nums">
            <span>{formatTaka(priceBounds.min)}</span>
            <span>{formatTaka(priceBounds.max)}</span>
          </div>
        </div>
      )}

      {/* Context-Aware Dynamic Spec Filters */}
      {facetEntries.map(([specKey, options]) => (
        <div key={specKey} className="border-t border-zinc-100 pt-4">
          <h3 className="text-xs font-bold text-zinc-900 mb-2.5">{specKey}</h3>
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {options.map((opt) => {
              const checked = (selectedSpecs[specKey] || []).includes(opt);
              return (
                <label
                  key={opt}
                  className="flex items-center gap-2 cursor-pointer group min-h-[26px]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSpecValue(specKey, opt)}
                    className="w-4 h-4 rounded border-zinc-300 accent-[#F85606] cursor-pointer"
                  />
                  <span
                    className={`text-xs sm:text-[13px] transition-colors ${
                      checked
                        ? "font-semibold text-[#F85606]"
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
    : `Search results for “${searchQuery}”`;

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-5 py-4 sm:py-6">
      {/* Top Bar */}
      <div className="bg-white rounded-xl border border-zinc-200/80 px-4 py-3.5 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-[#F85606] mb-1 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </button>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-950">
            {headingTitle}
          </h1>
          <p className="text-xs text-zinc-500 tabular-nums mt-0.5">
            {filteredAndSorted.length} of {baseMatches.length} items found
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {baseMatches.length > 0 && (
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden h-9 px-3.5 rounded-lg bg-[#f5f5f5] border border-zinc-300 text-xs font-semibold text-zinc-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#F85606]" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="text-[#F85606] font-bold tabular-nums">
                  ({activeFilterCount})
                </span>
              )}
            </button>
          )}

          <div className="relative flex items-center flex-1 sm:flex-initial">
            <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 absolute left-3 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="w-full sm:w-auto h-9 pl-8 pr-7 rounded-lg bg-[#f5f5f5] border border-zinc-300 text-xs sm:text-sm font-medium text-zinc-800 focus:border-[#F85606] outline-none cursor-pointer"
            >
              <option value="recommended">Mixed / Recommended</option>
              <option value="top_selling">Top Selling</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Active Filter Removers */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mb-4">
          {Object.entries(selectedSpecs).map(([key, values]) =>
            values.map((val) => (
              <button
                key={`${key}-${val}`}
                type="button"
                onClick={() => toggleSpecValue(key, val)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-orange-200 text-zinc-900 text-xs font-medium hover:border-[#F85606] transition-colors"
              >
                <span>
                  {key}: {val}
                </span>
                <X className="w-3 h-3 text-[#F85606]" />
              </button>
            ))
          )}
          {maxPriceFilter !== null && maxPriceFilter < priceBounds.max && (
            <button
              type="button"
              onClick={() => setMaxPriceFilter(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-orange-200 text-zinc-900 text-xs font-medium tabular-nums"
            >
              <span>Max: {formatTaka(maxPriceFilter)}</span>
              <X className="w-3 h-3 text-[#F85606]" />
            </button>
          )}
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-xs font-semibold text-[#F85606] hover:underline px-2 py-1"
          >
            Clear all
          </button>
        </div>
      )}

      {baseMatches.length === 0 ? (
        <div className="bg-white rounded-xl border border-zinc-200/80 p-10 text-center space-y-3">
          <p className="text-base font-bold text-zinc-900">
            No products matched your search
          </p>
          <p className="text-sm text-zinc-500 max-w-md mx-auto">
            Try searching for &ldquo;Shirt&rdquo;, &ldquo;Charger Fan&rdquo;,
            &ldquo;Kettle&rdquo;, or &ldquo;Trimmer&rdquo;.
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F85606] text-white text-sm font-semibold hover:bg-[#e04a02] transition-colors"
          >
            Back to Home
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-4 items-start">
          {/* Desktop Context-Aware Filter Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 bg-white rounded-xl border border-zinc-200/80 p-4 sticky top-20">
            {FilterPanelContent}
          </aside>

          {/* Filtered Dense Results Grid */}
          <div className="lg:col-span-9">
            {filteredAndSorted.length === 0 ? (
              <div className="bg-white rounded-xl border border-zinc-200/80 p-10 text-center space-y-3">
                <p className="font-semibold text-zinc-900">
                  No products match this combination of filters
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2 rounded-lg bg-[#F85606] text-white text-sm font-semibold hover:bg-[#e04a02] transition-colors"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5">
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
                <span className="font-bold text-zinc-950">Filter Results</span>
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
              className="mt-6 w-full py-3 rounded-lg bg-[#F85606] hover:bg-[#e04a02] text-white font-semibold text-sm tabular-nums"
            >
              Show {filteredAndSorted.length} Products
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
