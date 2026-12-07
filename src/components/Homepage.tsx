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
  Zap,
  Trophy,
  PackageOpen,
  RefreshCw,
} from "lucide-react";
import { CATEGORIES, CategoryMeta } from "../config/storeConfig";
import { CategoryId, Product, StoreBanner } from "../types/store";
import { formatTaka } from "../utils/formatters";
import { searchProducts } from "../utils/searchEngine";
import {
  AppLanguage,
  getCategoryLabel,
  getTranslations,
} from "../utils/i18n";
import { useLongPress } from "../hooks/useLongPress";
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

interface HomepageProps {
  products: Product[];
  banners: StoreBanner[];
  isLoadingProducts: boolean;
  wishlistIds: string[];
  language: AppLanguage;
  searchHistory: string[];
  categoryAffinity: Record<string, number>;
  onSelectCategory: (category: CategoryId) => void;
  onSearchQuery: (query: string) => void;
  onOpenFlashSaleMore: () => void;
  onOpenTopRankingAll: () => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
  onFindSimilar: (product: Product) => void;
  onRefreshProducts: () => void;
}

const INITIAL_FEED_COUNT = 10;
const FEED_BATCH_SIZE = 6;

function FlashSaleCard({
  product,
  discountPct,
  onlyLeftText,
  outOfStockText,
  onOpenProduct,
  onFindSimilar,
}: {
  product: Product;
  discountPct: number;
  onlyLeftText: string;
  outOfStockText: string;
  onOpenProduct: (p: Product) => void;
  onFindSimilar: (p: Product) => void;
}) {
  const { handlers, consumeLongPress } = useLongPress({
    delay: 500,
    onLongPress: () => onFindSimilar(product),
  });

  return (
    <button
      type="button"
      {...handlers}
      onClick={() => {
        if (consumeLongPress()) return;
        onOpenProduct(product);
      }}
      className="w-[132px] sm:w-[162px] shrink-0 rounded-lg border border-zinc-200/80 hover:border-brand bg-white overflow-hidden flex flex-col text-left transition-all group cursor-pointer select-none"
    >
      <div className="relative aspect-square w-full bg-zinc-100 overflow-hidden">
        <ProductVisual
          src={product.images[0]}
          alt={product.name}
          className="group-hover:scale-105 transition-transform duration-200"
        />
        <span className="absolute bottom-1.5 left-1.5 bg-zinc-950/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums">
          {product.stock === 0 ? outOfStockText : onlyLeftText}
        </span>
      </div>

      <div className="p-2 sm:p-2.5 flex flex-col gap-1">
        <p className="text-[11px] sm:text-xs font-medium text-zinc-800 group-hover:text-brand line-clamp-1 transition-colors">
          {product.name}
        </p>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-sm sm:text-[15px] font-extrabold text-brand tabular-nums leading-none">
            {formatTaka(product.selling_price)}
          </span>
          <span className="bg-rose-600 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded tabular-nums leading-none">
            -{discountPct}%
          </span>
        </div>
        <span className="text-[10px] text-zinc-400 line-through tabular-nums">
          {formatTaka(product.compare_at_price)}
        </span>
      </div>
    </button>
  );
}

function TopRankingCard({
  product,
  rank,
  medalClass,
  categoryLabel,
  soldText,
  onOpenProduct,
  onFindSimilar,
}: {
  product: Product;
  rank: number;
  medalClass: string;
  categoryLabel: string;
  soldText: string;
  onOpenProduct: (p: Product) => void;
  onFindSimilar: (p: Product) => void;
}) {
  const { handlers, consumeLongPress } = useLongPress({
    delay: 500,
    onLongPress: () => onFindSimilar(product),
  });

  return (
    <button
      type="button"
      {...handlers}
      onClick={() => {
        if (consumeLongPress()) return;
        onOpenProduct(product);
      }}
      className="w-[140px] sm:w-[168px] shrink-0 rounded-lg border border-zinc-200/80 hover:border-brand bg-white overflow-hidden flex flex-col text-left transition-all group cursor-pointer select-none"
    >
      <div className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden">
        <ProductVisual
          src={product.images[0]}
          alt={product.name}
          className="group-hover:scale-105 transition-transform duration-200"
        />
        <span
          className={`absolute top-1.5 left-1.5 min-w-[26px] h-6 px-1.5 rounded-md text-[11px] font-extrabold flex items-center justify-center tabular-nums ${medalClass}`}
        >
          #{rank}
        </span>
      </div>

      <div className="p-2 sm:p-2.5 flex-1 flex flex-col justify-between gap-1">
        <div>
          <p className="text-[10px] font-semibold text-brand truncate">
            {categoryLabel}
          </p>
          <p className="text-xs font-semibold text-zinc-900 group-hover:text-brand line-clamp-2 leading-snug mt-0.5 transition-colors">
            {product.name}
          </p>
        </div>
        <div className="flex items-baseline justify-between gap-1 pt-1">
          <span className="text-sm font-extrabold text-zinc-950 tabular-nums">
            {formatTaka(product.selling_price)}
          </span>
          <span className="text-[10px] text-zinc-500 tabular-nums whitespace-nowrap">
            {soldText}
          </span>
        </div>
      </div>
    </button>
  );
}

