import React, { useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  Star,
  CheckCircle2,
  ShoppingCart,
  Zap,
  PlayCircle,
  X,
  ExternalLink,
  Minus,
  Plus,
  Truck,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Product, ProductVariant } from "../types/store";
import { formatTaka } from "../utils/formatters";
import ProductVisual from "./ProductVisual";
import ProductCard from "./ProductCard";

interface ProductDetailPageProps {
  product: Product;
  allProducts: Product[];
  onBack: () => void;
  onAddToCart: (
    product: Product,
    variant: ProductVariant | null,
    quantity: number
  ) => void;
  onBuyNow: (
    product: Product,
    variant: ProductVariant | null,
    quantity: number
  ) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export default function ProductDetailPage({
  product,
  allProducts,
  onBack,
  onAddToCart,
  onBuyNow,
  onOpenProduct,
  onQuickAdd,
}: ProductDetailPageProps) {
  const [activeMedia, setActiveMedia] = useState<{
    type: "image" | "video";
    idx: number;
  }>({
    type: "image",
    idx: 0,
  });
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    product.variants[0] || null
  );
  const [quantity, setQuantity] = useState(1);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  useEffect(() => {
    setActiveMedia({ type: "image", idx: 0 });
    setSelectedVariant(product.variants[0] || null);
    setQuantity(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [product]);

  const currentPrice = selectedVariant?.price ?? product.selling_price;
  const currentStock = selectedVariant?.stock ?? product.stock;
  const discountPct =
    product.compare_at_price > currentPrice
      ? Math.round(
          ((product.compare_at_price - currentPrice) /
            product.compare_at_price) *
            100
        )
      : 0;

  const fbEmbedUrl = product.fb_video_url
    ? `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        product.fb_video_url
      )}&show_text=false&width=560`
    : null;

  const relatedProducts = useMemo(() => {
    return allProducts
      .filter((p) => p.category === product.category && p.id !== product.id)
      .slice(0, 5);
  }, [allProducts, product.category, product.id]);

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-5 py-4 sm:py-6 pb-24 sm:pb-12 space-y-4 sm:space-y-5">
      {/* Breadcrumb Back Bar */}
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 font-semibold text-zinc-700 hover:text-[#F85606] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>
        <span aria-hidden="true">/</span>
        <span className="truncate">{product.category}</span>
        <span aria-hidden="true">/</span>
        <span className="truncate text-zinc-800 font-medium">{product.name}</span>
      </div>

      {/* TOP MODULE: Gallery + Facebook Video + Purchase Controls + Delivery Panel */}
      <section className="bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-6">
        <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left: Image Gallery + Public Facebook Video Player */}
          <div className="lg:col-span-5 space-y-2.5">
            <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200/70 flex items-center justify-center">
              {activeMedia.type === "video" && fbEmbedUrl ? (
                <div className="w-full h-full bg-zinc-950 flex flex-col items-center justify-center relative">
                  <iframe
                    src={fbEmbedUrl}
                    title={`${product.name} Facebook Video`}
                    className="w-full h-full border-0"
                    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                    allowFullScreen
                  />
                  <a
                    href={product.fb_video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute bottom-2.5 right-2.5 bg-white/95 hover:bg-white text-zinc-900 text-xs font-semibold px-3 py-1.5 rounded-md flex items-center gap-1.5 shadow-sm"
                  >
                    <span>Watch on Facebook</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : (
                <ProductVisual
                  src={product.images[activeMedia.idx]}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            {/* Thumbnails Strip */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {product.images.map((imgUrl, idx) => {
                const isSelected =
                  activeMedia.type === "image" && activeMedia.idx === idx;
                return (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveMedia({ type: "image", idx })}
                    aria-label={`View image ${idx + 1}`}
                    className={`w-16 h-13 sm:w-20 sm:h-15 rounded-md overflow-hidden border-2 shrink-0 transition-all ${
                      isSelected
                        ? "border-[#F85606]"
                        : "border-zinc-200 opacity-75 hover:opacity-100"
                    }`}
                  >
                    <ProductVisual
                      src={imgUrl}
                      alt={`${product.name} view ${idx + 1}`}
                    />
                  </button>
                );
              })}

              {fbEmbedUrl && (
                <button
                  type="button"
                  onClick={() => setActiveMedia({ type: "video", idx: 0 })}
                  className={`w-20 h-13 sm:w-24 sm:h-15 rounded-md border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-0.5 transition-all ${
                    activeMedia.type === "video"
                      ? "border-[#F85606]"
                      : "border-zinc-700 opacity-85 hover:opacity-100"
                  }`}
                >
                  <PlayCircle className="w-4 h-4 text-[#F85606]" />
                  <span className="text-[10px] font-semibold">FB Video</span>
                </button>
              )}
            </div>
          </div>

          {/* Center: Product Info, Variants, Quantity & Action Buttons */}
          <div className="lg:col-span-4 space-y-4">
            <div className="space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 leading-snug">
                {product.name}
              </h1>

              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1 text-zinc-800 font-semibold tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {product.rating.toFixed(1)}
                </span>
                <span className="tabular-nums">({product.review_count} Ratings)</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{product.sold_count} Sold</span>
              </div>
            </div>

            {/* Dynamic Price Block */}
            <div className="py-3 border-y border-zinc-100 space-y-1">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-2xl sm:text-3xl font-extrabold text-[#F85606] tabular-nums">
                  {formatTaka(currentPrice)}
                </span>
                {product.compare_at_price > currentPrice && (
                  <>
                    <span className="text-sm text-zinc-400 line-through tabular-nums">
                      {formatTaka(product.compare_at_price)}
                    </span>
                    <span className="text-xs font-bold text-[#F85606] tabular-nums">
                      -{discountPct}%
                    </span>
                  </>
                )}
              </div>
              <p
                className={`text-xs font-semibold tabular-nums ${
                  currentStock > 0 ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {currentStock > 0
                  ? `In Stock (${currentStock} units available)`
                  : "Out of Stock"}
              </p>
            </div>

            {/* Variant Selectors */}
            {product.variants.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-700">
                  Option:{" "}
                  <span className="text-zinc-950">{selectedVariant?.label}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const isSelected = selectedVariant?.id === variant.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        disabled={variant.stock === 0}
                        onClick={() => {
                          setSelectedVariant(variant);
                          setQuantity(1);
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium border transition-colors whitespace-nowrap ${
                          isSelected
                            ? "border-[#F85606] bg-orange-50 text-[#F85606] font-semibold"
                            : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500"
                        } ${
                          variant.stock === 0
                            ? "opacity-40 cursor-not-allowed line-through"
                            : ""
                        }`}
                      >
                        {variant.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity Stepper */}
            <div className="flex items-center gap-3 pt-1">
              <span className="text-xs font-semibold text-zinc-700">Quantity</span>
              <div className="inline-flex items-center border border-zinc-300 rounded-md bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-8 h-8 flex items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-l-md"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-bold text-zinc-950 tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(currentStock || 1, q + 1))
                  }
                  aria-label="Increase quantity"
                  className="w-8 h-8 flex items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-r-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Prominent Action Buttons (Desktop & Tablet) */}
            <div className="hidden sm:grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                disabled={currentStock === 0}
                onClick={() => onBuyNow(product, selectedVariant, quantity)}
                className="h-11 px-4 rounded-lg bg-[#F85606] hover:bg-[#e04a02] text-white font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                <Zap className="w-4 h-4" />
                <span>Buy Now</span>
              </button>
              <button
                type="button"
                disabled={currentStock === 0}
                onClick={() => onAddToCart(product, selectedVariant, quantity)}
                className="h-11 px-4 rounded-lg bg-[#FFB000] hover:bg-[#e89f00] text-zinc-950 font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Add to Cart</span>
              </button>
            </div>
          </div>

          {/* Right: Daraz-style Delivery & Assurance Box */}
          <div className="lg:col-span-3 bg-[#fafafa] rounded-lg border border-zinc-200/80 p-4 space-y-3.5 text-xs">
            <p className="font-bold text-zinc-900 text-sm">Delivery & Payment</p>

            <div className="flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-[#F85606] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-zinc-900">Nationwide Delivery</p>
                <p className="text-zinc-600 mt-0.5 tabular-nums">
                  Inside Dhaka: ৳60 (1–2 days)
                </p>
                <p className="text-zinc-600 tabular-nums">
                  Outside Dhaka: ৳120 (2–4 days)
                </p>
              </div>
            </div>

            <div className="border-t border-zinc-200/80 pt-3 flex items-start gap-2.5">
              <Wallet className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-emerald-800 tabular-nums">
                  ৳30 Instant Advance Discount
                </p>
                <p className="text-zinc-600 mt-0.5">
                  Save ৳30 automatically on grand total via bKash or Nagad advance payment.
                </p>
              </div>
            </div>

            <div className="border-t border-zinc-200/80 pt-3 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-zinc-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-zinc-900">Cash on Delivery</p>
                <p className="text-zinc-600 mt-0.5">
                  Inspect your product before paying the delivery rider.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION A: Detailed Product Description & Specifications Table */}
      <section className="bg-white rounded-xl border border-zinc-200/80 overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-100 bg-[#fafafa]">
          <h2 className="text-base font-bold text-zinc-950">
            Product Details & Specifications
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-2">
            <h3 className="text-sm font-bold text-zinc-900">Description</h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              {product.description}
            </p>
          </div>

          <div className="lg:col-span-6 space-y-2">
            <h3 className="text-sm font-bold text-zinc-900">
              Key Specifications
            </h3>
            {product.specs && Object.keys(product.specs).length > 0 && (
              <dl className="divide-y divide-zinc-100 border border-zinc-200/70 rounded-lg overflow-hidden text-sm">
                {Object.entries(product.specs).map(([key, value]) => (
                  <div
                    key={key}
                    className="grid grid-cols-12 bg-white even:bg-[#fafafa]"
                  >
                    <dt className="col-span-5 px-3.5 py-2.5 text-zinc-500 font-medium border-r border-zinc-100">
                      {key}
                    </dt>
                    <dd className="col-span-7 px-3.5 py-2.5 text-zinc-900 font-semibold">
                      {Array.isArray(value) ? value.join(", ") : value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </section>

      {/* SECTION B: Ratings & Verified Customer Reviews */}
      <section className="bg-white rounded-xl border border-zinc-200/80 overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-100 bg-[#fafafa] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-zinc-950">
            Ratings & Verified Customer Reviews
          </h2>
          <div className="flex items-center gap-1.5 text-sm">
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
            <span className="font-bold text-zinc-950 tabular-nums">
              {product.rating.toFixed(1)} / 5
            </span>
            <span className="text-xs text-zinc-500 tabular-nums">
              ({product.review_count} verified ratings)
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-6">
          {product.reviews.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4 text-center">
              No written reviews yet for this product. Verified buyers can leave a review after delivery.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {product.reviews.map((review) => (
                <article
                  key={review.id}
                  className="py-4 first:pt-0 last:pb-0 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-zinc-950">
                          {review.author}
                        </span>
                        {review.verified && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verified Purchase
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {review.location} · {review.date}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < review.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-zinc-200"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <p className="text-sm text-zinc-700 leading-relaxed">
                    {review.comment}
                  </p>

                  {review.photos.length > 0 && (
                    <div className="flex items-center gap-2 pt-1">
                      {review.photos.map((photoUrl, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setLightboxPhoto(photoUrl)}
                          className="w-16 h-16 rounded-md overflow-hidden border border-zinc-200 hover:border-[#F85606] transition-colors"
                          aria-label="Enlarge customer review photo"
                        >
                          <ProductVisual
                            src={photoUrl}
                            alt={`Review photo by ${review.author}`}
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION C: Related Products Grid (Same Category) */}
      {relatedProducts.length > 0 && (
        <section aria-labelledby="related-products-heading" className="space-y-3 pt-2">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="related-products-heading"
              className="text-base sm:text-lg font-bold tracking-tight text-zinc-900"
            >
              Related Products in {product.category}
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {relatedProducts.map((relProduct) => (
              <ProductCard
                key={relProduct.id}
                product={relProduct}
                onOpenProduct={onOpenProduct}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        </section>
      )}

      {/* Compact Mobile Sticky Bottom Bar (<= 15% mobile viewport cap) */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-zinc-200 px-3 py-2 grid grid-cols-2 gap-2 shadow-lg">
        <button
          type="button"
          disabled={currentStock === 0}
          onClick={() => onAddToCart(product, selectedVariant, quantity)}
          className="h-11 rounded-lg bg-[#FFB000] text-zinc-950 font-semibold text-sm flex items-center justify-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
        >
          <ShoppingCart className="w-4 h-4" />
          <span>Add to Cart</span>
        </button>
        <button
          type="button"
          disabled={currentStock === 0}
          onClick={() => onBuyNow(product, selectedVariant, quantity)}
          className="h-11 rounded-lg bg-[#F85606] text-white font-semibold text-sm flex items-center justify-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
        >
          <Zap className="w-4 h-4" />
          <span>Buy Now</span>
        </button>
      </div>

      {/* Review Photo Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/80 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative max-w-2xl w-full bg-white rounded-xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Close photo preview"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-lg bg-zinc-900/80 text-white flex items-center justify-center hover:bg-zinc-900"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="aspect-[4/3] w-full bg-zinc-100">
              <ProductVisual
                src={lightboxPhoto}
                alt="Customer review attachment"
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
