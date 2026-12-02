import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Fan,
  Utensils,
  Shirt,
  HeartPulse,
  BookOpen,
  Gamepad2,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { CATEGORIES, CategoryMeta } from "../config/storeConfig";
import { CategoryId, Product } from "../types/store";
import { GENERATED_IMAGES } from "../data/mockProducts";
import ProductCard from "./ProductCard";
import ProductVisual from "./ProductVisual";

const CATEGORY_ICONS: Record<
  CategoryMeta["iconName"],
  React.FC<{ className?: string }>
> = {
  Fan,
  Utensils,
  Shirt,
  HeartPulse,
  BookOpen,
  Gamepad2,
};

interface HeroSlide {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  cta: string;
  searchQuery?: string;
  category?: CategoryId;
  image: string;
  gradient: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "slide-fan",
    kicker: "Load-Shedding Essential · Up to 8 Hr Backup",
    title: "AC/DC Rechargeable Charger Fans",
    subtitle: "৳60 Dhaka · ৳120 All Bangladesh · ৳30 Off on bKash/Nagad",
    cta: "Shop Now",
    searchQuery: "Charger Fan",
    image: GENERATED_IMAGES.chargerFan,
    gradient: "from-zinc-900 via-zinc-800 to-zinc-900",
  },
  {
    id: "slide-shirt",
    kicker: "Made in Bangladesh · 100% Combed Cotton",
    title: "Formal & Casual Shirts from ৳690",
    subtitle: "Breathable weaves tailored in standard BD sizes S–XXL",
    cta: "Explore Shirts",
    searchQuery: "Shirt",
    image: GENERATED_IMAGES.cottonShirt,
    gradient: "from-[#1F2937] via-[#1E3A5F] to-[#111827]",
  },
  {
    id: "slide-kitchen",
    kicker: "Kitchen Upgrades · 2-Year Motor Warranty",
    title: "750W Copper-Motor Spice Grinders",
    subtitle: "Save ৳30 instantly with Advance bKash / Nagad payment",
    cta: "View Kitchen",
    category: "Kitchen Appliances",
    image: GENERATED_IMAGES.kitchenMixer,
    gradient: "from-[#7C2D12] via-[#C2410C] to-[#9A3412]",
  },
];