export default function Homepage({
  products,
  banners,
  isLoadingProducts,
  wishlistIds,
  language,
  searchHistory,
  categoryAffinity,
  onSelectCategory,
  onSearchQuery,
  onOpenFlashSaleMore,
  onOpenTopRankingAll,
  onOpenProduct,
  onQuickAdd,
  onToggleWishlist,
  onFindSimilar,
  onRefreshProducts,
}: HomepageProps) {
  const t = getTranslations(language);
  const [slideIdx, setSlideIdx] = useState(0);
  const [visibleCount, setVisibleCount] = useState(INITIAL_FEED_COUNT);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Auto-slide live Supabase banners only when more than 1 banner exists
  useEffect(() => {
    if (banners.length <= 1) {
      setSlideIdx(0);
      return;
    }
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % banners.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [banners.length]);

  // Flash Sale: sorted by deepest percentage discount from live Supabase products
  const flashSaleProducts = useMemo(() => {
    return [...products]
      .filter((p) => p.compare_at_price > p.selling_price)
      .sort((a, b) => {
        const pctA =
          (a.compare_at_price - a.selling_price) / a.compare_at_price;
        const pctB =
          (b.compare_at_price - b.selling_price) / b.compare_at_price;
        return pctB - pctA;
      })
      .slice(0, 8);
  }, [products]);

  // Top Selling / Top Ranking: sorted by highest sold_count from live Supabase products
  const topRankingProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => b.sold_count - a.sold_count)
      .slice(0, 8);
  }, [products]);

  // Personalized "Just For You" feed from live Supabase products
  const justForYouFeed = useMemo(() => {
    const hasPersonalization =
      searchHistory.length > 0 || Object.keys(categoryAffinity).length > 0;

    if (!hasPersonalization) {
      return [...products].sort(
        (a, b) => b.rating - a.rating || b.sold_count - a.sold_count
      );
    }

    const boostByProductId = new Map<string, number>();

    searchHistory.slice(0, 8).forEach((term, idx) => {
      const recencyWeight = Math.max(1, 8 - idx);
      const { exactMatches, relatedMatches } = searchProducts(
        products,
        term,
        null
      );
      exactMatches.forEach((p) => {
        boostByProductId.set(
          p.id,
          (boostByProductId.get(p.id) || 0) + recencyWeight * 22
        );
      });
      relatedMatches.forEach((p) => {
        boostByProductId.set(
          p.id,
          (boostByProductId.get(p.id) || 0) + recencyWeight * 6
        );
      });
    });

    products.forEach((p) => {
      const catScore = categoryAffinity[p.category] || 0;
      if (catScore > 0) {
        boostByProductId.set(
          p.id,
          (boostByProductId.get(p.id) || 0) + Math.min(80, catScore * 14)
        );
      }
    });

    return [...products].sort((a, b) => {
      const scoreA =
        (boostByProductId.get(a.id) || 0) + a.rating * 2 + a.sold_count * 0.01;
      const scoreB =
        (boostByProductId.get(b.id) || 0) + b.rating * 2 + b.sold_count * 0.01;
      return scoreB - scoreA;
    });
  }, [products, searchHistory, categoryAffinity]);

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

  const currentSlide = banners.length > 0 ? banners[slideIdx % banners.length] : null;
  const visibleJustForYou = justForYouFeed.slice(0, visibleCount);

  return (
    <div className="bg-[#f5f5f5]">
      {/* 1. Sleek Single-Row Horizontally Scrollable Compact Category Strip */}
      <nav
        aria-label={t.categoriesHeading}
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#f5f5f5] hover:bg-brand/10 text-zinc-800 hover:text-brand text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <Icon className="w-3.5 h-3.5 text-brand shrink-0" />
                  <span>{getCategoryLabel(cat.id, language)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-3 sm:px-5 pt-3 pb-8 space-y-4 sm:space-y-5">
        {/* Live Supabase Store Banner (Rendered from stores.banner_url / banners table) */}
        {currentSlide && (
          <section aria-label="Promotional banner">
            {currentSlide.image &&
            !currentSlide.kicker &&
            !currentSlide.category &&
            !currentSlide.searchQuery ? (
              <div className="relative rounded-xl overflow-hidden bg-zinc-900 h-[156px] sm:h-[230px] md:h-[260px] shadow-xs">
                <img
                  src={currentSlide.image}
                  alt={currentSlide.title || "Store banner"}
                  className="w-full h-full object-cover"
                />
                {(currentSlide.title || currentSlide.subtitle) && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-4 py-3 sm:px-7 sm:py-5">
                    {currentSlide.title && (
                      <h1 className="text-base sm:text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight text-white line-clamp-1">
                        {language === "bn"
                          ? currentSlide.titleBn || currentSlide.title
                          : currentSlide.title}
                      </h1>
                    )}
                    {currentSlide.subtitle && (
                      <p className="text-xs sm:text-sm text-white/90 line-clamp-1 mt-0.5">
                        {language === "bn"
                          ? currentSlide.subtitleBn || currentSlide.subtitle
                          : currentSlide.subtitle}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div
                className={`relative rounded-xl overflow-hidden bg-gradient-to-r ${
                  currentSlide.gradient || "from-zinc-900 via-zinc-800 to-zinc-900"
                } text-white h-[148px] sm:h-[215px] shadow-xs`}
              >
                <div className="grid grid-cols-12 h-full items-stretch">
                  <div className="col-span-8 sm:col-span-7 p-4 sm:px-8 sm:py-6 flex flex-col justify-between z-10">
                    <div className="space-y-1 sm:space-y-1.5">
                      {(currentSlide.kicker || currentSlide.kickerBn) && (
                        <p className="text-[11px] sm:text-xs font-medium text-white/80 truncate">
                          {language === "bn"
                            ? currentSlide.kickerBn || currentSlide.kicker
                            : currentSlide.kicker}
                        </p>
                      )}
                      <h1 className="text-base sm:text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight text-white line-clamp-2">
                        {language === "bn"
                          ? currentSlide.titleBn || currentSlide.title
                          : currentSlide.title}
                      </h1>
                      {(currentSlide.subtitle || currentSlide.subtitleBn) && (
                        <p className="hidden sm:block text-xs sm:text-sm text-zinc-200/90 line-clamp-1">
                          {language === "bn"
                            ? currentSlide.subtitleBn || currentSlide.subtitle
                            : currentSlide.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {(currentSlide.category || currentSlide.searchQuery) && (
                        <button
                          type="button"
                          onClick={() =>
                            currentSlide.category
                              ? onSelectCategory(currentSlide.category)
                              : onSearchQuery(currentSlide.searchQuery || "")
                          }
                          className="inline-flex items-center gap-1.5 bg-brand hover:bg-brand-hover text-white font-semibold text-xs sm:text-sm px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-md transition-colors whitespace-nowrap shrink-0"
                        >
                          <span>
                            {language === "bn"
                              ? currentSlide.ctaBn || currentSlide.cta || "দেখুন"
                              : currentSlide.cta || "Shop Now"}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {banners.length > 1 && (
                        <div className="flex items-center gap-1.5">
                          {banners.map((s, idx) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setSlideIdx(idx)}
                              aria-label={`Banner ${idx + 1}`}
                              className={`h-1.5 rounded-full transition-all ${
                                idx === slideIdx % banners.length
                                  ? "w-5 bg-brand"
                                  : "w-1.5 bg-white/45 hover:bg-white/75"
                              }`}
                            />
                          ))}
                        </div>
                      )}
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

                {banners.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setSlideIdx(
                          (prev) => (prev - 1 + banners.length) % banners.length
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
                        setSlideIdx((prev) => (prev + 1) % banners.length)
                      }
                      aria-label="Next slide"
                      className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/30 hover:bg-black/55 text-white items-center justify-center transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        )}

        {isLoadingProducts ? (
          <section
            aria-label="Loading products"
            className="bg-white rounded-xl border border-zinc-200/80 p-8 sm:p-12 flex flex-col items-center justify-center gap-3 text-center"
          >
            <Loader2 className="w-7 h-7 animate-spin text-brand" />
            <p className="text-sm font-medium text-zinc-600">
              {language === "bn"
                ? "পণ্য লোড হচ্ছে..."
                : "Loading products..."}
            </p>
          </section>
        ) : products.length === 0 ? (
          <section
            aria-label="No products available yet"
            className="bg-white rounded-xl border border-zinc-200/80 px-6 py-16 sm:py-20 text-center flex flex-col items-center justify-center gap-3"
          >
            <div className="w-14 h-14 rounded-2xl bg-[#f5f5f5] text-zinc-400 flex items-center justify-center">
              <PackageOpen className="w-7 h-7" />
            </div>
            <div className="space-y-1 max-w-sm">
              <h1 className="text-lg sm:text-xl font-bold text-zinc-900">
                No products available yet
              </h1>
              {language === "bn" && (
                <p className="text-xs sm:text-sm text-zinc-500">
                  এখনো কোনো পণ্য যুক্ত করা হয়নি।
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onRefreshProducts}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-200 hover:border-brand text-xs sm:text-sm font-semibold text-zinc-700 hover:text-brand bg-white transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{language === "bn" ? "রিফ্রেশ করুন" : "Refresh"}</span>
            </button>
          </section>
        ) : (
          <>
            {/* 3. Live Horizontal "Flash Sale" Shelf (Rendered ONLY when discounted products exist) */}
            {flashSaleProducts.length > 0 && (
              <section
                aria-labelledby="flash-sale-heading"
                className="bg-white rounded-xl border border-zinc-200/80 p-3 sm:p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-brand/10 text-brand flex items-center justify-center shrink-0">
                      <Zap className="w-3.5 h-3.5 fill-brand" />
                    </span>
                    <h2
                      id="flash-sale-heading"
                      className="text-sm sm:text-base font-extrabold tracking-tight text-zinc-950"
                    >
                      {t.flashSale}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenFlashSaleMore}
                    className="inline-flex items-center gap-0.5 text-xs sm:text-sm font-semibold text-brand hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>{t.shopMore}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {flashSaleProducts.map((product) => {
                    const discountPct = Math.round(
                      ((product.compare_at_price - product.selling_price) /
                        product.compare_at_price) *
                        100
                    );

                    return (
                      <FlashSaleCard
                        key={`flash-${product.id}`}
                        product={product}
                        discountPct={discountPct}
                        onlyLeftText={t.onlyLeft(product.stock)}
                        outOfStockText={t.outOfStock}
                        onOpenProduct={onOpenProduct}
                        onFindSimilar={onFindSimilar}
                      />
                    );
                  })}
                </div>
              </section>
            )}

            {/* 4. Live Horizontal "Top Selling / Top Ranking" Shelf */}
            {topRankingProducts.length > 0 && (
              <section
                aria-labelledby="top-ranking-heading"
                className="bg-white rounded-xl border border-zinc-200/80 p-3 sm:p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                      <Trophy className="w-3.5 h-3.5" />
                    </span>
                    <h2
                      id="top-ranking-heading"
                      className="text-sm sm:text-base font-extrabold tracking-tight text-zinc-950"
                    >
                      {t.topRanking}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenTopRankingAll}
                    className="inline-flex items-center gap-0.5 text-xs sm:text-sm font-semibold text-brand hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>{t.viewAll}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {topRankingProducts.map((product, idx) => {
                    const rank = idx + 1;
                    const medalClass =
                      rank === 1
                        ? "bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow"
                        : rank === 2
                        ? "bg-gradient-to-br from-brand to-brand-hover text-white shadow"
                        : rank === 3
                        ? "bg-gradient-to-br from-brand to-rose-600 text-white shadow"
                        : "bg-zinc-900/85 text-amber-300";

                    return (
                      <TopRankingCard
                        key={`rank-${product.id}`}
                        product={product}
                        rank={rank}
                        medalClass={medalClass}
                        categoryLabel={getCategoryLabel(product.category, language)}
                        soldText={t.soldCount(product.sold_count)}
                        onOpenProduct={onOpenProduct}
                        onFindSimilar={onFindSimilar}
                      />
                    );
                  })}
                </div>
              </section>
            )}

            {/* 5. Dense 2-Column Mobile "Just For You" Infinite-Scroll Feed */}
            <section aria-labelledby="just-for-you-heading" className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="just-for-you-heading"
                  className="text-base sm:text-lg font-bold tracking-tight text-zinc-900"
                >
                  {t.justForYou}
                </h2>
                <span className="text-xs text-zinc-500 tabular-nums">
                  {t.showingItems(visibleJustForYou.length, justForYouFeed.length)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
                {visibleJustForYou.map((product) => (
                  <ProductCard
                    key={`jfy-${product.id}`}
                    product={product}
                    language={language}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onOpenProduct={onOpenProduct}
                    onQuickAdd={onQuickAdd}
                    onToggleWishlist={onToggleWishlist}
                    onFindSimilar={onFindSimilar}
                  />
                ))}
              </div>

              {/* Infinite Scroll Sentinel & Smooth Loader */}
              <div
                ref={sentinelRef}
                className="pt-4 flex flex-col items-center justify-center"
              >
                {isLoadingMore ? (
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-zinc-500 py-2">
                    <Loader2 className="w-4 h-4 animate-spin text-brand" />
                    <span>{t.loadingMore}</span>
                  </div>
                ) : hasMore ? (
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCount((prev) =>
                        Math.min(justForYouFeed.length, prev + FEED_BATCH_SIZE)
                      )
                    }
                    className="px-6 py-2 rounded-md border border-brand text-brand hover:bg-brand hover:text-white text-xs sm:text-sm font-semibold transition-colors"
                  >
                    {t.loadMoreProducts}
                  </button>
                ) : (
                  <p className="text-xs text-zinc-400 py-2">
                    {t.allProductsViewed}
                  </p>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
