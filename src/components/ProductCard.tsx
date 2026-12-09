import React from "react";
import { Star, ShoppingCart, Heart } from "lucide-react";
import { Product } from "../types/store";
import { formatTaka } from "../utils/formatters";
import { AppLanguage, getTranslations } from "../utils/i18n";
import { getProductImageUrl } from "../lib/supabase";
import { useLongPress } from "../hooks/useLongPress";
import ProductVisual from "./ProductVisual";

interface ProductCardProps {
  product: Product;
  language?: AppLanguage;
  isWishlisted?: boolean;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist?: (product: Product) => void;
  onFindSimilar?: (product: Product) => void;
}

export default function ProductCard({
  product,
  language = "en",
  isWishlisted = false,
  onOpenProduct,
  onQuickAdd,
  onToggleWishlist,
  onFindSimilar,
}: ProductCardProps) {
  const t = getTranslations(language);
  const isOutOfStock = product.stock === 0;
  const discountPct =
    product.compare_at_price > product.selling_price
      ? Math.round(
          ((product.compare_at_price - product.selling_price) /
            product.compare_at_price) *
            100
        )
      : 0;

  const { handlers: longPressHandlers, consumeLongPress } = useLongPress({
    delay: 500,
    onLongPress: () => {
      onFindSimilar?.(product);
    },
  });

  const handleCardOpen = () => {
    if (consumeLongPress()) return;
    onOpenProduct(product);
  };

  return (
    <article
      {...longPressHandlers}
      className="group bg-white rounded-lg border border-zinc-200/70 hover:border-zinc-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150 overflow-hidden flex flex-col select-none"
    >
      <button
        type="button"
        onClick={handleCardOpen}
        className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden text-left block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ProductVisual
          src={getProductImageUrl(product)}
          alt={product.name}
          className="group-hover:scale-[1.03] transition-transform duration-200"
        />
        {isOutOfStock ? (
          <span className="absolute top-2 left-2 bg-zinc-950/85 text-white text-[11px] font-bold px-2 py-0.5 rounded-sm leading-tight shadow-xs">
            {t.outOfStock}
          </span>
        ) : discountPct > 0 ? (
          <span className="absolute top-2 left-2 bg-[#E11D48] text-white text-[11px] font-bold px-1.5 py-0.5 rounded-sm tabular-nums leading-tight shadow-xs">
            -{discountPct}%
          </span>
        ) : null}
      </button>

      <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2">
        <div className="space-y-1">
          <button
            type="button"
            onClick={handleCardOpen}
            className="text-left text-[13px] sm:text-sm font-medium text-zinc-900 line-clamp-2 hover:text-brand transition-colors leading-snug block w-full cursor-pointer"
          >
            {product.name}
          </button>

          <div className="flex items-baseline gap-1.5 pt-0.5 flex-wrap">
            <span className="text-[15px] sm:text-base font-bold text-[#F85606] tabular-nums leading-none">
              {formatTaka(product.selling_price)}
            </span>
            {product.compare_at_price > product.selling_price && (
              <span className="text-[11px] text-zinc-400 line-through tabular-nums leading-none">
                {formatTaka(product.compare_at_price)}
              </span>
            )}
          </div>
        </div>

        <div className="pt-1.5 border-t border-zinc-100 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 text-[11px] text-zinc-500 min-w-0">
            <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
            <span className="font-medium text-zinc-700 tabular-nums">
              {product.rating.toFixed(1)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate tabular-nums">
              {t.soldCount(product.sold_count)}
            </span>
          </div>

          {isOutOfStock ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist?.(product);
              }}
              aria-label={`${
                isWishlisted ? t.inWishlist : t.addToWishlist
              }: ${product.name}`}
              className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                isWishlisted
                  ? "bg-rose-50 text-rose-600"
                  : "bg-zinc-100 text-zinc-600 hover:bg-rose-50 hover:text-rose-600"
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${isWishlisted ? "fill-rose-600" : ""}`}
              />
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickAdd(product);
              }}
              aria-label={`${t.addToCart}: ${product.name}`}
              className="w-8 h-8 rounded-md bg-brand/10 text-brand hover:bg-brand hover:text-brand-fg flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
