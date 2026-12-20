import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  ArrowLeft,
  Calendar,
  Trash2,
  Check,
  X,
  Star,
  Clock,
  CheckSquare,
} from "lucide-react";
import { Product } from "../types/store";
import { formatTaka } from "../utils/formatters";
import { getProductImageUrl } from "../lib/supabase";
import { AppLanguage, getTranslations } from "../utils/i18n";
import { useLongPress, NO_CALLOUT_WRAPPER_STYLE } from "../hooks/useLongPress";
import ProductVisual from "./ProductVisual";

export interface ResolvedRecentlyViewedItem {
  product: Product;
  viewedAt: string;
}

interface RecentlyViewedPageProps {
  items: ResolvedRecentlyViewedItem[];
  language: AppLanguage;
  onBack: () => void;
  onOpenProduct: (product: Product) => void;
  onDeleteItems: (productIds: string[]) => void;
  onStartShopping: () => void;
}

function toLocalDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "unknown";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getTodayAndYesterdayKeys(): { todayKey: string; yesterdayKey: string } {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  return {
    todayKey: toLocalDateKey(now.toISOString()),
    yesterdayKey: toLocalDateKey(yesterday.toISOString()),
  };
}

function formatDateHeading(
  dateKey: string,
  todayKey: string,
  yesterdayKey: string,
  language: AppLanguage,
  todayLabel: string,
  yesterdayLabel: string
): string {
  if (dateKey === todayKey) return todayLabel;
  if (dateKey === yesterdayKey) return yesterdayLabel;
  const parts = dateKey.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateKey;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString(language === "bn" ? "bn-BD" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function RecentlyViewedGridCard({
  product,
  selectMode,
  selected,
  language,
  outOfStockText,
  soldText,
  onTap,
  onLongPressSelect,
}: {
  product: Product;
  selectMode: boolean;
  selected: boolean;
  language: AppLanguage;
  outOfStockText: string;
  soldText: string;
  onTap: () => void;
  onLongPressSelect: () => void;
}) {
  const { handlers, consumeLongPress } = useLongPress({
    delay: 550,
    onLongPress: onLongPressSelect,
  });

  const discountPct =
    product.compare_at_price > product.selling_price
      ? Math.round(
          ((product.compare_at_price - product.selling_price) /
            product.compare_at_price) *
            100
        )
      : 0;
  const isOutOfStock = product.stock === 0;

  return (
    <article
      {...handlers}
      onClick={() => {
        if (consumeLongPress()) return;
        onTap();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onTap();
        }
      }}
      style={NO_CALLOUT_WRAPPER_STYLE}
      aria-pressed={selectMode ? selected : undefined}
      className={`group relative bg-white rounded-lg border overflow-hidden flex flex-col text-left cursor-pointer transition-all select-none touch-manipulation ${
        selected
          ? "border-brand ring-2 ring-brand/80"
          : "border-zinc-200/80 hover:border-brand"
      }`}
    >
      {/* Product Image */}
      <div className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden">
        <ProductVisual
          src={getProductImageUrl(product)}
          alt={product.name}
          className={
            !selectMode
              ? "group-hover:scale-105 transition-transform duration-150"
              : ""
          }
        />

        {isOutOfStock ? (
          <span className="absolute top-1.5 left-1.5 bg-zinc-900/85 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
            {outOfStockText}
          </span>
        ) : discountPct > 0 ? (
          <span className="absolute top-1.5 left-1.5 bg-[#E11D48] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded tabular-nums">
            -{discountPct}%
          </span>
        ) : null}

        {/* Subtle Dark Overlay / Dim Effect on Selected Card */}
        {selected && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-zinc-950/30 transition-opacity pointer-events-none"
          />
        )}

        {/* Circular Checkbox at Top-Right Corner in Select Mode */}
        {selectMode && (
          <span
            aria-hidden="true"
            className={`absolute top-2 right-2 z-10 w-6 h-6 rounded-full flex items-center justify-center transition-colors shadow-sm ${
              selected
                ? "bg-brand border-2 border-brand text-brand-fg"
                : "bg-white/95 border-2 border-zinc-400/90 text-transparent"
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[3]" />
          </span>
        )}
      </div>

      {/* Card Content ("Just For You" 2-Column Style) */}
      <div
        className={`p-2.5 flex-1 flex flex-col justify-between gap-1.5 transition-opacity ${
          selected ? "bg-zinc-950/[0.04]" : ""
        }`}
      >
        <p
          className={`text-xs sm:text-[13px] font-medium text-zinc-900 line-clamp-2 leading-snug transition-colors ${
            !selectMode ? "group-hover:text-brand" : ""
          }`}
        >
          {product.name}
        </p>

        <div className="space-y-1">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-sm sm:text-base font-extrabold text-[#F85606] tabular-nums">
              {formatTaka(product.selling_price)}
            </span>
            {product.compare_at_price > product.selling_price && (
              <span className="text-[11px] text-zinc-400 line-through tabular-nums">
                {formatTaka(product.compare_at_price)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 text-[11px] text-zinc-500">
            <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
            <span className="font-medium text-zinc-700 tabular-nums">
              {product.rating.toFixed(1)}
            </span>
            <span>·</span>
            <span className="truncate tabular-nums">{soldText}</span>
          </div>
        </div>
      </div>

      {language === "bn" && false}
    </article>
  );
}

export default function RecentlyViewedPage({
  items,
  language,
  onBack,
  onOpenProduct,
  onDeleteItems,
  onStartShopping,
}: RecentlyViewedPageProps) {
  const t = getTranslations(language);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedDateKey, setSelectedDateKey] = useState<string>("all");
  const [dateFilterOpen, setDateFilterOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const filterMenuRef = useRef<HTMLDivElement>(null);

  const { todayKey, yesterdayKey } = useMemo(
    () => getTodayAndYesterdayKeys(),
    []
  );

  // Close date filter popover on outside click
  useEffect(() => {
    if (!dateFilterOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        filterMenuRef.current &&
        !filterMenuRef.current.contains(e.target as Node)
      ) {
        setDateFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [dateFilterOpen]);

  // Unique available date buckets sorted newest -> oldest
  const availableDateOptions = useMemo(() => {
    const counts = new Map<string, number>();
    items.forEach((item) => {
      const key = toLocalDateKey(item.viewedAt);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, count]) => ({
        key,
        count,
        label: formatDateHeading(
          key,
          todayKey,
          yesterdayKey,
          language,
          t.today,
          t.yesterday
        ),
      }));
  }, [items, todayKey, yesterdayKey, language, t.today, t.yesterday]);

  // Reset date filter if that date no longer has items after deletion
  useEffect(() => {
    if (
      selectedDateKey !== "all" &&
      !availableDateOptions.some((d) => d.key === selectedDateKey)
    ) {
      setSelectedDateKey("all");
    }
  }, [availableDateOptions, selectedDateKey]);

  const filteredItems = useMemo(() => {
    if (selectedDateKey === "all") return items;
    return items.filter(
      (item) => toLocalDateKey(item.viewedAt) === selectedDateKey
    );
  }, [items, selectedDateKey]);

  // Group filtered items under date headers (Today, Yesterday, DD Mon YYYY)
  const groupedByDate = useMemo(() => {
    const map = new Map<string, ResolvedRecentlyViewedItem[]>();
    filteredItems.forEach((entry) => {
      const key = toLocalDateKey(entry.viewedAt);
      const list = map.get(key);
      if (list) {
        list.push(entry);
      } else {
        map.set(key, [entry]);
      }
    });
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([dateKey, entries]) => ({
        dateKey,
        heading: formatDateHeading(
          dateKey,
          todayKey,
          yesterdayKey,
          language,
          t.today,
          t.yesterday
        ),
        entries,
      }));
  }, [filteredItems, todayKey, yesterdayKey, language, t.today, t.yesterday]);

  const toggleSelectId = (productId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.size === filteredItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredItems.map((i) => i.product.id)));
    }
  };

  const handleConfirmDelete = () => {
    const ids = Array.from(selectedIds);
    if (ids.length > 0) {
      onDeleteItems(ids);
    }
    setConfirmDeleteOpen(false);
    exitSelectMode();
  };

  const activeDateOption = availableDateOptions.find(
    (d) => d.key === selectedDateKey
  );

  return (
    <main className="w-full max-w-5xl mx-auto px-3 sm:px-5 py-4 sm:py-6 space-y-4 overflow-x-clip">
      {/* Top Action Bar */}
      <div className="bg-white rounded-xl border border-zinc-200/80 px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2 sticky top-[62px] sm:top-[68px] z-30 shadow-xs">
        {selectMode ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={exitSelectMode}
                aria-label={t.cancel}
                className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-zinc-950 truncate tabular-nums">
                  {t.selectedCount(selectedIds.size)}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {filteredItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="px-2.5 h-9 rounded-lg border border-zinc-200 hover:border-zinc-400 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>
                    {selectedIds.size === filteredItems.length
                      ? t.deselectAll
                      : t.selectAll}
                  </span>
                </button>
              )}

              {selectedIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  aria-label="Delete selected products"
                  title="Delete selected"
                  className="w-9 h-9 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 flex items-center justify-center shrink-0 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onBack}
                aria-label={t.back}
                className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-800 flex items-center justify-center shrink-0 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-lg font-bold text-zinc-950 leading-tight truncate">
                  {language === "bn" ? "সম্প্রতি দেখা" : "Recently Viewed"}
                </h1>
                <p className="text-[11px] text-zinc-500 tabular-nums">
                  {filteredItems.length}{" "}
                  {language === "bn" ? "টি পণ্য" : "items"}
                  {activeDateOption ? ` · ${activeDateOption.label}` : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Date Filter Icon Button */}
              <div ref={filterMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setDateFilterOpen((prev) => !prev)}
                  aria-label={t.filterByDate}
                  title={t.filterByDate}
                  className={`h-9 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedDateKey !== "all" || dateFilterOpen
                      ? "border-brand bg-brand/10 text-brand"
                      : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                  }`}
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  {selectedDateKey !== "all" && activeDateOption && (
                    <span className="hidden sm:inline max-w-[100px] truncate">
                      {activeDateOption.label}
                    </span>
                  )}
                </button>

                {dateFilterOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl border border-zinc-200 shadow-2xl z-50 overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-zinc-100 bg-[#fafafa] flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-900">
                        {t.filterByDate}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDateFilterOpen(false)}
                        aria-label="Close"
                        className="text-zinc-400 hover:text-zinc-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="max-h-64 overflow-y-auto py-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDateKey("all");
                          setDateFilterOpen(false);
                        }}
                        className={`w-full px-3.5 py-2.5 text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                          selectedDateKey === "all"
                            ? "bg-brand/10 text-brand"
                            : "text-zinc-700 hover:bg-zinc-50"
                        }`}
                      >
                        <span>
                          {t.allDates} ({items.length})
                        </span>
                        {selectedDateKey === "all" && (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        )}
                      </button>

                      {availableDateOptions.map((opt) => {
                        const active = selectedDateKey === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              setSelectedDateKey(opt.key);
                              setDateFilterOpen(false);
                            }}
                            className={`w-full px-3.5 py-2.5 text-left text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                              active
                                ? "bg-brand/10 text-brand font-semibold"
                                : "text-zinc-700 hover:bg-zinc-50"
                            }`}
                          >
                            <span className="truncate">
                              {opt.label}{" "}
                              <span className="text-zinc-400 tabular-nums">
                                ({opt.count})
                              </span>
                            </span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {/* Specific Date Input Picker */}
                    <div className="p-2.5 border-t border-zinc-100 bg-[#fafafa]">
                      <input
                        type="date"
                        value={
                          selectedDateKey === "all" ? "" : selectedDateKey
                        }
                        onChange={(e) => {
                          setSelectedDateKey(e.target.value || "all");
                          setDateFilterOpen(false);
                        }}
                        aria-label={t.filterByDate}
                        className="w-full h-8 px-2.5 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-800 focus:border-brand outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* "Select" ("সিলেক্ট") Button */}
              <button
                type="button"
                disabled={filteredItems.length === 0}
                onClick={() => setSelectMode(true)}
                className="h-9 px-3 rounded-lg border border-zinc-200 hover:border-brand hover:text-brand bg-white text-xs sm:text-sm font-semibold text-zinc-800 transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                {t.select}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Active Date Filter Clear Strip */}
      {selectedDateKey !== "all" && (
        <div className="flex items-center justify-between gap-2 px-1 text-xs text-zinc-600">
          <span>
            {t.filterByDate}:{" "}
            <strong className="text-zinc-900">
              {activeDateOption?.label || selectedDateKey}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setSelectedDateKey("all")}
            className="font-semibold text-brand hover:underline"
          >
            {t.allDates}
          </button>
        </div>
      )}

      {/* Main Content: Empty State OR Date-Grouped 2-Column Product Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-xl border border-zinc-200/80 p-8 sm:p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#f5f5f5] text-zinc-400 flex items-center justify-center mx-auto">
            <Clock className="w-6 h-6" />
          </div>
          <p className="text-base font-bold text-zinc-900">
            {selectedDateKey !== "all" ? t.noItemsOnDate : t.noRecentlyViewed}
          </p>
          <p className="text-xs text-zinc-500 max-w-xs mx-auto">
            {t.autoCleanupNote}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            {selectedDateKey !== "all" && (
              <button
                type="button"
                onClick={() => setSelectedDateKey("all")}
                className="px-4 py-2 rounded-lg border border-zinc-300 text-zinc-800 text-xs font-semibold"
              >
                {t.allDates}
              </button>
            )}
            <button
              type="button"
              onClick={onStartShopping}
              className="px-5 py-2 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs sm:text-sm font-semibold transition-colors"
            >
              {t.startShopping}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByDate.map((group) => (
            <section key={group.dateKey} className="space-y-2.5">
              {/* Date Group Header */}
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-sm sm:text-base font-bold text-zinc-900">
                  {group.heading}
                </h2>
                <span className="text-xs text-zinc-400 tabular-nums">
                  {group.entries.length}{" "}
                  {language === "bn" ? "টি পণ্য" : "items"}
                </span>
              </div>

              {/* 2-Column Mobile ("Just For You" Style) Product Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
                {group.entries.map(({ product }) => (
                  <RecentlyViewedGridCard
                    key={`${group.dateKey}-${product.id}`}
                    product={product}
                    selectMode={selectMode}
                    selected={selectedIds.has(product.id)}
                    language={language}
                    outOfStockText={t.outOfStock}
                    soldText={t.soldCount(product.sold_count)}
                    onTap={() => {
                      if (selectMode) {
                        toggleSelectId(product.id);
                      } else {
                        onOpenProduct(product);
                      }
                    }}
                    onLongPressSelect={() => {
                      setSelectMode(true);
                      setSelectedIds((prev) => {
                        const next = new Set(prev);
                        next.add(product.id);
                        return next;
                      });
                    }}
                  />
                ))}
              </div>
            </section>
          ))}

          {/* Quiet 30-Day Auto-Cleanup Note */}
          <p className="text-center text-[11px] text-zinc-400 pt-2">
            {t.autoCleanupNote}
          </p>
        </div>
      )}

      {/* Permanent Delete Confirmation Popup */}
      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.deleteViewedConfirmTitle}
        >
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
            onClick={() => setConfirmDeleteOpen(false)}
          />
          <div className="relative w-full max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-2xl p-5 space-y-5">
            <div className="space-y-2 text-center sm:text-left">
              <h3 className="text-base font-bold text-zinc-950">
                {t.deleteViewedConfirmTitle}
              </h3>
              <p className="text-sm text-zinc-600 leading-relaxed">
                {t.deleteViewedConfirmBody}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="h-11 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-sm font-semibold transition-colors"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="h-11 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg text-sm font-semibold transition-colors shadow-xs"
              >
                {t.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
