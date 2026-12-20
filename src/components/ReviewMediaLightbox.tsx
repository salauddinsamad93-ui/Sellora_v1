import React, { useEffect, useId, useRef, useState } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Star,
  CheckCircle2,
} from "lucide-react";
import ProductVisual from "./ProductVisual";
import ProductVideoPlayer from "./ProductVideoPlayer";
import { useModalHistoryLayer } from "../lib/navigationStack";

export interface LightboxMediaItem {
  id: string;
  type: "photo" | "video";
  src: string;
  videoUrl?: string;
  duration?: string;
  caption?: string;
  fbVideoUrl?: string;
  author: string;
  location: string;
  date: string;
  rating: number;
  verified: boolean;
  variant?: string;
  comment: string;
}

interface ReviewMediaLightboxProps {
  items: LightboxMediaItem[];
  currentIndex: number | null;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

export default function ReviewMediaLightbox({
  items,
  currentIndex,
  onChangeIndex,
  onClose,
}: ReviewMediaLightboxProps) {
  const touchStartX = useRef<number | null>(null);
  const [expandedComment, setExpandedComment] = useState(false);
  const instanceId = useId();
  const isOpen = currentIndex !== null && items.length > 0;
  const { closeLayer } = useModalHistoryLayer(
    `review-media-lightbox-${instanceId}`,
    isOpen,
    onClose,
    { lockBodyScroll: true }
  );

  useEffect(() => {
    setExpandedComment(false);
  }, [currentIndex]);

  useEffect(() => {
    if (currentIndex === null || items.length === 0) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeLayer();
      } else if (e.key === "ArrowRight" && items.length > 1) {
        onChangeIndex((currentIndex + 1) % items.length);
      } else if (e.key === "ArrowLeft" && items.length > 1) {
        onChangeIndex((currentIndex - 1 + items.length) % items.length);
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [currentIndex, items.length, onChangeIndex, closeLayer]);

  if (!isOpen) return null;

  const activeItem = items[currentIndex];
  if (!activeItem) return null;

  const handlePrev = () => {
    onChangeIndex((currentIndex - 1 + items.length) % items.length);
  };

  const handleNext = () => {
    onChangeIndex((currentIndex + 1) % items.length);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black text-white flex flex-col select-none overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Customer review media viewer"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null || items.length <= 1) return;
        const diff = e.changedTouches[0].clientX - touchStartX.current;
        touchStartX.current = null;
        if (diff > 45) {
          handlePrev();
        } else if (diff < -45) {
          handleNext();
        }
      }}
    >
      {/* Top Overlay Bar: Close + Counter (e.g. 1/4) */}
      <div className="relative z-30 flex items-center justify-between px-4 py-3.5 bg-gradient-to-b from-black/85 to-transparent shrink-0">
        <button
          type="button"
          onClick={closeLayer}
          aria-label="Close media viewer"
          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="px-3 py-1 rounded-full bg-white/15 text-xs sm:text-sm font-semibold text-white tabular-nums">
          {currentIndex + 1}/{items.length}
        </div>

        <div className="w-9" aria-hidden="true" />
      </div>

      {/* Center Media Stage */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center px-2 sm:px-14 overflow-hidden">
        {activeItem.type === "video" ? (
          activeItem.videoUrl ? (
            <div className="w-full max-w-2xl max-h-[68vh] rounded-lg overflow-hidden bg-black flex items-center justify-center">
              <video
                key={activeItem.id}
                src={activeItem.videoUrl}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[68vh] rounded-lg bg-black"
              />
            </div>
          ) : (
            <div className="w-full max-w-2xl aspect-[4/3] max-h-full rounded-lg overflow-hidden bg-zinc-950">
              <ProductVideoPlayer
                key={activeItem.id}
                title={`Review by ${activeItem.author}`}
                poster={activeItem.src}
                fbVideoUrl={activeItem.fbVideoUrl}
                durationLabel={activeItem.duration || "0:12"}
                highlights={
                  activeItem.caption
                    ? [activeItem.caption]
                    : [activeItem.comment]
                }
                autoPlay={true}
              />
            </div>
          )
        ) : (
          <div className="w-full h-full max-w-4xl flex items-center justify-center">
            <ProductVisual
              src={activeItem.src}
              alt={`Review photo by ${activeItem.author}`}
              className="max-w-full max-h-full w-auto h-auto object-contain"
            />
          </div>
        )}

        {/* Left / Right Navigation Arrows */}
        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous review media"
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors z-30"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next review media"
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors z-30"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Storefront Reviewer Info & Comment Overlay */}
      <div className="relative z-30 bg-gradient-to-t from-black via-black/90 to-black/40 px-4 sm:px-8 pt-5 pb-5 sm:pb-6 shrink-0">
        <div className="max-w-3xl mx-auto space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="text-sm font-bold text-white truncate">
                {activeItem.author}
              </span>
              {activeItem.verified && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Verified
                </span>
              )}
              <span className="text-xs text-zinc-400">· {activeItem.date}</span>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-3.5 h-3.5 ${
                    i < activeItem.rating
                      ? "fill-[#F59E0B] text-[#F59E0B]"
                      : "text-zinc-600"
                  }`}
                />
              ))}
            </div>
          </div>

          {activeItem.variant && (
            <p className="text-[11px] text-zinc-400">
              Variant: <span className="text-zinc-200">{activeItem.variant}</span>
            </p>
          )}

          <p
            onClick={() => setExpandedComment((prev) => !prev)}
            className={`text-xs sm:text-sm text-zinc-100 leading-relaxed cursor-pointer ${
              expandedComment ? "max-h-36 overflow-y-auto" : "line-clamp-3"
            }`}
          >
            {activeItem.comment}
          </p>
        </div>
      </div>
    </div>
  );
}
