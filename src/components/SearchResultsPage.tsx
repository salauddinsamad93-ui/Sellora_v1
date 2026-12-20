import React, { useState, useEffect, useMemo } from "react";
import {
  SlidersHorizontal,
  X,
  ArrowLeft,
  ArrowUpDown,
  RotateCcw,
  Info,
  ChevronDown,
} from "lucide-react";
import { CategoryId, Product, SortOption } from "../types/store";
import {
  extractDynamicSpecFacets,
  productMatchesSpecFilter,
  formatTaka,
} from "../utils/formatters";
import { searchProducts } from "../utils/searchEngine";
import {
  AppLanguage,
  getCategoryLabel,
  getTranslations,
} from "../utils/i18n";
import ProductCard from "./ProductCard";
import WhiteSelectSheet, { WhiteSelectOption } from "./WhiteSelectSheet";
import { useModalHistoryLayer } from "../lib/navigationStack";

interface SearchResultsPageProps {
  products: Product[];
  wishlistIds: string[];
  searchQuery: string;
  selectedCategory: CategoryId | null;
  initialSort?: SortOption;
  collectionMode?: "flash" | "ranking" | "all" | null;
  collectionTitle?: string | null;
  language: AppLanguage;
  onBackHome: () => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
  onFindSimilar: (product: Product) => void;
}