interface HomepageProps {
  products: Product[];
  onSelectCategory: (category: CategoryId) => void;
  onSearchQuery: (query: string) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

const INITIAL_FEED_COUNT = 10;
const FEED_BATCH_SIZE = 6;

export default function Homepage({
  products,
  onSelectCategory,
  onSearchQuery,
  onOpenProduct,
  onQuickAdd,
}: HomepageProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [visibleCount, setVisibleCount] = useState(INITIAL_FEED_COUNT);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Auto-slide compact hero banner
  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const topSelling = useMemo(
    () => [...products].sort((a, b) => b.sold_count - a.sold_count).slice(0, 5),
    [products]
  );

  // "Just For You" ordered mix of all catalog products for smooth infinite scrolling
  const justForYouFeed = useMemo(() => {
    const topIds = new Set(topSelling.map((p) => p.id));
    const remaining = products.filter((p) => !topIds.has(p.id));
    return [...remaining, ...topSelling];
  }, [products, topSelling]);

  const hasMore = visibleCount < justForYouFeed.length;

  // Smooth IntersectionObserver infinite scroll / lazy-loading
  useEffect(() => {
    if (!hasMore) return;
    const target = sentinelRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isLoadingMore) {
          setIsLoadingMore(true);
          setTimeout(() => {
            setVisibleCount((prev) =>
              Math.min(justForYouFeed.length, prev + FEED_BATCH_SIZE)
            );
            setIsLoadingMore(false);
          }, 260);
        }
      },
      { rootMargin: "220px 0px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, justForYouFeed.length]);

  const currentSlide = HERO_SLIDES[slideIdx];
  const visibleJustForYou = justForYouFeed.slice(0, visibleCount);

  return (
    <div className="bg-[#f5f5f5]">
      {/* 1. Sleek Single-Row Horizontally Scrollable Compact Category Strip */}
      <nav
        aria-label="Shop categories"
        className="bg-white border-b border-zinc-200/80"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-5">
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-2">
            {CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.iconName];
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#f5f5f5] hover:bg-orange-50 text-zinc-800 hover:text-[#F85606] text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606]"
                >
                  <Icon className="w-3.5 h-3.5 text-[#F85606] shrink-0" />
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-3 sm:px-5 pt-3 pb-8 space-y-5 sm:space-y-6">
        {/* 2. Slim Animated Hero Banner (145px mobile, 215px desktop) */}
        <section aria-label="Promotional banner">
          <div
            className={`relative rounded-xl overflow-hidden bg-gradient-to-r ${currentSlide.gradient} text-white h-[148px] sm:h-[215px] shadow-xs`}
          >
            <div className="grid grid-cols-12 h-full items-stretch">
              <div className="col-span-8 sm:col-span-7 p-4 sm:px-8 sm:py-6 flex flex-col justify-between z-10">
                <div className="space-y-1 sm:space-y-1.5">
                  <p className="text-[11px] sm:text-xs font-medium text-orange-300 truncate">
                    {currentSlide.kicker}
                  </p>
                  <h1 className="text-base sm:text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight text-white line-clamp-2">
                    {currentSlide.title}
                  </h1>
                  <p className="hidden sm:block text-xs sm:text-sm text-zinc-200/90 line-clamp-1">
                    {currentSlide.subtitle}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      currentSlide.category
                        ? onSelectCategory(currentSlide.category)
                        : onSearchQuery(currentSlide.searchQuery || "")
                    }
                    className="inline-flex items-center gap-1.5 bg-[#F85606] hover:bg-[#e04a02] text-white font-semibold text-xs sm:text-sm px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{currentSlide.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex items-center gap-1.5">
                    {HERO_SLIDES.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSlideIdx(idx)}
                        aria-label={`Banner ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === slideIdx
                            ? "w-5 bg-[#F85606]"
                            : "w-1.5 bg-white/45 hover:bg-white/75"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="col-span-4 sm:col-span-5 relative h-full overflow-hidden">
                <ProductVisual
                  src={currentSlide.image}
                  alt={currentSlide.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-y-0 left-0 w-10 sm:w-16 bg-gradient-to-r from-zinc-900/70 to-transparent pointer-events-none" />
              </div>
            </div>

            {/* Subtle Desktop Arrows */}
            <button
              type="button"
              onClick={() =>
                setSlideIdx(
                  (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
                )
              }
              aria-label="Previous slide"
              className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/30 hover:bg-black/55 text-white items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)
              }
              aria-label="Next slide"
              className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/30 hover:bg-black/55 text-white items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* 3. Immediate Above-the-Fold "Top Selling" Product Grid (NO Filters) */}
        <section aria-labelledby="top-selling-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="top-selling-heading"
              className="text-base sm:text-lg font-bold tracking-tight text-zinc-900"
            >
              Top Selling
            </h2>
            <span className="text-xs text-zinc-500">
              ৳60 Dhaka · ৳120 Outside · ৳30 Off Advance
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {topSelling.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpenProduct={onOpenProduct}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        </section>

        {/* 4. Dense "Just For You" Infinite-Scroll / Lazy-Loading Feed (NO Filters) */}
        <section aria-labelledby="just-for-you-heading" className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="just-for-you-heading"
              className="text-base sm:text-lg font-bold tracking-tight text-zinc-900"
            >
              Just For You
            </h2>
            <span className="text-xs text-zinc-500 tabular-nums">
              Showing {visibleJustForYou.length} of {justForYouFeed.length} items
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {visibleJustForYou.map((product) => (
              <ProductCard
                key={`jfy-${product.id}`}
                product={product}
                onOpenProduct={onOpenProduct}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>

          {/* Infinite Scroll Sentinel & Smooth Loader */}
          <div ref={sentinelRef} className="pt-4 flex flex-col items-center justify-center">
            {isLoadingMore ? (
              <div className="inline-flex items-center gap-2 text-xs font-medium text-zinc-500 py-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#F85606]" />
                <span>Loading more products...</span>
              </div>
            ) : hasMore ? (
              <button
                type="button"
                onClick={() =>
                  setVisibleCount((prev) =>
                    Math.min(justForYouFeed.length, prev + FEED_BATCH_SIZE)
                  )
                }
                className="px-6 py-2 rounded-md border border-[#F85606] text-[#F85606] hover:bg-[#F85606] hover:text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                Load More Products
              </button>
            ) : (
              <p className="text-xs text-zinc-400 py-2">
                You have viewed all available products
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
