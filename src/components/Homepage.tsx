import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Tag,
  ArrowRight,
  Loader2,
  Zap,
  Trophy,
  PackageOpen,
  RefreshCw,
  ArrowUpDown,
  RotateCcw,
  ChevronDown,
} from "lucide-react";
import {
  CategoryId,
  CustomHomepageSection,
  HomepageSectionConfig,
  HomepageSectionKey,
  Product,
  StoreBanner,
  StoreInfo,
} from "../types/store";
import {
  formatTaka,
  getFlashSaleStockProgress,
  isProductFreeDelivery,
} from "../utils/formatters";
import { searchProducts } from "../utils/searchEngine";
import {
  AppLanguage,
  getCategoryLabel,
  getTranslations,
} from "../utils/i18n";
import { getProductImageUrl } from "../lib/supabase";
import { useLongPress, NO_CALLOUT_WRAPPER_STYLE } from "../hooks/useLongPress";
import ProductCard from "./ProductCard";
import ProductVisual from "./ProductVisual";
import WhiteSelectSheet, { WhiteSelectOption } from "./WhiteSelectSheet";

interface HomepageProps {
  store?: StoreInfo;
  products: Product[];
  categories: string[];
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

type JustForYouSort =
  | "recommended"
  | "price_asc"
  | "price_desc"
  | "top_rated"
  | "best_selling";

type JustForYouFilterPill =
  | "best_seller"
  | "free_delivery"
  | "flash_deals"
  | "rating_4_5";

const INITIAL_FEED_COUNT = 10;
const FEED_BATCH_SIZE = 6;

function FlashSaleCard({
  product,
  discountPct,
  outOfStockText,
  language,
  onOpenProduct,
  onFindSimilar,
}: {
  product: Product;
  discountPct: number;
  outOfStockText: string;
  language: AppLanguage;
  onOpenProduct: (p: Product) => void;
  onFindSimilar: (p: Product) => void;
}) {
  const { handlers, consumeLongPress } = useLongPress({
    delay: 550,
    onLongPress: () => onFindSimilar(product),
  });
  const { remainingStock, claimedPercent } = getFlashSaleStockProgress(product);

  return (
    <div
      role="button"
      tabIndex={0}
      {...handlers}
      onClick={() => {
        if (consumeLongPress()) return;
        onOpenProduct(product);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenProduct(product);
        }
      }}
      style={NO_CALLOUT_WRAPPER_STYLE}
      className="w-[140px] sm:w-[168px] shrink-0 rounded-lg border border-zinc-200/80 hover:border-brand bg-white overflow-hidden flex flex-col text-left transition-all group cursor-pointer select-none touch-manipulation"
    >
      <div className="relative aspect-square w-full bg-zinc-100 overflow-hidden">
        <ProductVisual
          src={getProductImageUrl(product)}
          alt={product.name}
          className="group-hover:scale-105 transition-transform duration-200"
        />
        {remainingStock === 0 && (
          <span className="absolute bottom-1.5 left-1.5 bg-zinc-950/85 text-white text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums">
            {outOfStockText}
          </span>
        )}
      </div>

      <div className="p-2 sm:p-2.5 flex flex-col gap-1 flex-1 justify-between">
        <div className="space-y-1">
          <p className="text-[11px] sm:text-xs font-medium text-zinc-800 group-hover:text-brand line-clamp-1 transition-colors">
            {product.name}
          </p>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-sm sm:text-[15px] font-extrabold text-[#F85606] tabular-nums leading-none">
              {formatTaka(product.selling_price)}
            </span>
            {discountPct > 0 ? (
              <span className="bg-[#E11D48] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded tabular-nums leading-none">
                -{discountPct}%
              </span>
            ) : product.is_flash_sale ? (
              <span className="bg-[#E11D48] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded leading-none">
                FLASH
              </span>
            ) : null}
          </div>
          {product.compare_at_price > product.selling_price && (
            <span className="block text-[10px] text-zinc-400 line-through tabular-nums">
              {formatTaka(product.compare_at_price)}
            </span>
          )}
        </div>

        <div className="pt-1 space-y-1">
          <div className="w-full h-1.5 rounded-full bg-rose-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#EF4444] to-[#F85606]"
              style={{ width: `${claimedPercent}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-1 text-[10px] font-semibold leading-none tabular-nums">
            <span className="text-[#EF4444]">
              {language === "bn"
                ? `${claimedPercent}% বিক্রি`
                : `${claimedPercent}% claimed`}
            </span>
            <span className="text-[#F85606]">
              {language === "bn"
                ? `${remainingStock}টি বাকি`
                : `${remainingStock} left`}
            </span>
          </div>
        </div>
      </div>
    </div>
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
    delay: 550,
    onLongPress: () => onFindSimilar(product),
  });

  return (
    <div
      role="button"
      tabIndex={0}
      {...handlers}
      onClick={() => {
        if (consumeLongPress()) return;
        onOpenProduct(product);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenProduct(product);
        }
      }}
      style={NO_CALLOUT_WRAPPER_STYLE}
      className="w-[140px] sm:w-[168px] shrink-0 rounded-lg border border-zinc-200/80 hover:border-brand bg-white overflow-hidden flex flex-col text-left transition-all group cursor-pointer select-none touch-manipulation"
    >
      <div className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden">
        <ProductVisual
          src={getProductImageUrl(product)}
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
          <p className="text-[10px] font-semibold text-[#F59E0B] truncate">
            {categoryLabel}
          </p>
          <p className="text-xs font-semibold text-zinc-900 group-hover:text-brand line-clamp-2 leading-snug mt-0.5 transition-colors">
            {product.name}
          </p>
        </div>
        <div className="flex items-baseline justify-between gap-1 pt-1">
          <span className="text-sm font-extrabold text-[#F85606] tabular-nums">
            {formatTaka(product.selling_price)}
          </span>
          <span className="text-[10px] text-zinc-500 tabular-nums whitespace-nowrap">
            {soldText}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function Homepage({
  store,
  products,
  categories,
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
  const [heroDragOffset, setHeroDragOffset] = useState(0);
  const [isHeroDragging, setIsHeroDragging] = useState(false);
  const [isHeroHovered, setIsHeroHovered] = useState(false);
  const heroDragStartXRef = useRef<number | null>(null);
  const heroDragMovedRef = useRef(false);
  const [visibleCount, setVisibleCount] = useState(INITIAL_FEED_COUNT);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [jfySortBy, setJfySortBy] = useState<JustForYouSort>("recommended");
  const [sortSheetOpen, setSortSheetOpen] = useState(false);
  const [jfyFilterPills, setJfyFilterPills] = useState<JustForYouFilterPill[]>(
    []
  );
  const [jfyMaxPrice, setJfyMaxPrice] = useState<number | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const effectiveBanners: StoreBanner[] = useMemo(() => {
    if (store?.heroBanners && store.heroBanners.length > 0) {
      return store.heroBanners;
    }
    if (banners.length > 0) {
      return banners;
    }
    if (store?.bannerUrl) {
      return [
        {
          id: `store-hero-${store.id || "main"}`,
          title: store.bannerTitle || store.name,
          subtitle: store.bannerSubtitle || store.tagline || undefined,
          image: store.bannerUrl,
        },
      ];
    }
    return [];
  }, [
    store?.heroBanners,
    store?.bannerUrl,
    store?.bannerTitle,
    store?.bannerSubtitle,
    store?.tagline,
    store?.name,
    store?.id,
    banners,
  ]);

  const heroIntervalMs =
    Math.max(2, store?.heroBannerIntervalSec ?? 5) * 1000;

  const sortOptions: WhiteSelectOption<JustForYouSort>[] = useMemo(
    () => [
      {
        value: "recommended",
        label: language === "bn" ? "প্রস্তাবিত" : "Recommended",
      },
      {
        value: "price_asc",
        label: language === "bn" ? "দাম: কম থেকে বেশি" : "Price: Low to High",
      },
      {
        value: "price_desc",
        label: language === "bn" ? "দাম: বেশি থেকে কম" : "Price: High to Low",
      },
      {
        value: "top_rated",
        label: language === "bn" ? "সেরা রেটিং" : "Top Rated",
      },
      {
        value: "best_selling",
        label: language === "bn" ? "সর্বোচ্চ বিক্রিত" : "Best Selling",
      },
    ],
    [language]
  );

  const activeSortLabel =
    sortOptions.find((o) => o.value === jfySortBy)?.label ||
    sortOptions[0].label;

  // Auto-slide hero banners using seller-configured interval, pausing while dragging or hovered
  useEffect(() => {
    if (effectiveBanners.length <= 1) {
      setSlideIdx(0);
      return;
    }
    if (isHeroDragging || isHeroHovered) {
      return;
    }
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % effectiveBanners.length);
    }, heroIntervalMs);
    return () => window.clearInterval(timer);
  }, [effectiveBanners.length, heroIntervalMs, isHeroDragging, isHeroHovered]);

  const isBannerClickable = (slide: StoreBanner): boolean => {
    return Boolean(
      slide.productId ||
        slide.sectionKey ||
        slide.customUrl ||
        slide.category ||
        slide.searchQuery ||
        (slide.linkType && slide.linkValue)
    );
  };

  const handleBannerNavigate = (slide: StoreBanner) => {
    const type = slide.linkType;
    const val = (slide.linkValue || "").trim();

    if (type === "product" || (!type && slide.productId)) {
      const targetId = (slide.productId || val).trim();
      const matched = products.find(
        (p) => p.id === targetId || p.slug === targetId
      );
      if (matched) {
        onOpenProduct(matched);
      }
      return;
    }

    if (type === "section" || (!type && slide.sectionKey)) {
      const rawSec = (slide.sectionKey || val)
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_");
      const sectionIdMap: Record<string, string> = {
        flash: "section-flash-sale",
        flash_sale: "section-flash-sale",
        flash_sales: "section-flash-sale",
        top_selling: "section-top-selling",
        top_ranking: "section-top-selling",
        best_sellers: "section-top-selling",
        just_for_you: "section-just-for-you",
        products: "section-just-for-you",
        categories: "section-categories",
        category: "section-categories",
      };
      const domId =
        sectionIdMap[rawSec] ||
        (rawSec.startsWith("custom_")
          ? rawSec.replace(/^custom_/, "custom-section-")
          : `custom-section-${slide.sectionKey || val}`);
      const el =
        document.getElementById(domId) ||
        document.getElementById(slide.sectionKey || val);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }

    if (type === "category" || (!type && slide.category)) {
      const cat = (slide.category || val).trim();
      if (cat) onSelectCategory(cat);
      return;
    }

    if (type === "search" || (!type && slide.searchQuery)) {
      const q = (slide.searchQuery || val).trim();
      if (q) onSearchQuery(q);
      return;
    }

    if (type === "url" || (!type && slide.customUrl)) {
      const rawUrl = (slide.customUrl || val).trim();
      if (!rawUrl) return;
      if (
        rawUrl.startsWith("https://") ||
        rawUrl.startsWith("http://") ||
        rawUrl.startsWith("/")
      ) {
        if (rawUrl.startsWith("/") && !rawUrl.startsWith("//")) {
          window.location.assign(rawUrl);
        } else {
          const anchor = document.createElement("a");
          anchor.href = rawUrl;
          anchor.target = "_blank";
          anchor.rel = "noopener noreferrer";
          anchor.click();
        }
      }
    }
  };

  const handleHeroPointerStart = (clientX: number) => {
    if (effectiveBanners.length <= 1) return;
    heroDragStartXRef.current = clientX;
    heroDragMovedRef.current = false;
    setIsHeroDragging(true);
    setHeroDragOffset(0);
  };

  const handleHeroPointerMove = (clientX: number) => {
    if (!isHeroDragging || heroDragStartXRef.current === null) return;
    const dx = clientX - heroDragStartXRef.current;
    if (Math.abs(dx) > 6) {
      heroDragMovedRef.current = true;
    }
    setHeroDragOffset(dx);
  };

  const handleHeroPointerEnd = () => {
    if (!isHeroDragging) return;
    const dx = heroDragOffset;
    setIsHeroDragging(false);
    setHeroDragOffset(0);
    heroDragStartXRef.current = null;
    if (effectiveBanners.length > 1 && Math.abs(dx) > 48) {
      if (dx < 0) {
        setSlideIdx((prev) => (prev + 1) % effectiveBanners.length);
      } else {
        setSlideIdx(
          (prev) => (prev - 1 + effectiveBanners.length) % effectiveBanners.length
        );
      }
    }
  };

  // Flash Sale: include products marked is_flash_sale or with active price discount
  const flashSaleProducts = useMemo(() => {
    return [...products]
      .filter(
        (p) => p.is_flash_sale === true || p.compare_at_price > p.selling_price
      )
      .sort((a, b) => {
        const flagDiff = (b.is_flash_sale ? 1 : 0) - (a.is_flash_sale ? 1 : 0);
        if (flagDiff !== 0) return flagDiff;
        const pctA =
          a.compare_at_price > 0
            ? (a.compare_at_price - a.selling_price) / a.compare_at_price
            : 0;
        const pctB =
          b.compare_at_price > 0
            ? (b.compare_at_price - b.selling_price) / b.compare_at_price
            : 0;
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
      return [...products];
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

  const highestProductPrice = useMemo(() => {
    if (products.length === 0) return 500;
    return Math.max(500, ...products.map((p) => Math.ceil(p.selling_price)));
  }, [products]);

  const sliderMinPrice = highestProductPrice > 500 ? 500 : 0;
  const effectiveMaxPrice =
    jfyMaxPrice !== null
      ? Math.max(sliderMinPrice, Math.min(jfyMaxPrice, highestProductPrice))
      : highestProductPrice;

  const bestSellerSoldCutoff = useMemo(() => {
    const soldValues = products
      .map((p) => p.sold_count)
      .filter((n) => n > 0)
      .sort((a, b) => b - a);
    if (soldValues.length === 0) return 1;
    const cutoffIdx = Math.min(
      soldValues.length - 1,
      Math.max(0, Math.ceil(soldValues.length * 0.4) - 1)
    );
    return Math.max(1, soldValues[cutoffIdx]);
  }, [products]);

  const filteredJustForYouFeed = useMemo(() => {
    const isPriceFiltered = effectiveMaxPrice < highestProductPrice;

    const filtered = justForYouFeed.filter((product) => {
      if (isPriceFiltered && product.selling_price > effectiveMaxPrice) {
        return false;
      }
      for (const pill of jfyFilterPills) {
        if (pill === "best_seller") {
          if (product.sold_count < bestSellerSoldCutoff) return false;
        } else if (pill === "free_delivery") {
          if (!isProductFreeDelivery(product, store)) return false;
        } else if (pill === "flash_deals") {
          if (
            !product.is_flash_sale &&
            product.compare_at_price <= product.selling_price
          )
            return false;
        } else if (pill === "rating_4_5") {
          if (product.rating < 4.5) return false;
        }
      }
      return true;
    });

    if (jfySortBy === "recommended") {
      return filtered;
    }

    const sorted = [...filtered];
    if (jfySortBy === "price_asc") {
      sorted.sort((a, b) => a.selling_price - b.selling_price);
    } else if (jfySortBy === "price_desc") {
      sorted.sort((a, b) => b.selling_price - a.selling_price);
    } else if (jfySortBy === "top_rated") {
      sorted.sort(
        (a, b) =>
          b.rating - a.rating ||
          b.review_count - a.review_count ||
          b.sold_count - a.sold_count
      );
    } else if (jfySortBy === "best_selling") {
      sorted.sort(
        (a, b) => b.sold_count - a.sold_count || b.rating - a.rating
      );
    }
    return sorted;
  }, [
    justForYouFeed,
    effectiveMaxPrice,
    highestProductPrice,
    jfyFilterPills,
    bestSellerSoldCutoff,
    store,
    jfySortBy,
  ]);

  useEffect(() => {
    setVisibleCount(INITIAL_FEED_COUNT);
  }, [jfySortBy, jfyFilterPills, effectiveMaxPrice]);

  const hasMore = visibleCount < filteredJustForYouFeed.length;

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
              Math.min(filteredJustForYouFeed.length, prev + FEED_BATCH_SIZE)
            );
            setIsLoadingMore(false);
          }, 260);
        }
      },
      { rootMargin: "220px 0px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, filteredJustForYouFeed.length]);

  const toggleJfyPill = (pill: JustForYouFilterPill) => {
    setJfyFilterPills((prev) =>
      prev.includes(pill) ? prev.filter((item) => item !== pill) : [...prev, pill]
    );
  };

  const hasActiveJfyFilters =
    jfyFilterPills.length > 0 ||
    effectiveMaxPrice < highestProductPrice ||
    jfySortBy !== "recommended";

  const resetJfyFilters = () => {
    setJfyFilterPills([]);
    setJfyMaxPrice(null);
    setJfySortBy("recommended");
  };

  const activeSlideIndex =
    effectiveBanners.length > 0 ? slideIdx % effectiveBanners.length : 0;
  const visibleJustForYou = filteredJustForYouFeed.slice(0, visibleCount);

  const defaultSectionOrder: HomepageSectionConfig[] = [
    { key: "categories", visible: true },
    { key: "hero", visible: true },
    { key: "flash_sale", visible: true },
    { key: "top_selling", visible: true },
    { key: "just_for_you", visible: true },
  ];

  const activeSectionOrder: HomepageSectionConfig[] =
    store?.sectionOrder && store.sectionOrder.length > 0
      ? store.sectionOrder.filter((s) => s.visible)
      : defaultSectionOrder;

  const isTopCategories =
    activeSectionOrder.length > 0 && activeSectionOrder[0].key === "categories";

  const productShelfKeys = new Set<HomepageSectionKey>([
    "flash_sale",
    "top_selling",
    "just_for_you",
  ]);
  const firstProductShelfIndex = activeSectionOrder.findIndex((s) =>
    productShelfKeys.has(s.key)
  );

  const renderCategoriesSection = (asTopBar: boolean) => {
    if (categories.length === 0) return null;
    if (asTopBar) {
      return (
        <nav
          id="section-categories"
          key="section-categories"
          aria-label={t.categoriesHeading}
          className="bg-white border-b border-zinc-200/80 scroll-mt-20"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-5">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory(cat)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#f5f5f5] hover:bg-brand hover:text-brand-fg text-zinc-800 text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand group"
                >
                  <Tag className="w-3.5 h-3.5 text-brand group-hover:text-brand-fg shrink-0 transition-colors" />
                  <span>{getCategoryLabel(cat, language)}</span>
                </button>
              ))}
            </div>
          </div>
        </nav>
      );
    }
    return (
      <nav
        id="section-categories"
        key="section-categories"
        aria-label={t.categoriesHeading}
        className="bg-white rounded-xl border border-zinc-200/80 px-3 py-2 scroll-mt-20"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#f5f5f5] hover:bg-brand hover:text-brand-fg text-zinc-800 text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand group"
            >
              <Tag className="w-3.5 h-3.5 text-brand group-hover:text-brand-fg shrink-0 transition-colors" />
              <span>{getCategoryLabel(cat, language)}</span>
            </button>
          ))}
        </div>
      </nav>
    );
  };

  const renderHeroSection = () => {
    if (effectiveBanners.length === 0) return null;
    const hasMultiple = effectiveBanners.length > 1;
    return (
      <section
        key="section-hero"
        aria-label="Promotional banner"
        onMouseEnter={() => setIsHeroHovered(true)}
        onMouseLeave={() => {
          setIsHeroHovered(false);
          handleHeroPointerEnd();
        }}
      >
        <div
          className="relative rounded-xl overflow-hidden shadow-xs touch-pan-y select-none"
          onTouchStart={(e) => {
            if (e.touches[0]) handleHeroPointerStart(e.touches[0].clientX);
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) handleHeroPointerMove(e.touches[0].clientX);
          }}
          onTouchEnd={handleHeroPointerEnd}
          onTouchCancel={handleHeroPointerEnd}
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            handleHeroPointerStart(e.clientX);
          }}
          onMouseMove={(e) => {
            if (!isHeroDragging) return;
            handleHeroPointerMove(e.clientX);
          }}
          onMouseUp={handleHeroPointerEnd}
        >
          <div
            className="flex w-full"
            style={{
              transform: `translate3d(calc(-${activeSlideIndex * 100}% + ${heroDragOffset}px), 0, 0)`,
              transition: isHeroDragging
                ? "none"
                : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            {effectiveBanners.map((slide) => {
              const clickable = isBannerClickable(slide);
              const isFullImageStyle =
                Boolean(slide.image) &&
                !slide.kicker &&
                !slide.category &&
                !slide.searchQuery;
              return (
                <div
                  key={slide.id}
                  role={clickable ? "button" : undefined}
                  tabIndex={clickable ? 0 : undefined}
                  onClick={() => {
                    if (heroDragMovedRef.current) return;
                    if (clickable) handleBannerNavigate(slide);
                  }}
                  onKeyDown={(e) => {
                    if (clickable && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      handleBannerNavigate(slide);
                    }
                  }}
                  className={`w-full shrink-0 ${
                    clickable ? "cursor-pointer" : ""
                  }`}
                >
                  {isFullImageStyle ? (
                    <div className="relative bg-zinc-900 h-[156px] sm:h-[230px] md:h-[260px]">
                      <ProductVisual
                        src={slide.image}
                        alt={slide.title || "Store banner"}
                        className="w-full h-full object-cover"
                      />
                      {(slide.title || slide.subtitle || slide.cta) && (
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-4 py-3 sm:px-7 sm:py-5 flex items-end justify-between gap-3">
                          <div className="min-w-0">
                            {slide.title && (
                              <h1 className="text-base sm:text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight text-white line-clamp-1">
                                {language === "bn"
                                  ? slide.titleBn || slide.title
                                  : slide.title}
                              </h1>
                            )}
                            {slide.subtitle && (
                              <p className="text-xs sm:text-sm text-white/90 line-clamp-1 mt-0.5">
                                {language === "bn"
                                  ? slide.subtitleBn || slide.subtitle
                                  : slide.subtitle}
                              </p>
                            )}
                          </div>
                          {slide.cta && clickable && (
                            <span className="inline-flex items-center gap-1 bg-brand text-brand-fg font-semibold text-xs px-3 py-1.5 rounded-md whitespace-nowrap shrink-0">
                              <span>
                                {language === "bn"
                                  ? slide.ctaBn || slide.cta
                                  : slide.cta}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      className={`relative bg-gradient-to-r ${
                        slide.gradient || "from-zinc-900 via-zinc-800 to-zinc-900"
                      } text-white h-[148px] sm:h-[215px]`}
                    >
                      <div className="grid grid-cols-12 h-full items-stretch">
                        <div className="col-span-8 sm:col-span-7 p-4 sm:px-8 sm:py-6 flex flex-col justify-between z-10">
                          <div className="space-y-1 sm:space-y-1.5">
                            {(slide.kicker || slide.kickerBn) && (
                              <p className="text-[11px] sm:text-xs font-medium text-white/80 truncate">
                                {language === "bn"
                                  ? slide.kickerBn || slide.kicker
                                  : slide.kicker}
                              </p>
                            )}
                            <h1 className="text-base sm:text-2xl lg:text-3xl font-extrabold tracking-tight leading-tight text-white line-clamp-2">
                              {language === "bn"
                                ? slide.titleBn || slide.title
                                : slide.title}
                            </h1>
                            {(slide.subtitle || slide.subtitleBn) && (
                              <p className="hidden sm:block text-xs sm:text-sm text-zinc-200/90 line-clamp-1">
                                {language === "bn"
                                  ? slide.subtitleBn || slide.subtitle
                                  : slide.subtitle}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-3">
                            {clickable && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleBannerNavigate(slide);
                                }}
                                className="inline-flex items-center gap-1.5 bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-xs sm:text-sm px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <span>
                                  {language === "bn"
                                    ? slide.ctaBn || slide.cta || "দেখুন"
                                    : slide.cta || "Shop Now"}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="col-span-4 sm:col-span-5 relative h-full overflow-hidden">
                          <ProductVisual
                            src={slide.image}
                            alt={slide.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-y-0 left-0 w-10 sm:w-16 bg-gradient-to-r from-zinc-900/70 to-transparent pointer-events-none" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlideIdx(
                    (prev) =>
                      (prev - 1 + effectiveBanners.length) %
                      effectiveBanners.length
                  );
                }}
                aria-label="Previous slide"
                className="hidden sm:flex absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 text-white items-center justify-center transition-colors z-10 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlideIdx((prev) => (prev + 1) % effectiveBanners.length);
                }}
                aria-label="Next slide"
                className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 text-white items-center justify-center transition-colors z-10 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-1 rounded-full bg-black/25 backdrop-blur-[2px] z-10">
                {effectiveBanners.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSlideIdx(idx);
                    }}
                    aria-label={`Banner ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeSlideIndex
                        ? "w-5 bg-brand"
                        : "w-1.5 bg-white/60 hover:bg-white/90"
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    );
  };

  const renderCustomSection = (sec: CustomHomepageSection) => {
    const matchedProducts = sec.productIds
      .map((pid) => products.find((p) => p.id === pid || p.slug === pid))
      .filter((p): p is Product => Boolean(p));
    if (matchedProducts.length === 0) return null;

    return (
      <section
        id={`custom-section-${sec.id}`}
        key={`custom-section-${sec.id}`}
        aria-labelledby={`custom-heading-${sec.id}`}
        className="bg-white rounded-xl border border-zinc-200/80 p-3 sm:p-4 space-y-3 scroll-mt-20"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2
              id={`custom-heading-${sec.id}`}
              className="text-sm sm:text-base font-extrabold tracking-tight text-zinc-950"
            >
              {sec.title}
            </h2>
            {sec.subtitle && (
              <p className="text-xs text-zinc-500 mt-0.5 line-clamp-1">
                {sec.subtitle}
              </p>
            )}
          </div>
        </div>

        {sec.layout === "grid" ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {matchedProducts.map((product) => (
              <ProductCard
                key={`cs-${sec.id}-${product.id}`}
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
        ) : (
          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {matchedProducts.map((product) => (
              <div
                key={`cs-${sec.id}-${product.id}`}
                className="w-[155px] sm:w-[190px] shrink-0"
              >
                <ProductCard
                  product={product}
                  language={language}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onOpenProduct={onOpenProduct}
                  onQuickAdd={onQuickAdd}
                  onToggleWishlist={onToggleWishlist}
                  onFindSimilar={onFindSimilar}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  const renderFlashSaleSection = () => {
    if (flashSaleProducts.length === 0) return null;
    return (
      <section
        id="section-flash-sale"
        key="section-flash-sale"
        aria-labelledby="flash-sale-heading"
        className="bg-white rounded-xl border border-zinc-200/80 p-3 sm:p-4 space-y-3 scroll-mt-20"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-6 h-6 rounded-md bg-amber-50 text-[#F59E0B] flex items-center justify-center shrink-0">
              <Zap className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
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
            className="inline-flex items-center gap-0.5 text-xs sm:text-sm font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
          >
            <span>{t.shopMore}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {flashSaleProducts.map((product) => {
            const discountPct =
              product.compare_at_price > product.selling_price &&
              product.compare_at_price > 0
                ? Math.round(
                    ((product.compare_at_price - product.selling_price) /
                      product.compare_at_price) *
                      100
                  )
                : 0;

            return (
              <FlashSaleCard
                key={`flash-${product.id}`}
                product={product}
                discountPct={discountPct}
                outOfStockText={t.outOfStock}
                language={language}
                onOpenProduct={onOpenProduct}
                onFindSimilar={onFindSimilar}
              />
            );
          })}
        </div>
      </section>
    );
  };

  const renderTopSellingSection = () => {
    if (topRankingProducts.length === 0) return null;
    return (
      <section
        id="section-top-selling"
        key="section-top-selling"
        aria-labelledby="top-ranking-heading"
        className="bg-white rounded-xl border border-zinc-200/80 p-3 sm:p-4 space-y-3 scroll-mt-20"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-6 h-6 rounded-md bg-amber-50 text-[#F59E0B] flex items-center justify-center shrink-0">
              <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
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
            className="inline-flex items-center gap-0.5 text-xs sm:text-sm font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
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
                ? "bg-[#F59E0B] text-white shadow"
                : rank === 2
                ? "bg-amber-500 text-white shadow"
                : rank === 3
                ? "bg-amber-600 text-white shadow"
                : "bg-zinc-900/85 text-[#F59E0B]";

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
    );
  };

  const renderJustForYouSection = () => (
    <section
      id="section-just-for-you"
      key="section-just-for-you"
      aria-labelledby="just-for-you-heading"
      className="space-y-3 pt-1 scroll-mt-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <h2
            id="just-for-you-heading"
            className="text-base sm:text-lg font-bold tracking-tight text-zinc-900"
          >
            {t.justForYou}
          </h2>
          <span className="bg-zinc-200/80 text-zinc-800 text-[11px] sm:text-xs font-bold px-2 py-0.5 rounded-md tabular-nums whitespace-nowrap">
            {language === "bn"
              ? `${filteredJustForYouFeed.length}টি পণ্য`
              : `${filteredJustForYouFeed.length} items`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSortSheetOpen(true)}
          aria-label="Sort Just For You products"
          aria-haspopup="dialog"
          className="h-8 sm:h-9 px-3 rounded-lg bg-white border border-zinc-200 hover:border-brand text-xs font-semibold text-zinc-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span>{activeSortLabel}</span>
          <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        </button>
      </div>

      {/* Quick Filter Pills + Interactive Max Price Range Slider */}
      <div className="bg-white rounded-xl border border-zinc-200/80 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              {
                id: "best_seller" as const,
                label: language === "bn" ? "বেস্ট সেলার" : "Best Seller",
              },
              {
                id: "free_delivery" as const,
                label: language === "bn" ? "ফ্রি ডেলিভারি" : "Free Delivery",
              },
              {
                id: "flash_deals" as const,
                label: language === "bn" ? "ফ্ল্যাশ ডিলস" : "Flash Deals",
              },
              {
                id: "rating_4_5" as const,
                label: language === "bn" ? "৪.৫+ রেটেড" : "4.5+ Rated",
              },
            ] as const
          ).map((pill) => {
            const active = jfyFilterPills.includes(pill.id);
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleJfyPill(pill.id)}
                className={`h-8 px-3 rounded-full border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  active
                    ? "bg-brand text-brand-fg border-brand shadow-xs"
                    : "bg-[#f5f5f5] hover:bg-zinc-200/70 text-zinc-700 border-zinc-200/90"
                }`}
              >
                {pill.label}
              </button>
            );
          })}

          {hasActiveJfyFilters && (
            <button
              type="button"
              onClick={resetJfyFilters}
              className="h-8 px-2.5 rounded-full text-xs font-semibold text-brand hover:bg-brand/10 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{language === "bn" ? "রিসেট" : "Reset"}</span>
            </button>
          )}
        </div>

        <div className="w-full lg:w-72 shrink-0 space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-zinc-700 tabular-nums">
              {language === "bn" ? "সর্বোচ্চ দাম:" : "Max Price:"}{" "}
              <span className="text-brand font-extrabold">
                {formatTaka(effectiveMaxPrice)}
              </span>
            </span>
            <span className="text-[11px] text-zinc-400 tabular-nums">
              {formatTaka(sliderMinPrice)} – {formatTaka(highestProductPrice)}
            </span>
          </div>
          <input
            type="range"
            min={sliderMinPrice}
            max={highestProductPrice}
            step={1}
            value={effectiveMaxPrice}
            onChange={(e) => setJfyMaxPrice(Number(e.target.value))}
            aria-label="Maximum product price filter"
            className="w-full h-1.5 rounded-lg accent-brand cursor-pointer"
          />
        </div>
      </div>

      {filteredJustForYouFeed.length === 0 ? (
        <div className="bg-white rounded-xl border border-zinc-200/80 px-5 py-10 text-center space-y-3">
          <p className="text-sm font-semibold text-zinc-800">
            {language === "bn"
              ? "এই ফিল্টার অনুযায়ী কোনো পণ্য পাওয়া যায়নি"
              : "No products match your selected filters"}
          </p>
          <button
            type="button"
            onClick={resetJfyFilters}
            className="px-4 py-2 rounded-lg bg-brand text-brand-fg hover:bg-brand-hover text-xs font-bold transition-colors cursor-pointer"
          >
            {language === "bn" ? "ফিল্টার রিসেট করুন" : "Reset Filters"}
          </button>
        </div>
      ) : (
        <>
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
                    Math.min(
                      filteredJustForYouFeed.length,
                      prev + FEED_BATCH_SIZE
                    )
                  )
                }
                className="px-6 py-2 rounded-md border border-brand text-brand hover:bg-brand hover:text-brand-fg text-xs sm:text-sm font-semibold transition-colors"
              >
                {t.loadMoreProducts}
              </button>
            ) : (
              <p className="text-xs text-zinc-400 py-2">
                {t.allProductsViewed}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );

  const renderProductsEmptyOrLoading = () => {
    if (isLoadingProducts) {
      return (
        <section
          key="section-loading-products"
          aria-label="Loading products"
          className="bg-white rounded-xl border border-zinc-200/80 p-8 sm:p-12 flex flex-col items-center justify-center gap-3 text-center"
        >
          <Loader2 className="w-7 h-7 animate-spin text-brand" />
          <p className="text-sm font-medium text-zinc-600">
            {language === "bn" ? "পণ্য লোড হচ্ছে..." : "Loading products..."}
          </p>
        </section>
      );
    }

    return (
      <section
        key="section-empty-products"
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
    );
  };

  const mainSections = isTopCategories
    ? activeSectionOrder.slice(1)
    : activeSectionOrder;

  const adjustedFirstShelfIdx = mainSections.findIndex((s) =>
    productShelfKeys.has(s.key)
  );
  const showEmptyOrLoadingFallback = isLoadingProducts || products.length === 0;

  return (
    <div className="bg-[#f5f5f5]">
      {isTopCategories && renderCategoriesSection(true)}

      <main className="max-w-7xl mx-auto px-3 sm:px-5 pt-3 pb-8 space-y-4 sm:space-y-5">
        {mainSections.map((sec, idx) => {
          if (sec.key === "categories") {
            return renderCategoriesSection(false);
          }
          if (sec.key === "hero") {
            return renderHeroSection();
          }

          if (showEmptyOrLoadingFallback) {
            return idx === adjustedFirstShelfIdx
              ? renderProductsEmptyOrLoading()
              : null;
          }

          if (sec.key === "flash_sale") {
            return renderFlashSaleSection();
          }
          if (sec.key === "top_selling") {
            return renderTopSellingSection();
          }
          if (sec.key === "just_for_you") {
            return (
              <React.Fragment key="section-just-for-you-wrap">
                {store?.customSections &&
                  store.customSections.length > 0 &&
                  store.customSections.map((cs) => renderCustomSection(cs))}
                {renderJustForYouSection()}
              </React.Fragment>
            );
          }
          return null;
        })}

        {!showEmptyOrLoadingFallback &&
          !mainSections.some((s) => s.key === "just_for_you") &&
          store?.customSections &&
          store.customSections.map((cs) => renderCustomSection(cs))}

        {showEmptyOrLoadingFallback &&
          firstProductShelfIndex === -1 &&
          renderProductsEmptyOrLoading()}
      </main>

      <WhiteSelectSheet
        isOpen={sortSheetOpen}
        title={language === "bn" ? "সাজান (Sort By)" : "Sort Products"}
        value={jfySortBy}
        options={sortOptions}
        onSelect={(val) => setJfySortBy(val)}
        onClose={() => setSortSheetOpen(false)}
      />
    </div>
  );
}
