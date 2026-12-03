import React, { useEffect, useMemo } from "react";
import { X, Sparkles, Star, ShoppingCart, Heart, Check } from "lucide-react";
import { Product } from "../types/store";
import { formatTaka } from "../utils/formatters";
import { findSimilarProducts } from "../utils/visualSearchEngine";
import { AppLanguage, getTranslations } from "../utils/i18n";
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

  useEffect(() => {
    if (!sourceProduct) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [sourceProduct, onClose]);

  const similarMatches = useMemo(() => {
    if (!sourceProduct) return [];
    return findSimilarProducts(sourceProduct, allProducts, 10);
  }, [sourceProduct, allProducts]);

  if (!sourceProduct) return null;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.similarProducts}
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
            <span className="w-8 h-8 rounded-lg bg-orange-50 text-[#F85606] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-zinc-950 leading-tight">
                {t.similarProducts}
              </h2>
              <p className="text-[11px] text-zinc-500 truncate">
                {sourceProduct.name}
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

        {/* Source Product Strip (Clickable to Return/Open Source Product) */}
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenProduct(sourceProduct);
          }}
          className="w-full px-4 sm:px-5 py-2.5 bg-[#fafafa] hover:bg-orange-50/40 border-b border-zinc-100 flex items-center gap-3 shrink-0 text-left group cursor-pointer transition-colors"
        >
          <div className="w-12 h-10 rounded-md overflow-hidden bg-zinc-100 border border-zinc-200 group-hover:border-[#F85606] shrink-0 transition-colors">
            <ProductVisual
              src={sourceProduct.images[0]}
              alt={sourceProduct.name}
              className="group-hover:scale-105 transition-transform duration-150"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-zinc-900 group-hover:text-[#F85606] truncate transition-colors">
              {sourceProduct.name}
            </p>
            <p className="text-xs font-extrabold text-[#F85606] tabular-nums">
              {formatTaka(sourceProduct.selling_price)}
            </p>
          </div>
          <span className="text-[11px] font-medium text-zinc-500 shrink-0 tabular-nums">
            {similarMatches.length} {language === "bn" ? "টি মিল" : "matches"}
          </span>
        </button>

        {/* Scrollable Similar Products Grid */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
            {similarMatches.map(({ product, reasonEn, reasonBn }) => {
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
                  className="bg-white rounded-lg border border-zinc-200/80 hover:border-[#F85606] overflow-hidden flex flex-col transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProduct(product);
                    }}
                    className="text-left flex-1 flex flex-col group cursor-pointer"
                  >
                    <div className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden">
                      <ProductVisual
                        src={product.images[0]}
                        alt={product.name}
                        className="group-hover:scale-105 transition-transform duration-150"
                      />
                      {isOutOfStock ? (
                        <span className="absolute top-1.5 left-1.5 bg-zinc-900/85 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                          {t.outOfStock}
                        </span>
                      ) : discountPct > 0 ? (
                        <span className="absolute top-1.5 left-1.5 bg-[#F85606] text-white text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums">
                          -{discountPct}%
                        </span>
                      ) : null}
                    </div>

                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                      <div className="space-y-0.5">
                        <p className="text-[10px] font-medium text-zinc-500 truncate">
                          {language === "bn" ? reasonBn : reasonEn}
                        </p>
                        <p className="text-xs font-medium text-zinc-900 group-hover:text-[#F85606] line-clamp-2 leading-snug transition-colors">
                          {product.name}
                        </p>
                      </div>

                      <div>
                        <p className="text-sm font-extrabold text-[#F85606] tabular-nums">
                          {formatTaka(product.selling_price)}
                        </p>
                        <div className="flex items-center gap-1 text-[10px] text-zinc-500 mt-0.5">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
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
                        className="w-full h-8 rounded-md bg-[#f5f5f5] hover:bg-[#F85606] hover:text-white text-zinc-800 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors"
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
        </div>
      </div>
    </div>
  );
}
