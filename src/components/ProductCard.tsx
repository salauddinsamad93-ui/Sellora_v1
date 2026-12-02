import React from "react";
import { Star, ShoppingBag } from "lucide-react";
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
    <article className="group bg-white rounded-xl border border-zinc-200/80 hover:border-zinc-300 hover:-translate-y-0.5 transition-all duration-150 overflow-hidden flex flex-col">
      <button
        type="button"
        onClick={() => onOpenProduct(product)}
        className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden text-left block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
      >
        <ProductVisual
          src={product.images[0]}
          alt={product.name}
          className="group-hover:scale-[1.03] transition-transform duration-200"
        />
        {discountPct > 0 && (
          <span className="absolute top-2.5 left-2.5 bg-zinc-900/90 text-white text-[11px] font-semibold px-2 py-0.5 rounded-md tabular-nums">
            -{discountPct}%
          </span>
        )}
      </button>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <span className="truncate">{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-0.5 text-zinc-700 font-medium tabular-nums shrink-0">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              {product.rating.toFixed(1)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenProduct(product)}
            className="text-left text-[15px] font-semibold text-zinc-900 line-clamp-2 hover:text-emerald-800 transition-colors leading-snug block w-full"
          >
            {product.name}
          </button>

          <p className="text-xs text-zinc-500 tabular-nums">
            {product.sold_count} sold
            {product.stock <= 10 && product.stock > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-amber-700 font-medium">
                  Only {product.stock} left
                </span>
              </>
            )}
          </p>
        </div>

        <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-base font-bold text-zinc-950 tabular-nums leading-none">
              {formatTaka(product.selling_price)}
            </div>
            {product.compare_at_price > product.selling_price && (
              <div className="text-xs text-zinc-400 line-through tabular-nums mt-1">
                {formatTaka(product.compare_at_price)}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onQuickAdd(product)}
            aria-label={`Add ${product.name} to cart`}
            className="h-10 w-10 rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-800 hover:bg-emerald-700 hover:border-emerald-700 hover:text-white flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <ShoppingBag className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
