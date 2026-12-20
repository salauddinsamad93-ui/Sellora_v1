import React, { useEffect, useState } from "react";
import {
  X,
  Sparkles,
  Star,
  ShoppingCart,
  Heart,
  Check,
  Loader2,
  PackageOpen,
} from "lucide-react";
import { Product } from "../types/store";
import { formatTaka } from "../utils/formatters";
import {
  findSimilarForProduct,
  RankedSimilarityProduct,
} from "../lib/similaritySearch";
import { getProductImageUrl } from "../lib/supabase";
import { AppLanguage, getTranslations } from "../utils/i18n";
import { NO_CALLOUT_WRAPPER_STYLE } from "../hooks/useLongPress";
import ProductVisual from "./ProductVisual";

interface SimilarProductsSheetProps {
  sourceProduct: Product | null;
  allProducts: Product[];
  wishlistIds: string[];
  language: AppLanguage;
  onClose: () => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
}

function getMatchBadgeClass(pct: number): string {
  if (pct >= 75) return "bg-emerald-600 text-white";
  if (pct >= 45) return "bg-amber-500 text-white";
  return "bg-slate-600 text-white";
}

export default function SimilarProductsSheet({
  sourceProduct,
  allProducts,
  wishlistIds,
  language,
  onClose,
  onOpenProduct,
  onQuickAdd,
  onToggleWishlist,
}: SimilarProductsSheetProps) {
  const t = getTranslations(language);
  const [matches, setMatches] = useState<RankedSimilarityProduct[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  useEffect(() => {
    if (!sourceProduct) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [sourceProduct, onClose]);

  useEffect(() => {
    if (!sourceProduct) {
      setMatches([]);
      setIsAnalyzing(false);
      return;
    }

    let cancelled = false;
    setIsAnalyzing(true);
    setMatches([]);

    findSimilarForProduct(sourceProduct, allProducts)
      .then((ranked) => {
        if (cancelled) return;
        const sorted = [...ranked].sort(
          (a, b) => b.matchPercent - a.matchPercent
        );
        setMatches(sorted.slice(0, 12));
      })
      .finally(() => {
        if (!cancelled) setIsAnalyzing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sourceProduct, allProducts]);

  if (!sourceProduct) return null;

  const topMatch = matches[0];

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.visualAndKeywordMatches}
    >
      <div
        className="fixed inset-0 bg-zinc-950/65 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative w-full max-w-2xl bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-zinc-200 max-h-[88vh] flex flex-col overflow-hidden">
        {/* Drag handle bar on mobile */}
        <div className="sm:hidden flex justify-center pt-2 pb-1 bg-white shrink-0">
          <div className="w-10 h-1 rounded-full bg-zinc-300" />
        </div>

        {/* Sheet Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-zinc-950 leading-tight truncate">
                {t.visualAndKeywordMatches}
              </h2>
              <p className="text-[11px] text-zinc-500 truncate">
                {isAnalyzing
                  ? t.analyzingImage
                  : topMatch && topMatch.matchPercent > 0
                  ? `${t.topMatchPrefix} ${topMatch.product.name}`
                  : sourceProduct.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close similar products"
            className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-500 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Source Product Preview Strip (Always Kept at Top for Long-Pressed Source) */}
        <button
          type="button"
          onClick={() => onOpenProduct(sourceProduct)}
          onContextMenu={(e) => e.preventDefault()}
          style={NO_CALLOUT_WRAPPER_STYLE}
          className="w-full px-4 sm:px-5 py-2.5 bg-[#fafafa] hover:bg-brand/10 border-b border-zinc-100 flex items-center gap-3 shrink-0 text-left group cursor-pointer transition-colors select-none touch-manipulation"
        >
          <div className="w-12 h-10 rounded-md overflow-hidden bg-zinc-100 border border-zinc-200 group-hover:border-brand shrink-0 transition-colors">
            <ProductVisual
              src={getProductImageUrl(sourceProduct)}
              alt={sourceProduct.name}
              className="group-hover:scale-105 transition-transform duration-150"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-zinc-900 group-hover:text-brand truncate transition-colors">
              {sourceProduct.name}
            </p>
            <p className="text-xs font-extrabold text-[#F85606] tabular-nums">
              {formatTaka(sourceProduct.selling_price)}
            </p>
          </div>
          <span className="text-[11px] font-medium text-zinc-500 shrink-0 tabular-nums">
            {isAnalyzing
              ? "..."
              : `${matches.length} ${language === "bn" ? "টি" : "items"}`}
          </span>
        </button>

        {/* Scrollable Ranked Similar Products Grid */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-5">
          {isAnalyzing ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-zinc-500">
              <Loader2 className="w-6 h-6 animate-spin text-brand" />
              <p className="text-xs font-medium">{t.analyzingImage}</p>
            </div>
          ) : matches.length === 0 ? (
            <div className="py-12 text-center flex flex-col items-center justify-center gap-2 text-zinc-500">
              <PackageOpen className="w-7 h-7 text-zinc-300" />
              <p className="text-sm font-semibold text-zinc-800">
                {language === "bn"
                  ? "কোনো সংশ্লিষ্ট পণ্য পাওয়া যায়নি"
                  : "No matching products found"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {matches.map(({ product, matchPercent, reasonTag, reasonBn }) => {
                const isOutOfStock = product.stock === 0;
                const isWishlisted = wishlistIds.includes(product.id);
                const discountPct =
                  product.compare_at_price > product.selling_price
                    ? Math.round(
                        ((product.compare_at_price - product.selling_price) /
                          product.compare_at_price) *
                          100
                      )
                    : 0;

                return (
                  <article
                    key={`sim-${product.id}`}
                    onContextMenu={(e) => e.preventDefault()}
                    style={NO_CALLOUT_WRAPPER_STYLE}
                    className="bg-white rounded-lg border border-zinc-200/80 hover:border-brand overflow-hidden flex flex-col transition-colors select-none touch-manipulation"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product)}
                      className="text-left flex-1 flex flex-col group cursor-pointer"
                    >
                      <div className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden">
                        <ProductVisual
                          src={getProductImageUrl(product)}
                          alt={product.name}
                          className="group-hover:scale-105 transition-transform duration-150"
                        />
                        {isOutOfStock ? (
                          <span className="absolute top-1.5 left-1.5 bg-zinc-900/85 text-white text-[10px] font-bold px-1.5 py-0.5 rounded pointer-events-none">
                            {t.outOfStock}
                          </span>
                        ) : discountPct > 0 ? (
                          <span className="absolute top-1.5 left-1.5 bg-[#E11D48] text-white text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums pointer-events-none">
                            -{discountPct}%
                          </span>
                        ) : null}

                        <span
                          className={`absolute bottom-1.5 right-1.5 ${getMatchBadgeClass(
                            matchPercent
                          )} text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs tabular-nums pointer-events-none`}
                        >
                          {t.matchBadge(matchPercent)}
                        </span>
                      </div>

                      <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                        <div className="space-y-0.5">
                          <p className="text-[10px] font-semibold text-zinc-500 truncate">
                            {language === "bn" ? reasonBn : reasonTag}
                          </p>
                          <p className="text-xs font-medium text-zinc-900 group-hover:text-brand line-clamp-2 leading-snug transition-colors">
                            {product.name}
                          </p>
                        </div>

                        <div>
                          <p className="text-sm font-extrabold text-[#F85606] tabular-nums">
                            {formatTaka(product.selling_price)}
                          </p>
                          <div className="flex items-center gap-1 text-[10px] text-zinc-500 mt-0.5">
                            <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
                            <span className="tabular-nums">
                              {product.rating.toFixed(1)}
                            </span>
                            <span>·</span>
                            <span className="tabular-nums truncate">
                              {t.soldCount(product.sold_count)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>

                    <div className="px-2.5 pb-2.5">
                      {isOutOfStock ? (
                        <button
                          type="button"
                          onClick={() => onToggleWishlist(product)}
                          className={`w-full h-8 rounded-md text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                            isWishlisted
                              ? "bg-rose-50 text-rose-600 border border-rose-200"
                              : "bg-zinc-900 hover:bg-zinc-800 text-white"
                          }`}
                        >
                          {isWishlisted ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>{t.inWishlist}</span>
                            </>
                          ) : (
                            <>
                              <Heart className="w-3 h-3" />
                              <span>{t.addToWishlist}</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onQuickAdd(product)}
                          className="w-full h-8 rounded-md bg-[#f5f5f5] hover:bg-brand hover:text-brand-fg text-zinc-800 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                        >
                          <ShoppingCart className="w-3 h-3" />
                          <span>{t.addToCart}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
