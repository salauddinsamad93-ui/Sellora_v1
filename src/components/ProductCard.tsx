import React from "react";
import { Star, ShoppingCart } from "lucide-react";
import { Product } from "../types/store";
import { formatTaka } from "../utils/formatters";
import ProductVisual from "./ProductVisual";

interface ProductCardProps {
  product: Product;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export default function ProductCard({
  product,
  onOpenProduct,
  onQuickAdd,
}: ProductCardProps) {
  const discountPct =
    product.compare_at_price > product.selling_price
      ? Math.round(
          ((product.compare_at_price - product.selling_price) /
            product.compare_at_price) *
            100
        )
      : 0;

  return (
    <article className="group bg-white rounded-lg border border-zinc-200/70 hover:border-zinc-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150 overflow-hidden flex flex-col">
      <button
        type="button"
        onClick={() => onOpenProduct(product)}
        className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden text-left block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606]"
      >
        <ProductVisual
          src={product.images[0]}
          alt={product.name}
          className="group-hover:scale-[1.03] transition-transform duration-200"
        />
        {discountPct > 0 && (
          <span className="absolute top-2 left-2 bg-[#F85606] text-white text-[11px] font-bold px-1.5 py-0.5 rounded-sm tabular-nums leading-tight shadow-xs">
            -{discountPct}%
          </span>
        )}
      </button>

      <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onOpenProduct(product)}
            className="text-left text-[13px] sm:text-sm font-medium text-zinc-900 line-clamp-2 hover:text-[#F85606] transition-colors leading-snug block w-full"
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
            <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
            <span className="font-medium text-zinc-700 tabular-nums">
              {product.rating.toFixed(1)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate tabular-nums">{product.sold_count} sold</span>
          </div>

          <button
            type="button"
            onClick={() => onQuickAdd(product)}
            aria-label={`Add ${product.name} to cart`}
            className="w-8 h-8 rounded-md bg-orange-50 text-[#F85606] hover:bg-[#F85606] hover:text-white flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606]"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