export default function SearchResultsPage({
  products,
  wishlistIds,
  searchQuery,
  selectedCategory,
  initialSort = "recommended",
  collectionMode = null,
  collectionTitle = null,
  language,
  onBackHome,
  onOpenProduct,
  onQuickAdd,
  onToggleWishlist,
  onFindSimilar,
}: SearchResultsPageProps) {
  const t = getTranslations(language);
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);
  const [sortSheetOpen, setSortSheetOpen] = useState(false);
  const [selectedSpecs, setSelectedSpecs] = useState<Record<string, string[]>>({});
  const [maxPriceFilter, setMaxPriceFilter] = useState<number | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const { closeLayer: closeFilterLayer } = useModalHistoryLayer(
    "search-mobile-filters",
    mobileFilterOpen,
    () => setMobileFilterOpen(false),
    { lockBodyScroll: true }
  );

  const sortOptions: WhiteSelectOption<SortOption>[] = useMemo(
    () => [
      { value: "recommended", label: t.sortRecommended },
      { value: "top_selling", label: t.sortTopSelling },
      { value: "price_asc", label: t.sortPriceAsc },
      { value: "price_desc", label: t.sortPriceDesc },
    ],
    [t.sortRecommended, t.sortTopSelling, t.sortPriceAsc, t.sortPriceDesc]
  );

  const activeSortLabel =
    sortOptions.find((o) => o.value === sortBy)?.label || sortOptions[0].label;

  const scopedProducts = useMemo(() => {
    if (collectionMode === "flash") {
      return [...products]
        .filter(
          (p) => p.is_flash_sale === true || p.compare_at_price > p.selling_price
        )
        .sort((a, b) => {
          const flagDiff = (b.is_flash_sale ? 1 : 0) - (a.is_flash_sale ? 1 : 0);
          if (flagDiff !== 0) return flagDiff;
          const pctA =
            a.compare_at_price > 0
              ? (a.compare_at_price - a.selling_price) / a.compare_at_price
              : 0;
          const pctB =
            b.compare_at_price > 0
              ? (b.compare_at_price - b.selling_price) / b.compare_at_price
              : 0;
          return pctB - pctA;
        });
    }
    return products;
  }, [products, collectionMode]);

  const { exactMatches, relatedMatches } = useMemo(
    () => searchProducts(scopedProducts, searchQuery, selectedCategory),
    [scopedProducts, searchQuery, selectedCategory]
  );

  const allBaseMatches = useMemo(
    () => [...exactMatches, ...relatedMatches],
    [exactMatches, relatedMatches]
  );

  const dynamicFacets = useMemo(
    () => extractDynamicSpecFacets(allBaseMatches),
    [allBaseMatches]
  );

  const priceBounds = useMemo(() => {
    if (allBaseMatches.length === 0) return { min: 0, max: 0 };
    const prices = allBaseMatches.map((p) => p.selling_price);
    return {
      min: Math.min(...prices),
      max: Math.max(...prices),
    };
  }, [allBaseMatches]);

  useEffect(() => {
    setSelectedSpecs({});
    setMaxPriceFilter(null);
    setSortBy(initialSort);
  }, [searchQuery, selectedCategory, initialSort, collectionTitle]);

  const applyFiltersAndSort = (list: Product[], preserveRelevanceOrder: boolean) => {
    const filtered = list.filter((product) => {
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
    if (sortBy === "top_selling" || sortBy === "best_selling") {
      sorted.sort((a, b) => b.sold_count - a.sold_count);
    } else if (sortBy === "top_rated") {
      sorted.sort(
        (a, b) =>
          b.rating - a.rating ||
          b.review_count - a.review_count ||
          b.sold_count - a.sold_count
      );
    } else if (sortBy === "price_asc") {
      sorted.sort((a, b) => a.selling_price - b.selling_price);
    } else if (sortBy === "price_desc") {
      sorted.sort((a, b) => b.selling_price - a.selling_price);
    } else if (collectionMode === "flash") {
      sorted.sort((a, b) => {
        const pctA =
          a.compare_at_price > 0
            ? (a.compare_at_price - a.selling_price) / a.compare_at_price
            : 0;
        const pctB =
          b.compare_at_price > 0
            ? (b.compare_at_price - b.selling_price) / b.compare_at_price
            : 0;
        return pctB - pctA;
      });
    } else if (!preserveRelevanceOrder) {
      sorted.sort(
        (a, b) =>
          b.rating * 40 + b.sold_count * 0.2 - (a.rating * 40 + a.sold_count * 0.2)
      );
    }
    return sorted;
  };

  const filteredExact = useMemo(
    () => applyFiltersAndSort(exactMatches, Boolean(searchQuery)),
    [exactMatches, selectedSpecs, maxPriceFilter, sortBy, searchQuery]
  );

  const filteredRelated = useMemo(
    () => applyFiltersAndSort(relatedMatches, Boolean(searchQuery)),
    [relatedMatches, selectedSpecs, maxPriceFilter, sortBy, searchQuery]
  );

  const totalFilteredCount = filteredExact.length + filteredRelated.length;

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
        <h2 className="text-sm font-bold text-zinc-950">{t.filters}</h2>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-xs font-semibold text-brand hover:underline flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.clearAll} ({activeFilterCount})
          </button>
        )}
      </div>

      {/* Dynamic Price Filter */}
      {allBaseMatches.length > 0 && priceBounds.max > priceBounds.min && (
        <div className="border-t border-zinc-100 pt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-900 uppercase tracking-wide">
              {language === "bn" ? "দাম" : "Price"}
            </span>
            <span className="text-xs font-bold text-brand tabular-nums">
              {language === "bn" ? "সর্বোচ্চ" : "Up to"}{" "}
              {formatTaka(maxPriceFilter ?? priceBounds.max)}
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
            className="w-full accent-brand cursor-pointer"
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
                    className="w-4 h-4 rounded border-zinc-300 accent-brand cursor-pointer"
                  />
                  <span
                    className={`text-xs sm:text-[13px] transition-colors ${
                      checked
                        ? "font-semibold text-brand"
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

  const headingTitle = collectionTitle
    ? collectionTitle
    : selectedCategory
    ? getCategoryLabel(selectedCategory, language)
    : language === "bn"
    ? `“${searchQuery}”-এর সার্চ ফলাফল`
    : `Search results for “${searchQuery}”`;

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-5 py-4 sm:py-6">
      {/* Top Bar */}
      <div className="bg-white rounded-xl border border-zinc-200/80 px-4 py-3.5 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-brand mb-1 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t.home}
          </button>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-950">
            {headingTitle}
          </h1>
          <p className="text-xs text-zinc-500 tabular-nums mt-0.5">
            {t.itemsFound(totalFilteredCount, allBaseMatches.length)}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {allBaseMatches.length > 0 && (
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden h-9 px-3.5 rounded-lg bg-[#f5f5f5] border border-zinc-300 text-xs font-semibold text-zinc-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-brand" />
              <span>{t.filters}</span>
              {activeFilterCount > 0 && (
                <span className="text-brand font-bold tabular-nums">
                  ({activeFilterCount})
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setSortSheetOpen(true)}
            aria-label="Sort products"
            aria-haspopup="dialog"
            className="flex-1 sm:flex-initial h-9 px-3 rounded-lg bg-[#f5f5f5] border border-zinc-300 hover:border-brand text-xs sm:text-sm font-medium text-zinc-800 inline-flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="truncate">{activeSortLabel}</span>
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          </button>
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
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-brand/25 text-zinc-900 text-xs font-medium hover:border-brand transition-colors"
              >
                <span>
                  {key}: {val}
                </span>
                <X className="w-3 h-3 text-brand" />
              </button>
            ))
          )}
          {maxPriceFilter !== null && maxPriceFilter < priceBounds.max && (
            <button
              type="button"
              onClick={() => setMaxPriceFilter(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-brand/25 text-zinc-900 text-xs font-medium tabular-nums"
            >
              <span>Max: {formatTaka(maxPriceFilter)}</span>
              <X className="w-3 h-3 text-brand" />
            </button>
          )}
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-xs font-semibold text-brand hover:underline px-2 py-1"
          >
            {t.clearAll}
          </button>
        </div>
      )}

      {products.length === 0 ? (
        <div className="bg-white rounded-xl border border-zinc-200/80 p-12 text-center space-y-3">
          <p className="text-base font-bold text-zinc-900">
            No products available yet
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand text-brand-fg text-sm font-semibold hover:bg-brand-hover transition-colors"
          >
            {t.home}
          </button>
        </div>
      ) : allBaseMatches.length === 0 ? (
        <div className="bg-white rounded-xl border border-zinc-200/80 p-10 text-center space-y-3">
          <p className="text-base font-bold text-zinc-900">
            {language === "bn"
              ? "আপনার সার্চের সাথে কোনো পণ্য মেলেনি"
              : "No products matched your search"}
          </p>
          <p className="text-sm text-zinc-500 max-w-md mx-auto">
            {language === "bn"
              ? "অন্য কোনো কীওয়ার্ড দিয়ে খুঁজুন অথবা সব ক্যাটাগরি ঘুরে দেখুন।"
              : "Try a different keyword or browse another category."}
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand text-brand-fg text-sm font-semibold hover:bg-brand-hover transition-colors"
          >
            {t.home}
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-4 items-start">
          {/* Desktop Context-Aware Filter Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 bg-white rounded-xl border border-zinc-200/80 p-4 sticky top-20">
            {FilterPanelContent}
          </aside>

          {/* Filtered Dense Results Grid */}
          <div className="lg:col-span-9 space-y-6">
            {totalFilteredCount === 0 ? (
              <div className="bg-white rounded-xl border border-zinc-200/80 p-10 text-center space-y-3">
                <p className="font-semibold text-zinc-900">
                  {language === "bn"
                    ? "এই ফিল্টারগুলোর সাথে কোনো পণ্য মেলেনি"
                    : "No products match this combination of filters"}
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2 rounded-lg bg-brand text-brand-fg text-sm font-semibold hover:bg-brand-hover transition-colors"
                >
                  {t.clearAll}
                </button>
              </div>
            ) : (
              <>
                {/* Exact Matches Section */}
                {filteredExact.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5">
                    {filteredExact.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        language={language}
                        isWishlisted={wishlistIds.includes(product.id)}
                        showFlashSaleProgress={collectionMode === "flash"}
                        onOpenProduct={onOpenProduct}
                        onQuickAdd={onQuickAdd}
                        onToggleWishlist={onToggleWishlist}
                        onFindSimilar={onFindSimilar}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-amber-900 font-medium">
                    <Info className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>{t.noExactTextMatch}</span>
                  </div>
                )}

                {/* Related Partial-Token Results Section */}
                {filteredRelated.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200">
                      <h2 className="text-sm sm:text-base font-bold text-zinc-900">
                        {t.relatedResults}
                      </h2>
                      <span className="text-xs text-zinc-500 tabular-nums">
                        {filteredRelated.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5">
                      {filteredRelated.map((product) => (
                        <ProductCard
                          key={`rel-${product.id}`}
                          product={product}
                          language={language}
                          isWishlisted={wishlistIds.includes(product.id)}
                          showFlashSaleProgress={collectionMode === "flash"}
                          onOpenProduct={onOpenProduct}
                          onQuickAdd={onQuickAdd}
                          onToggleWishlist={onToggleWishlist}
                          onFindSimilar={onFindSimilar}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Mobile Slide-Over Filter Drawer */}
      {mobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[2px]"
            onClick={closeFilterLayer}
          />
          <div className="relative ml-auto w-80 max-w-[85vw] bg-white h-full p-5 overflow-y-auto shadow-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-200">
                <span className="font-bold text-zinc-950">{t.filters}</span>
                <button
                  type="button"
                  onClick={closeFilterLayer}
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
              onClick={closeFilterLayer}
              className="mt-6 w-full py-3 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-sm tabular-nums"
            >
              {language === "bn"
                ? `${totalFilteredCount}টি পণ্য দেখুন`
                : `Show ${totalFilteredCount} Products`}
            </button>
          </div>
        </div>
      )}

      <WhiteSelectSheet
        isOpen={sortSheetOpen}
        title={language === "bn" ? "সাজান (Sort By)" : "Sort Products"}
        value={sortBy}
        options={sortOptions}
        onSelect={(val) => setSortBy(val)}
        onClose={() => setSortSheetOpen(false)}
      />
    </main>
  );
}
