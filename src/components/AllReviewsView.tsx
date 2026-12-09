import React, { useState, useMemo, useEffect } from "react";
import {
  ArrowLeft,
  Star,
  CheckCircle2,
  Play,
  Camera,
  ChevronDown,
  Store,
} from "lucide-react";
import { Product, ProductReview } from "../types/store";
import ProductVisual from "./ProductVisual";
import ReviewMediaLightbox, { LightboxMediaItem } from "./ReviewMediaLightbox";

export type ReviewFilterTab = "all" | "media" | "low" | "star";

interface AllReviewsViewProps {
  product: Product;
  initialFilter: ReviewFilterTab;
  initialStar?: number | null;
  onClose: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}

function reviewHasMedia(review: ProductReview): boolean {
  return (review.photos && review.photos.length > 0) || Boolean(review.videos && review.videos.length > 0);
}

export default function AllReviewsView({
  product,
  initialFilter,
  initialStar = null,
  onClose,
}: AllReviewsViewProps) {
  const [activeTab, setActiveTab] = useState<ReviewFilterTab>(initialFilter);
  const [selectedStar, setSelectedStar] = useState<number>(initialStar || 5);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Lock body scroll while full-page All Reviews view is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Close on Escape when lightbox isn't open
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && lightboxIndex === null) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightboxIndex, onClose]);

  const reviews = product.reviews;

  // Counts for tabs & breakdown bars
  const mediaReviewCount = useMemo(
    () => reviews.filter(reviewHasMedia).length,
    [reviews]
  );

  const lowRatingCount = useMemo(
    () => reviews.filter((r) => r.rating <= 3).length,
    [reviews]
  );

  const starCounts = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((r) => {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[clamped] = (counts[clamped] || 0) + 1;
    });
    return counts;
  }, [reviews]);

  // Filtered vertical feed
  const filteredReviews = useMemo(() => {
    if (activeTab === "media") {
      return reviews.filter(reviewHasMedia);
    }
    if (activeTab === "low") {
      return reviews.filter((r) => r.rating <= 3);
    }
    if (activeTab === "star") {
      return reviews.filter((r) => Math.round(r.rating) === selectedStar);
    }
    return reviews;
  }, [reviews, activeTab, selectedStar]);

  // Build flat media list for currently visible reviews so lightbox counter & swipe stay consistent
  const visibleLightboxItems = useMemo<LightboxMediaItem[]>(() => {
    const list: LightboxMediaItem[] = [];
    filteredReviews.forEach((review) => {
      (review.videos || []).forEach((vid) => {
        list.push({
          id: `vid-${review.id}-${vid.id}`,
          type: "video",
          src: vid.thumbnail,
          videoUrl: vid.video_url,
          duration: vid.duration,
          caption: vid.caption,
          fbVideoUrl: vid.fb_video_url,
          author: review.author,
          location: review.location,
          date: review.date,
          rating: review.rating,
          verified: review.verified,
          variant: review.variant,
          comment: review.comment,
        });
      });
      (review.photos || []).forEach((photoUrl, pIdx) => {
        list.push({
          id: `img-${review.id}-${pIdx}`,
          type: "photo",
          src: photoUrl,
          author: review.author,
          location: review.location,
          date: review.date,
          rating: review.rating,
          verified: review.verified,
          variant: review.variant,
          comment: review.comment,
        });
      });
    });
    return list;
  }, [filteredReviews]);

  const handleOpenMedia = (mediaId: string) => {
    const idx = visibleLightboxItems.findIndex((item) => item.id === mediaId);
    if (idx >= 0) {
      setLightboxIndex(idx);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#f5f5f5] overflow-y-auto overflow-x-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="All customer ratings and reviews"
    >
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="max-w-4xl mx-auto px-3 sm:px-5 h-14 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to product details"
            className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-800 flex items-center justify-center shrink-0 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm sm:text-base font-bold text-zinc-950 leading-tight">
              Ratings & Reviews
            </h1>
            <p className="text-xs text-zinc-500 truncate">{product.name}</p>
          </div>
          <div className="shrink-0 text-xs font-bold text-zinc-800 tabular-nums bg-[#f5f5f5] px-2.5 py-1 rounded-md">
            {product.review_count} Ratings
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-3 sm:px-5 py-4 pb-12 space-y-3.5">
        {/* Overall Rating Summary Card */}
        <section className="bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            {/* Average Score */}
            <div className="sm:col-span-5 flex sm:flex-col items-center sm:items-start justify-between sm:justify-center gap-3 sm:border-r sm:border-zinc-100 sm:pr-4">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-extrabold text-zinc-950 tabular-nums">
                    {product.rating.toFixed(1)}
                  </span>
                  <span className="text-sm font-semibold text-zinc-400">/ 5</span>
                </div>
                <div className="flex items-center gap-0.5 mt-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < Math.round(product.rating)
                          ? "fill-[#F59E0B] text-[#F59E0B]"
                          : "text-zinc-200"
                      }`}
                    />
                  ))}
                </div>
              </div>
              <p className="text-xs text-zinc-500 tabular-nums text-right sm:text-left">
                {product.review_count} verified ratings · {reviews.length} written reviews
              </p>
            </div>

            {/* 5★ to 1★ Breakdown Bars */}
            <div className="sm:col-span-7 space-y-1.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = starCounts[star] || 0;
                const pct =
                  reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                const isSelectedBar = activeTab === "star" && selectedStar === star;

                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => {
                      setActiveTab("star");
                      setSelectedStar(star);
                    }}
                    className={`w-full flex items-center gap-2 text-xs py-0.5 px-1.5 rounded transition-colors ${
                      isSelectedBar ? "bg-brand/10" : "hover:bg-zinc-50"
                    }`}
                  >
                    <span className="w-8 font-semibold text-zinc-700 text-left shrink-0 tabular-nums inline-flex items-center gap-0.5">
                      {star}
                      <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                    </span>
                    <div className="flex-1 h-2 bg-zinc-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#F59E0B] rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-zinc-500 tabular-nums shrink-0">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Filter Tabs Bar */}
        <section className="bg-white rounded-xl border border-zinc-200/80 p-3 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap ${
                activeTab === "all"
                  ? "border-brand bg-brand/10 text-brand"
                  : "border-zinc-200 bg-[#f5f5f5] text-zinc-700 hover:border-zinc-300"
              }`}
            >
              All ({reviews.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("media")}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === "media"
                  ? "border-brand bg-brand/10 text-brand"
                  : "border-zinc-200 bg-[#f5f5f5] text-zinc-700 hover:border-zinc-300"
              }`}
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span>With Photos & Videos ({mediaReviewCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("low")}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap ${
                activeTab === "low"
                  ? "border-brand bg-brand/10 text-brand"
                  : "border-zinc-200 bg-[#f5f5f5] text-zinc-700 hover:border-zinc-300"
              }`}
            >
              Low Rating ({lowRatingCount})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("star")}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                activeTab === "star"
                  ? "border-brand bg-brand/10 text-brand"
                  : "border-zinc-200 bg-[#f5f5f5] text-zinc-700 hover:border-zinc-300"
              }`}
            >
              <span>
                {activeTab === "star" ? `Star: ${selectedStar}★` : "By Star Rating"}
              </span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>

          {/* Sub-selector for By Star Rating (5★, 4★, 3★, 2★, 1★) */}
          {activeTab === "star" && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-zinc-100">
              {[5, 4, 3, 2, 1].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setSelectedStar(star)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border inline-flex items-center gap-1 transition-colors tabular-nums ${
                    selectedStar === star
                      ? "border-brand bg-brand text-brand-fg"
                      : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                  }`}
                >
                  <span>{star}</span>
                  <Star
                    className={`w-3 h-3 ${
                      selectedStar === star
                        ? "fill-white text-white"
                        : "fill-[#F59E0B] text-[#F59E0B]"
                    }`}
                  />
                  <span className="opacity-80">({starCounts[star] || 0})</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Vertical Scrollable Feed of Matching Reviews */}
        {filteredReviews.length === 0 ? (
          <div className="bg-white rounded-xl border border-zinc-200/80 p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-zinc-800">
              No reviews match this filter yet.
            </p>
            <p className="text-xs text-zinc-500">
              Try another filter or view all verified customer reviews for this product.
            </p>
            {activeTab !== "all" && (
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className="px-4 py-2 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs font-semibold transition-colors"
              >
                Show All Reviews ({reviews.length})
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredReviews.map((review) => {
              const hasMedia = reviewHasMedia(review);
              return (
                <article
                  key={review.id}
                  className="bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-3"
                >
                  {/* Reviewer Header: Avatar Initials, Name, Verified, Date & Variant */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-brand/15 text-brand font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                        {getInitials(review.author)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-zinc-950">
                            {review.author}
                          </span>
                          {review.verified && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              Verified Purchase
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5 break-words">
                          {review.date}
                          {review.location ? ` · ${review.location}` : ""}
                        </p>
                        {review.variant && (
                          <p className="text-[11px] text-zinc-500 mt-0.5 break-words">
                            Variant:{" "}
                            <span className="font-medium text-zinc-700">
                              {review.variant}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Star Rating */}
                    <div className="flex items-center gap-0.5 shrink-0 pt-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < review.rating
                              ? "fill-[#F59E0B] text-[#F59E0B]"
                              : "text-zinc-200"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Full Review Comment */}
                  <p className="text-sm text-zinc-700 leading-relaxed break-words">
                    {review.comment}
                  </p>

                  {/* Attached Videos & Photos right inside the review card */}
                  {hasMedia && (
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      {(review.videos || []).map((vid) => (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() =>
                            handleOpenMedia(`vid-${review.id}-${vid.id}`)
                          }
                          aria-label={`Play review video by ${review.author}`}
                          className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-lg overflow-hidden border border-zinc-200 hover:border-brand transition-colors shrink-0 group bg-black"
                        >
                          {vid.video_url ? (
                            <video
                              src={vid.video_url}
                              muted
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-150"
                            />
                          ) : (
                            <ProductVisual
                              src={vid.thumbnail}
                              alt={`Review video by ${review.author}`}
                              className="group-hover:scale-105 transition-transform duration-150"
                            />
                          )}
                          <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center">
                            <span className="w-8 h-8 rounded-full bg-brand text-brand-fg flex items-center justify-center shadow-md">
                              <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                            </span>
                            <span className="text-[10px] font-bold text-white mt-1 bg-black/55 px-1.5 py-0.5 rounded tabular-nums">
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
                            handleOpenMedia(`img-${review.id}-${pIdx}`)
                          }
                          aria-label={`View review photo ${pIdx + 1} by ${review.author}`}
                          className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg overflow-hidden border border-zinc-200 hover:border-brand transition-colors shrink-0 group"
                        >
                          <ProductVisual
                            src={photoUrl}
                            alt={`Review photo ${pIdx + 1} by ${review.author}`}
                            className="group-hover:scale-105 transition-transform duration-150"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Read-Only Daraz-Style Seller Response Box */}
                  {review.seller_reply && (
                    <div className="mt-2 ml-2 sm:ml-4 bg-[#f8f9fa] border-l-[3px] border-brand rounded-r-lg p-3 sm:p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900">
                          <Store className="w-3.5 h-3.5 text-brand shrink-0" />
                          <span>Seller Response</span>
                        </div>
                        {review.seller_reply_date && (
                          <span className="text-[11px] text-zinc-500">
                            {review.seller_reply_date}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed break-words">
                        {review.seller_reply}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Step 3: Full-Screen Black Media Viewer Lightbox */}
      <ReviewMediaLightbox
        items={visibleLightboxItems}
        currentIndex={lightboxIndex}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />
    </div>
  );
}
