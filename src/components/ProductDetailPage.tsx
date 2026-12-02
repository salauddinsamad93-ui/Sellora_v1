import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  ArrowLeft,
  Star,
  CheckCircle2,
  ShoppingCart,
  Zap,
  Play,
  X,
  Minus,
  Plus,
  Truck,
  ShieldCheck,
  Wallet,
  ChevronLeft,
  ChevronRight,
  Images,
} from "lucide-react";
import { Product, ProductVariant } from "../types/store";
import { formatTaka } from "../utils/formatters";
import ProductVisual from "./ProductVisual";
import ProductCard from "./ProductCard";
import ProductVideoPlayer from "./ProductVideoPlayer";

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

interface ReviewMediaItem {
  id: string;
  type: "photo" | "video";
  src: string;
  duration?: string;
  caption?: string;
  fbVideoUrl?: string;
  author: string;
  location: string;
  date: string;
  rating: number;
  verified: boolean;
  comment: string;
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

  // Interactive Review Media Gallery Lightbox state
  const [reviewLightboxIndex, setReviewLightboxIndex] = useState<number | null>(
    null
  );
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setActiveMedia({ type: "image", idx: 0 });
    setSelectedVariant(product.variants[0] || null);
    setQuantity(1);
    setReviewLightboxIndex(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [product]);

  // Flatten ALL customer review photos and videos into a unified browsable gallery
  const allReviewMedia = useMemo<ReviewMediaItem[]>(() => {
    const items: ReviewMediaItem[] = [];
    product.reviews.forEach((review) => {
      (review.videos || []).forEach((vid) => {
        items.push({
          id: `vid-${review.id}-${vid.id}`,
          type: "video",
          src: vid.thumbnail,
          duration: vid.duration,
          caption: vid.caption,
          fbVideoUrl: vid.fb_video_url,
          author: review.author,
          location: review.location,
          date: review.date,
          rating: review.rating,
          verified: review.verified,
          comment: review.comment,
        });
      });
      (review.photos || []).forEach((photoUrl, pIdx) => {
        items.push({
          id: `img-${review.id}-${pIdx}`,
          type: "photo",
          src: photoUrl,
          author: review.author,
          location: review.location,
          date: review.date,
          rating: review.rating,
          verified: review.verified,
          comment: review.comment,
        });
      });
    });
    return items;
  }, [product.reviews]);

