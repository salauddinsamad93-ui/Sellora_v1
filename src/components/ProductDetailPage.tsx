import React, { useState, useEffect } from "react";
import {
  ArrowLeft,
  Star,
  CheckCircle2,
  ShoppingBag,
  Zap,
  PlayCircle,
  X,
  ExternalLink,
  Minus,
  Plus,
} from "lucide-react";
import { Product, ProductVariant } from "../types/store";
import { formatTaka } from "../utils/formatters";
import ProductVisual from "./ProductVisual";

interface ProductDetailPageProps {
  product: Product;
  onBack: () => void;
  onAddToCart: (product: Product, variant: ProductVariant | null, quantity: number) => void;
  onBuyNow: (product: Product, variant: ProductVariant | null, quantity: number) => void;
}

export default function ProductDetailPage({
  product,
  onBack,
  onAddToCart,
  onBuyNow,
}: ProductDetailPageProps) {
  const [activeMedia, setActiveMedia] = useState<{ type: "image" | "video"; idx: number }>({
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
          ((product.compare_at_price - currentPrice) / product.compare_at_price) * 100
        )
      : 0;

  const fbEmbedUrl = product.fb_video_url
    ? `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        product.fb_video_url
      )}&show_text=false&width=560`
    : null;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 sm:pb-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-600 hover:text-zinc-950 mb-5 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Sticky Gallery + Public Facebook Video Player */}
        <div className="lg:col-span-6 lg:sticky lg:top-20 space-y-3">
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200/80 flex items-center justify-center">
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
                  className="absolute bottom-3 right-3 bg-white/95 hover:bg-white text-zinc-900 text-xs font-semibold px-3 py-1.5 rounded-md flex items-center gap-1.5 shadow-sm"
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

          {/* Thumbnail Strip */}
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            {product.images.map((imgUrl, idx) => {
              const isSelected = activeMedia.type === "image" && activeMedia.idx === idx;
              return (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveMedia({ type: "image", idx })}
                  aria-label={`View image ${idx + 1}`}
                  className={`w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                    isSelected
                      ? "border-emerald-700"
                      : "border-zinc-200 opacity-75 hover:opacity-100"
                  }`}
                >
                  <ProductVisual src={imgUrl} alt={`${product.name} view ${idx + 1}`} />
                </button>
              );
            })}

            {fbEmbedUrl && (
              <button
                type="button"
                onClick={() => setActiveMedia({ type: "video", idx: 0 })}
                className={`w-24 h-16 rounded-lg border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 transition-all ${
                  activeMedia.type === "video"
                    ? "border-emerald-600"
                    : "border-zinc-700 opacity-85 hover:opacity-100"
                }`}
              >
                <PlayCircle className="w-5 h-5 text-emerald-400" />
                <span className="text-[11px] font-semibold">FB Video</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span className="font-semibold text-emerald-800">{product.category}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-zinc-800 font-semibold tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {product.rating.toFixed(1)} ({product.review_count} reviews)
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{product.sold_count} sold</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-950 leading-tight">
              {product.name}
            </h1>
          </div>

          {/* Dynamic Price & Stock */}
          <div className="py-4 border-y border-zinc-200/80 flex flex-wrap items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-extrabold text-zinc-950 tabular-nums">
                {formatTaka(currentPrice)}
              </span>
              {product.compare_at_price > currentPrice && (
                <>
                  <span className="text-base text-zinc-400 line-through tabular-nums">
                    {formatTaka(product.compare_at_price)}
                  </span>
                  <span className="text-xs font-semibold text-emerald-800 tabular-nums">
                    Save {discountPct}%
                  </span>
                </>
              )}
            </div>

            <span
              className={`text-sm font-semibold tabular-nums ${
                currentStock > 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {currentStock > 0
                ? `In Stock · ${currentStock} available`
                : "Out of Stock"}
            </span>
          </div>

          {/* Dynamic Variant Selectors */}
          {product.variants.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-zinc-900">
                Selected Variant:{" "}
                <span className="text-emerald-800">{selectedVariant?.label}</span>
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
                      className={`px-4 py-2.5 rounded-lg text-sm font-semibold border transition-colors whitespace-nowrap ${
                        isSelected
                          ? "border-emerald-700 bg-emerald-50 text-emerald-900"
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
          <div className="flex items-center gap-4">
            <span className="text-sm font-semibold text-zinc-900">Quantity</span>
            <div className="inline-flex items-center border border-zinc-300 rounded-lg bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-10 h-10 flex items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-l-lg"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-12 text-center text-sm font-bold text-zinc-950 tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) => Math.min(currentStock || 1, q + 1))
                }
                aria-label="Increase quantity"
                className="w-10 h-10 flex items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-r-lg"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Primary Action Buttons (Desktop & Tablet) */}
          <div className="hidden sm:grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={currentStock === 0}
              onClick={() => onAddToCart(product, selectedVariant, quantity)}
              className="h-12 px-5 rounded-lg border-2 border-zinc-900 text-zinc-900 hover:bg-zinc-900 hover:text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-40 whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Add to Cart</span>
            </button>
            <button
              type="button"
              disabled={currentStock === 0}
              onClick={() => onBuyNow(product, selectedVariant, quantity)}
              className="h-12 px-5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-40 whitespace-nowrap"
            >
              <Zap className="w-4 h-4" />
              <span>Buy Now</span>
            </button>
          </div>

          {/* Delivery & Discount Summary */}
          <div className="grid grid-cols-2 gap-4 py-4 border-y border-zinc-200/80 text-xs text-zinc-600">
            <div>
              <p className="font-semibold text-zinc-900 tabular-nums">
                Delivery: ৳60 Dhaka · ৳120 Outside
              </p>
              <p className="mt-0.5">Cash on delivery available nationwide</p>
            </div>
            <div>
              <p className="font-semibold text-emerald-800 tabular-nums">
                Advance Payment: ৳30 Off
              </p>
              <p className="mt-0.5">Instant discount with bKash or Nagad</p>
            </div>
          </div>

          {/* Description & Dynamic Specifications Table */}
          <div className="space-y-6 pt-2">
            <div>
              <h2 className="text-base font-bold text-zinc-950 mb-2">
                Description
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                {product.description}
              </p>
            </div>

            {product.specs && Object.keys(product.specs).length > 0 && (
              <div>
                <h2 className="text-base font-bold text-zinc-950 mb-3">
                  Specifications
                </h2>
                <dl className="divide-y divide-zinc-200/70 border-t border-b border-zinc-200/70 text-sm">
                  {Object.entries(product.specs).map(([key, value]) => (
                    <div key={key} className="py-2.5 flex justify-between gap-6">
                      <dt className="text-zinc-500 font-medium">{key}</dt>
                      <dd className="text-zinc-950 font-semibold text-right">
                        {Array.isArray(value) ? value.join(", ") : value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Verified Customer Reviews Section */}
      <section className="mt-14 pt-10 border-t border-zinc-200/80 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950">
              Verified Customer Reviews
            </h2>
            <p className="text-sm text-zinc-500 mt-1 tabular-nums">
              {product.rating.toFixed(1)} out of 5 · Based on {product.review_count} verified buyers
            </p>
          </div>
        </div>

        {product.reviews.length === 0 ? (
          <div className="bg-white border border-zinc-200/80 rounded-xl p-8 text-center text-sm text-zinc-500">
            No written reviews yet for this product. Be the first verified buyer to share feedback after delivery.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {product.reviews.map((review) => (
              <article
                key={review.id}
                className="bg-white border border-zinc-200/80 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-zinc-950">{review.author}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {review.location} · {review.date}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < review.rating ? "fill-amber-400 text-amber-400" : "text-zinc-200"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {review.verified && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified Purchase
                  </p>
                )}

                <p className="text-sm text-zinc-700 leading-relaxed">
                  {review.comment}
                </p>

                {review.photos.length > 0 && (
                  <div className="flex items-center gap-2.5 pt-1">
                    {review.photos.map((photoUrl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setLightboxPhoto(photoUrl)}
                        className="w-16 h-16 rounded-lg overflow-hidden border border-zinc-200 hover:border-emerald-700 transition-colors"
                        aria-label="Enlarge review photo"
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
      </section>

      {/* Mobile Sticky Bottom Action Bar (compact <= 15% mobile viewport cap) */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-zinc-200 px-4 py-2.5 grid grid-cols-2 gap-2.5 shadow-lg">
        <button
          type="button"
          disabled={currentStock === 0}
          onClick={() => onAddToCart(product, selectedVariant, quantity)}
          className="h-11 rounded-lg border border-zinc-900 text-zinc-900 font-semibold text-sm flex items-center justify-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Add to Cart</span>
        </button>
        <button
          type="button"
          disabled={currentStock === 0}
          onClick={() => onBuyNow(product, selectedVariant, quantity)}
          className="h-11 rounded-lg bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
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
              <ProductVisual src={lightboxPhoto} alt="Customer review attachment" />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
