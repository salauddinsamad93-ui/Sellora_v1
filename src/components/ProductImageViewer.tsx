import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import ProductVisual from "./ProductVisual";

interface ProductImageViewerProps {
  images: string[];
  productName: string;
  initialIndex: number | null;
  onClose: () => void;
}

/**
 * Pure full-screen black mobile gallery product image viewer:
 * - Hides all descriptions, prices, headers, and distractions.
 * - Preserves natural image aspect ratio (object-contain).
 * - Supports horizontal swipe, pinch-to-zoom, double-tap/tap zoom, and pan when zoomed.
 * - Pushes a browser history state on open so pressing the phone's physical/system Back
 *   button OR tapping the top-left Back arrow cleanly returns to the product page.
 */
export default function ProductImageViewer({
  images,
  productName,
  initialIndex,
  onClose,
}: ProductImageViewerProps) {
  const isOpen = initialIndex !== null && images.length > 0;
  const [currentIndex, setCurrentIndex] = useState(initialIndex ?? 0);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  // History state coordination refs
  const hasPushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Touch gesture refs (swipe, pinch zoom, pan, double tap)
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const panStartOffset = useRef({ x: 0, y: 0 });
  const pinchStartDist = useRef<number | null>(null);
  const pinchStartScale = useRef(1);
  const lastTapTimeRef = useRef(0);

  useEffect(() => {
    if (initialIndex !== null) {
      setCurrentIndex(
        Math.max(0, Math.min(images.length - 1, initialIndex))
      );
      setScale(1);
      setOffset({ x: 0, y: 0 });
    }
  }, [initialIndex, images.length]);

  const resetZoom = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const handleRequestClose = useCallback(() => {
    if (hasPushedHistoryRef.current && !closedByPopStateRef.current) {
      hasPushedHistoryRef.current = false;
      window.history.back();
    } else {
      onCloseRef.current();
    }
  }, []);

  // Push browser history state on open & listen to phone/browser Back button (popstate)
  useEffect(() => {
    if (!isOpen) return;

    closedByPopStateRef.current = false;
    try {
      window.history.pushState(
        { productGalleryViewer: true, ts: Date.now() },
        ""
      );
      hasPushedHistoryRef.current = true;
    } catch {
      hasPushedHistoryRef.current = false;
    }

    const handlePopState = () => {
      if (hasPushedHistoryRef.current) {
        hasPushedHistoryRef.current = false;
        closedByPopStateRef.current = true;
        onCloseRef.current();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    window.addEventListener("popstate", handlePopState);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("popstate", handlePopState);
      // Clean up pushed state if component unmounts unexpectedly while still open
      if (hasPushedHistoryRef.current && !closedByPopStateRef.current) {
        hasPushedHistoryRef.current = false;
      }
    };
  }, [isOpen]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleRequestClose();
      } else if (e.key === "ArrowRight" && images.length > 1) {
        resetZoom();
        setCurrentIndex((prev) => (prev + 1) % images.length);
      } else if (e.key === "ArrowLeft" && images.length > 1) {
        resetZoom();
        setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, images.length, handleRequestClose, resetZoom]);

  if (!isOpen) return null;

  const activeImage = images[currentIndex] || images[0];

  const handlePrev = () => {
    resetZoom();
    setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNext = () => {
    resetZoom();
    setCurrentIndex((prev) => (prev + 1) % images.length);
  };

  const toggleTapZoom = () => {
    if (scale > 1.05) {
      resetZoom();
    } else {
      setScale(2.2);
      setOffset({ x: 0, y: 0 });
    }
  };

  const getTouchDistance = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinchStartDist.current = getTouchDistance(e.touches[0], e.touches[1]);
      pinchStartScale.current = scale;
      touchStartX.current = null;
      touchStartY.current = null;
    } else if (e.touches.length === 1) {
      touchStartX.current = e.touches[0].clientX;
      touchStartY.current = e.touches[0].clientY;
      panStartOffset.current = { ...offset };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDist.current !== null) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const nextScale = Math.min(
        3.5,
        Math.max(1, pinchStartScale.current * (dist / pinchStartDist.current))
      );
      setScale(nextScale);
      if (nextScale <= 1.02) {
        setOffset({ x: 0, y: 0 });
      }
    } else if (
      e.touches.length === 1 &&
      scale > 1.05 &&
      touchStartX.current !== null &&
      touchStartY.current !== null
    ) {
      const dx = e.touches[0].clientX - touchStartX.current;
      const dy = e.touches[0].clientY - touchStartY.current;
      const maxPan = 180 * (scale - 1);
      setOffset({
        x: Math.max(-maxPan, Math.min(maxPan, panStartOffset.current.x + dx)),
        y: Math.max(-maxPan, Math.min(maxPan, panStartOffset.current.y + dy)),
      });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (pinchStartDist.current !== null) {
      pinchStartDist.current = null;
      if (scale < 1.08) resetZoom();
      return;
    }

    if (
      touchStartX.current !== null &&
      touchStartY.current !== null &&
      e.changedTouches.length === 1
    ) {
      const dx = e.changedTouches[0].clientX - touchStartX.current;
      const dy = e.changedTouches[0].clientY - touchStartY.current;
      touchStartX.current = null;
      touchStartY.current = null;

      // Horizontal swipe between photos when not zoomed in
      if (scale <= 1.05 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
        if (dx > 0 && images.length > 1) {
          handlePrev();
        } else if (dx < 0 && images.length > 1) {
          handleNext();
        }
        return;
      }

      // Tap / double-tap detection
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        const now = Date.now();
        if (now - lastTapTimeRef.current < 300) {
          toggleTapZoom();
          lastTapTimeRef.current = 0;
        } else {
          lastTapTimeRef.current = now;
        }
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black text-white flex flex-col select-none overflow-hidden touch-none"
      role="dialog"
      aria-modal="true"
      aria-label={`${productName} full screen gallery`}
    >
      {/* Pure Minimal Top Overlay: Clean Back Arrow (top-left) + Photo Counter + Zoom Button */}
      <div className="relative z-30 flex items-center justify-between px-3 sm:px-5 py-3 shrink-0">
        <button
          type="button"
          onClick={handleRequestClose}
          aria-label="Back to product"
          className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center transition-all"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <span className="text-xs sm:text-sm font-semibold text-white/90 tabular-nums">
          {currentIndex + 1} / {images.length}
        </span>

        <button
          type="button"
          onClick={toggleTapZoom}
          aria-label={scale > 1.05 ? "Zoom out" : "Zoom in"}
          className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center transition-all"
        >
          {scale > 1.05 ? (
            <ZoomOut className="w-5 h-5" />
          ) : (
            <ZoomIn className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Centered Large Image Stage (Pure Black, Natural Aspect Ratio Preserved) */}
      <div
        className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden px-1 sm:px-14"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onDoubleClick={toggleTapZoom}
      >
        <div
          className="w-full h-full flex items-center justify-center transition-transform duration-150 ease-out"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
          }}
        >
          {activeImage.startsWith("svg:") ? (
            <div className="w-full max-w-2xl aspect-[4/3] max-h-[78vh] flex items-center justify-center">
              <ProductVisual
                src={activeImage}
                alt={`${productName} photo ${currentIndex + 1}`}
                className="w-full h-full"
              />
            </div>
          ) : (
            <img
              src={activeImage}
              alt={`${productName} photo ${currentIndex + 1}`}
              referrerPolicy="no-referrer"
              draggable={false}
              className="max-w-full max-h-full w-auto h-auto object-contain"
            />
          )}
        </div>

        {/* Desktop & Tablet Prev/Next Arrows */}
        {images.length > 1 && scale <= 1.05 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous image"
              className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white items-center justify-center transition-colors z-30"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next image"
              className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white items-center justify-center transition-colors z-30"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}
      </div>

      {/* Minimal Bottom Dot Indicator Strip (No prices, no descriptions, pure gallery) */}
      {images.length > 1 && (
        <div className="relative z-30 flex items-center justify-center gap-2 py-5 shrink-0">
          {images.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                resetZoom();
                setCurrentIndex(idx);
              }}
              aria-label={`Go to photo ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === currentIndex
                  ? "w-6 bg-white"
                  : "w-1.5 bg-white/40 hover:bg-white/70"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