  // Keyboard navigation for Review Media Lightbox
  useEffect(() => {
    if (reviewLightboxIndex === null) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setReviewLightboxIndex(null);
      } else if (e.key === "ArrowRight") {
        setReviewLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % allReviewMedia.length
        );
      } else if (e.key === "ArrowLeft") {
        setReviewLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + allReviewMedia.length) % allReviewMedia.length
        );
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [reviewLightboxIndex, allReviewMedia.length]);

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

  const hasProductVideo = Boolean(
    product.fb_video_url || (product.video_highlights && product.video_highlights.length > 0)
  );

  const relatedProducts = useMemo(() => {
    return allProducts
      .filter((p) => p.category === product.category && p.id !== product.id)
      .slice(0, 5);
  }, [allProducts, product.category, product.id]);

  const activeReviewMediaItem =
    reviewLightboxIndex !== null ? allReviewMedia[reviewLightboxIndex] : null;

  const openSpecificReviewMedia = (mediaId: string) => {
    const idx = allReviewMedia.findIndex((m) => m.id === mediaId);
    setReviewLightboxIndex(idx >= 0 ? idx : 0);
  };

  return (
    <main className="w-full max-w-7xl mx-auto px-3 sm:px-5 py-4 sm:py-6 pb-24 sm:pb-12 space-y-4 sm:space-y-5 overflow-x-hidden">
      {/* Breadcrumb Back Bar */}
      <div className="flex items-center gap-2 text-xs text-zinc-500 min-w-0">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 font-semibold text-zinc-700 hover:text-[#F85606] transition-colors shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>
        <span aria-hidden="true">/</span>
        <span className="truncate shrink-0">{product.category}</span>
        <span aria-hidden="true">/</span>
        <span className="truncate text-zinc-800 font-medium min-w-0">
          {product.name}
        </span>
      </div>

      {/* TOP MODULE: Daraz-Style Photo + Video Gallery + Purchase Controls + Delivery Panel */}
      <section className="bg-white rounded-xl border border-zinc-200/80 p-3.5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          {/* Left: Unified Photos + Playable Product Video Gallery */}
          <div className="lg:col-span-5 space-y-2.5 min-w-0">
            <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200/70 flex items-center justify-center">
              {activeMedia.type === "video" && hasProductVideo ? (
                <ProductVideoPlayer
                  title={product.name}
                  poster={product.images[0]}
                  alternateImages={product.images}
                  fbVideoUrl={product.fb_video_url}
                  durationLabel={product.video_duration || "0:16"}
                  highlights={product.video_highlights}
                  autoPlay={true}
                />
              ) : (
                <>
                  <ProductVisual
                    src={product.images[activeMedia.idx]}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                  {hasProductVideo && (
                    <button
                      type="button"
                      onClick={() => setActiveMedia({ type: "video", idx: 0 })}
                      className="absolute bottom-3 left-3 bg-zinc-950/80 hover:bg-[#F85606] text-white text-xs font-semibold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 shadow-md transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Play Video ({product.video_duration || "0:16"})</span>
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Daraz-Style Thumbnail Strip (Video Thumbnail with Play Badge + Product Photos) */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {hasProductVideo && (
                <button
                  type="button"
                  onClick={() => setActiveMedia({ type: "video", idx: 0 })}
                  aria-label="Play product video"
                  className={`relative w-16 h-14 sm:w-20 sm:h-16 rounded-md overflow-hidden border-2 shrink-0 transition-all ${
                    activeMedia.type === "video"
                      ? "border-[#F85606]"
                      : "border-zinc-200 opacity-85 hover:opacity-100"
                  }`}
                >
                  <ProductVisual
                    src={product.images[0]}
                    alt={`${product.name} video thumbnail`}
                  />
                  <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center">
                    <span className="w-6 h-6 rounded-full bg-[#F85606] text-white flex items-center justify-center shadow">
                      <Play className="w-3 h-3 fill-white ml-0.5" />
                    </span>
                    <span className="text-[9px] font-bold text-white mt-0.5">
                      {product.video_duration || "0:16"}
                    </span>
                  </div>
                </button>
              )}

              {product.images.map((imgUrl, idx) => {
                const isSelected =
                  activeMedia.type === "image" && activeMedia.idx === idx;
                return (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveMedia({ type: "image", idx })}
                    aria-label={`View image ${idx + 1}`}
                    className={`w-16 h-14 sm:w-20 sm:h-16 rounded-md overflow-hidden border-2 shrink-0 transition-all ${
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
            </div>
          </div>

          {/* Center: Product Info, Variants, Quantity & Action Buttons */}
          <div className="lg:col-span-4 space-y-4 min-w-0">
            <div className="space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 leading-snug break-words">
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
                        className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium border transition-colors ${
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
          <div className="lg:col-span-3 bg-[#fafafa] rounded-lg border border-zinc-200/80 p-4 space-y-3.5 text-xs min-w-0">
            <p className="font-bold text-zinc-900 text-sm">Delivery & Payment</p>

            <div className="flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-[#F85606] shrink-0 mt-0.5" />
              <div className="min-w-0">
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
              <div className="min-w-0">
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
              <div className="min-w-0">
                <p className="font-semibold text-zinc-900">
                  12-Hour Free Cancellation
                </p>
                <p className="text-zinc-600 mt-0.5">
                  Self-cancel anytime within 12 hours before order confirmation.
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

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-2 min-w-0">
            <h3 className="text-sm font-bold text-zinc-900">Description</h3>
            <p className="text-sm text-zinc-600 leading-relaxed break-words">
              {product.description}
            </p>
          </div>

          <div className="lg:col-span-6 space-y-2 min-w-0">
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
                    <dt className="col-span-5 px-3 py-2.5 text-zinc-500 font-medium border-r border-zinc-100 break-words">
                      {key}
                    </dt>
                    <dd className="col-span-7 px-3 py-2.5 text-zinc-900 font-semibold break-words">
                      {Array.isArray(value) ? value.join(", ") : value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </section>

      {/* SECTION B: Interactive Ratings & Verified Customer Reviews with All Photos & Videos Gallery */}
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

        {/* Clickable Customer Photos & Videos Preview Strip */}
        {allReviewMedia.length > 0 && (
          <div className="px-4 sm:px-6 py-4 border-b border-zinc-100 bg-zinc-50/60 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-zinc-900">
                <Images className="w-4 h-4 text-[#F85606] shrink-0" />
                <span>Customer Photos & Videos ({allReviewMedia.length})</span>
              </div>
              <button
                type="button"
                onClick={() => setReviewLightboxIndex(0)}
                className="text-xs font-semibold text-[#F85606] hover:underline whitespace-nowrap shrink-0"
              >
                View All Media
              </button>
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {allReviewMedia.map((media, idx) => (
                <button
                  key={media.id}
                  type="button"
                  onClick={() => setReviewLightboxIndex(idx)}
                  aria-label={`Open customer ${media.type} from ${media.author}`}
                  className="relative w-18 h-18 sm:w-20 sm:h-20 rounded-lg overflow-hidden border border-zinc-200 hover:border-[#F85606] shrink-0 transition-colors group"
                >
                  <ProductVisual
                    src={media.src}
                    alt={`${media.type} by ${media.author}`}
                    className="group-hover:scale-105 transition-transform duration-150"
                  />
                  {media.type === "video" && (
                    <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center">
                      <span className="w-7 h-7 rounded-full bg-[#F85606] text-white flex items-center justify-center shadow">
                        <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                      </span>
                      {media.duration && (
                        <span className="text-[10px] font-bold text-white mt-0.5 tabular-nums">
                          {media.duration}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Individual Verified Reviews List */}
        <div className="p-4 sm:p-6">
          {product.reviews.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4 text-center">
              No written reviews yet for this product. Verified buyers can share photos and videos after delivery.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {product.reviews.map((review) => (
                <article
                  key={review.id}
                  className="py-4 first:pt-0 last:pb-0 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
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
                    <div className="flex items-center gap-0.5 shrink-0">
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

                  <p className="text-sm text-zinc-700 leading-relaxed break-words">
                    {review.comment}
                  </p>

                  {/* Review Video Clips & Photos */}
                  {((review.videos && review.videos.length > 0) ||
                    review.photos.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {(review.videos || []).map((vid) => (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() =>
                            openSpecificReviewMedia(`vid-${review.id}-${vid.id}`)
                          }
                          aria-label={`Play review video by ${review.author}`}
                          className="relative w-16 h-16 rounded-md overflow-hidden border border-zinc-200 hover:border-[#F85606] transition-colors"
                        >
                          <ProductVisual
                            src={vid.thumbnail}
                            alt={`Review video by ${review.author}`}
                          />
                          <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center">
                            <span className="w-6 h-6 rounded-full bg-[#F85606] text-white flex items-center justify-center">
                              <Play className="w-3 h-3 fill-white ml-0.5" />
                            </span>
                            <span className="text-[9px] font-bold text-white mt-0.5 tabular-nums">
                              {vid.duration}
                            </span>
                          </div>
                        </button>
                      ))}

                      {review.photos.map((photoUrl, pIdx) => (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() =>
                            openSpecificReviewMedia(`img-${review.id}-${pIdx}`)
                          }
                          aria-label={`View review photo by ${review.author}`}
                          className="w-16 h-16 rounded-md overflow-hidden border border-zinc-200 hover:border-[#F85606] transition-colors"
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
        <section
          aria-labelledby="related-products-heading"
          className="space-y-3 pt-2"
        >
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

      {/* FULL-SCREEN INTERACTIVE REVIEW MEDIA GALLERY LIGHTBOX */}
      {activeReviewMediaItem && reviewLightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/90 flex items-center justify-center p-2 sm:p-5"
          onClick={() => setReviewLightboxIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Customer review photos and videos gallery"
        >
          <div
            className="relative w-full max-w-4xl bg-zinc-950 sm:bg-white rounded-2xl overflow-hidden shadow-2xl border border-zinc-800 sm:border-zinc-200 max-h-[94vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null || allReviewMedia.length <= 1) return;
              const diff = e.changedTouches[0].clientX - touchStartX.current;
              touchStartX.current = null;
              if (diff > 45) {
                setReviewLightboxIndex(
                  (reviewLightboxIndex - 1 + allReviewMedia.length) %
                    allReviewMedia.length
                );
              } else if (diff < -45) {
                setReviewLightboxIndex(
                  (reviewLightboxIndex + 1) % allReviewMedia.length
                );
              }
            }}
          >
            {/* Top Modal Header */}
            <div className="px-4 py-3 bg-zinc-900 sm:bg-white border-b border-zinc-800 sm:border-zinc-200 flex items-center justify-between gap-3">
              <div className="text-xs sm:text-sm font-bold text-white sm:text-zinc-950 tabular-nums">
                Customer Media · {reviewLightboxIndex + 1} / {allReviewMedia.length}
              </div>
              <button
                type="button"
                onClick={() => setReviewLightboxIndex(null)}
                aria-label="Close review media gallery"
                className="w-8 h-8 rounded-lg bg-zinc-800 sm:bg-zinc-100 hover:bg-zinc-700 sm:hover:bg-zinc-200 text-white sm:text-zinc-700 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Main Viewer + Reviewer Info */}
            <div className="grid grid-cols-1 md:grid-cols-12 flex-1 overflow-y-auto">
              {/* Media Viewport */}
              <div className="md:col-span-7 relative bg-black flex items-center justify-center aspect-[4/3] md:aspect-auto md:min-h-[380px]">
                {activeReviewMediaItem.type === "video" ? (
                  <ProductVideoPlayer
                    key={activeReviewMediaItem.id}
                    title={`Review by ${activeReviewMediaItem.author}`}
                    poster={activeReviewMediaItem.src}
                    fbVideoUrl={activeReviewMediaItem.fbVideoUrl}
                    durationLabel={activeReviewMediaItem.duration || "0:12"}
                    highlights={
                      activeReviewMediaItem.caption
                        ? [activeReviewMediaItem.caption]
                        : [activeReviewMediaItem.comment]
                    }
                    autoPlay={true}
                  />
                ) : (
                  <ProductVisual
                    src={activeReviewMediaItem.src}
                    alt={`Review photo by ${activeReviewMediaItem.author}`}
                    className="w-full h-full object-contain bg-black"
                  />
                )}

                {allReviewMedia.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setReviewLightboxIndex(
                          (reviewLightboxIndex - 1 + allReviewMedia.length) %
                            allReviewMedia.length
                        )
                      }
                      aria-label="Previous media"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center transition-colors z-20"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setReviewLightboxIndex(
                          (reviewLightboxIndex + 1) % allReviewMedia.length
                        )
                      }
                      aria-label="Next media"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center transition-colors z-20"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {/* Reviewer Details Column */}
              <div className="md:col-span-5 bg-white p-4 sm:p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-zinc-950">
                        {activeReviewMediaItem.author}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {activeReviewMediaItem.location} ·{" "}
                        {activeReviewMediaItem.date}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < activeReviewMediaItem.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-zinc-200"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {activeReviewMediaItem.verified && (
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verified Purchase
                    </p>
                  )}

                  {activeReviewMediaItem.caption && (
                    <p className="text-xs font-semibold text-zinc-800 bg-[#f5f5f5] px-3 py-2 rounded-md">
                      Clip: {activeReviewMediaItem.caption}
                    </p>
                  )}

                  <p className="text-sm text-zinc-700 leading-relaxed">
                    {activeReviewMediaItem.comment}
                  </p>
                </div>

                {/* Bottom Filmstrip Selector */}
                {allReviewMedia.length > 1 && (
                  <div className="pt-3 border-t border-zinc-200 space-y-2">
                    <p className="text-[11px] font-semibold text-zinc-500">
                      All Customer Photos & Videos (Swipe or tap)
                    </p>
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {allReviewMedia.map((m, idx) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setReviewLightboxIndex(idx)}
                          className={`relative w-13 h-13 rounded-md overflow-hidden border-2 shrink-0 transition-all ${
                            idx === reviewLightboxIndex
                              ? "border-[#F85606]"
                              : "border-zinc-200 opacity-70 hover:opacity-100"
                          }`}
                        >
                          <ProductVisual src={m.src} alt={m.author} />
                          {m.type === "video" && (
                            <span className="absolute inset-0 bg-black/35 flex items-center justify-center">
                              <Play className="w-3.5 h-3.5 text-white fill-white" />
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
