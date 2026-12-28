import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  ArrowLeft,
  Star,
  CheckCircle2,
  ShoppingCart,
  Zap,
  Play,
  Minus,
  Plus,
  Truck,
  ShieldCheck,
  Wallet,
  ChevronRight,
  Camera,
  Store,
  Sparkles,
  Heart,
  Check,
} from "lucide-react";
import {
  CustomerReviewRecord,
  Product,
  ProductReview,
  ProductVariant,
  StoreInfo,
  VariantTreeGroup,
  VariantTreeOption,
} from "../types/store";
import { formatTaka } from "../utils/formatters";
import { getProductImageUrl, isVideoMediaUrl } from "../lib/supabase";
import { trackViewContent } from "../lib/tracking";
import {
  AppLanguage,
  getCategoryLabel,
  getTranslations,
} from "../utils/i18n";
import ProductVisual from "./ProductVisual";
import { NO_CALLOUT_WRAPPER_STYLE } from "../hooks/useLongPress";
import {
  useModalHistoryLayer,
  useNavigationStack,
} from "../lib/navigationStack";
import ProductCard from "./ProductCard";
import ProductVideoPlayer from "./ProductVideoPlayer";
import ProductImageViewer from "./ProductImageViewer";
import AllReviewsView, { ReviewFilterTab } from "./AllReviewsView";
import ReviewMediaLightbox, { LightboxMediaItem } from "./ReviewMediaLightbox";

interface ProductDetailPageProps {
  product: Product;
  allProducts: Product[];
  storeReviews?: CustomerReviewRecord[];
  wishlistIds: string[];
  language: AppLanguage;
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
  onToggleWishlist: (product: Product) => void;
  onFindSimilar: (product: Product) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  store?: StoreInfo;
  returnPolicyEnabled?: boolean;
}

function getReviewerInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}

function buildDefaultVariantPath(group?: VariantTreeGroup): string[] {
  if (!group || group.options.length === 0) return [];
  const preferred =
    group.options.find((opt) => opt.stock === undefined || opt.stock > 0) ||
    group.options[0];
  const childPath = preferred.sub_variants
    ? buildDefaultVariantPath(preferred.sub_variants)
    : [];
  return [preferred.id, ...childPath];
}

export default function ProductDetailPage({
  product,
  allProducts,
  storeReviews = [],
  wishlistIds,
  language,
  onBack,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onFindSimilar,
  onOpenProduct,
  onQuickAdd,
  store,
  returnPolicyEnabled = false,
}: ProductDetailPageProps) {
  const t = getTranslations(language);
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
  const [selectedTreePath, setSelectedTreePath] = useState<string[]>(() =>
    buildDefaultVariantPath(product.variants_tree)
  );
  const [variantImageOverride, setVariantImageOverride] = useState<string | null>(
    null
  );
  const [quantity, setQuantity] = useState(1);

  // Full-Screen Black Mobile Gallery Product Image Viewer state
  const [galleryViewerIndex, setGalleryViewerIndex] = useState<number | null>(
    null
  );

  // Step 2: Full-Page Vertical "All Reviews" View state
  const [allReviewsState, setAllReviewsState] = useState<{
    open: boolean;
    initialFilter: ReviewFilterTab;
  }>({
    open: false,
    initialFilter: "all",
  });

  // Step 3: Direct Full-Screen Black Lightbox state when tapping a preview photo/video
  const [previewLightboxIndex, setPreviewLightboxIndex] = useState<number | null>(
    null
  );

  const trackedProductViewRef = useRef<string | null>(null);

  const nav = useNavigationStack();
  const { closeLayer: closeAllReviewsLayer } = useModalHistoryLayer(
    "pdp-all-reviews",
    allReviewsState.open,
    () => setAllReviewsState((prev) => ({ ...prev, open: false })),
    { lockBodyScroll: true }
  );

  useEffect(() => {
    setActiveMedia({ type: "image", idx: 0 });
    setSelectedVariant(product.variants[0] || null);
    setSelectedTreePath(buildDefaultVariantPath(product.variants_tree));
    setVariantImageOverride(null);
    setQuantity(1);
    setGalleryViewerIndex(null);
    setAllReviewsState({ open: false, initialFilter: "all" });
    setPreviewLightboxIndex(null);
    if (!nav?.isHandlingPopRef.current) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [product, nav]);

  useEffect(() => {
    if (!product?.id) return;
    if (trackedProductViewRef.current === product.id) return;
    trackedProductViewRef.current = product.id;
    trackViewContent(product);
  }, [product]);

  // Merge product-embedded reviews with live Supabase `reviews` rows for this product
  const mergedProductReviews = useMemo<ProductReview[]>(() => {
    const supabaseMatching: ProductReview[] = storeReviews
      .filter((r) => r.product_id === product.id)
      .map((r) => {
        const mediaUrls = Array.isArray(r.media_urls) ? r.media_urls : [];
        const photos: string[] = [];
        const videos: NonNullable<ProductReview["videos"]> = [];
        mediaUrls.forEach((url, idx) => {
          if (isVideoMediaUrl(url)) {
            videos.push({
              id: `dbvid-${r.id}-${idx}`,
              thumbnail: url,
              duration: "Video",
              caption: r.comment,
              video_url: url,
            });
          } else {
            photos.push(url);
          }
        });
        return {
          id: r.id,
          author: r.customer_name || "Customer",
          location: "",
          rating: r.rating,
          date: new Date(r.created_at).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          verified: true,
          comment: r.comment,
          photos,
          videos: videos.length > 0 ? videos : undefined,
          seller_reply: r.seller_reply,
          seller_reply_date: r.seller_reply_date,
        };
      });

    const seenIds = new Set(supabaseMatching.map((r) => r.id));
    const remaining = product.reviews.filter((r) => !seenIds.has(r.id));
    return [...supabaseMatching, ...remaining];
  }, [storeReviews, product.id, product.reviews]);

  const effectiveReviewCount = Math.max(
    product.review_count,
    mergedProductReviews.length
  );
  const effectiveRating = useMemo(() => {
    if (mergedProductReviews.length === 0) return product.rating;
    const sum = mergedProductReviews.reduce((acc, r) => acc + r.rating, 0);
    return Number((sum / mergedProductReviews.length).toFixed(1));
  }, [mergedProductReviews, product.rating]);

  // Count reviews that include photos or videos for the media filter chip
  const reviewsWithMediaCount = useMemo(
    () =>
      mergedProductReviews.filter(
        (r) =>
          (r.photos && r.photos.length > 0) ||
          Boolean(r.videos && r.videos.length > 0)
      ).length,
    [mergedProductReviews]
  );

  // Compact preview list on the main product page (2–3 previews max)
  const previewReviews = useMemo(
    () => mergedProductReviews.slice(0, 3),
    [mergedProductReviews]
  );

  // All customer review media items (for direct Step 3 lightbox launch from preview cards)
  const allReviewMedia = useMemo<LightboxMediaItem[]>(() => {
    const items: LightboxMediaItem[] = [];
    mergedProductReviews.forEach((review) => {
      (review.videos || []).forEach((vid) => {
        items.push({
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
        items.push({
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
    return items;
  }, [mergedProductReviews]);

  const resolvedProductImages = useMemo(() => {
    const primary = getProductImageUrl(product);
    if (product.images.length > 0) return product.images;
    return primary ? [primary] : [];
  }, [product]);

  // Multi-level Variant Tree resolution (Level 1 -> Level 2 -> Level 3)
  const activeTreeLevels = useMemo(() => {
    const levels: Array<{
      depth: number;
      groupName: string;
      options: VariantTreeOption[];
      selected: VariantTreeOption;
    }> = [];
    let currentGroup = product.variants_tree;
    let depth = 0;
    while (currentGroup && currentGroup.options.length > 0 && depth < 3) {
      const wantedId = selectedTreePath[depth];
      const selected =
        currentGroup.options.find((o) => o.id === wantedId) ||
        currentGroup.options[0];
      levels.push({
        depth,
        groupName: currentGroup.group_name || "Option",
        options: currentGroup.options,
        selected,
      });
      currentGroup = selected.sub_variants;
      depth += 1;
    }
    return levels;
  }, [product.variants_tree, selectedTreePath]);

  const effectiveSelectedVariant = useMemo<ProductVariant | null>(() => {
    if (activeTreeLevels.length > 0) {
      let resolvedPrice = product.selling_price;
      let resolvedStock = product.stock;
      let resolvedImg: string | undefined;

      for (const lvl of activeTreeLevels) {
        if (lvl.selected.price !== undefined) {
          resolvedPrice = lvl.selected.price;
        }
        if (lvl.selected.stock !== undefined) {
          resolvedStock = lvl.selected.stock;
        }
        if (lvl.selected.image_url) {
          resolvedImg = lvl.selected.image_url;
        }
      }

      const label = activeTreeLevels
        .map((lvl) => `${lvl.groupName}: ${lvl.selected.label}`)
        .join(" • ");

      return {
        id: activeTreeLevels.map((lvl) => lvl.selected.id).join("__"),
        label,
        price: resolvedPrice,
        stock: resolvedStock,
        image_url: resolvedImg,
      };
    }
    return selectedVariant;
  }, [activeTreeLevels, product.selling_price, product.stock, selectedVariant]);

  const handleSelectTreeOption = (depth: number, opt: VariantTreeOption) => {
    const prefix = activeTreeLevels
      .slice(0, depth)
      .map((lvl) => lvl.selected.id);
    const childPath = opt.sub_variants
      ? buildDefaultVariantPath(opt.sub_variants)
      : [];
    const nextPath = [...prefix, opt.id, ...childPath];
    setSelectedTreePath(nextPath);
    setQuantity(1);

    let nextImage: string | undefined = opt.image_url;
    if (!nextImage && opt.sub_variants) {
      let sub: VariantTreeGroup | undefined = opt.sub_variants;
      let idx = depth + 1;
      while (sub && sub.options.length > 0 && idx < nextPath.length) {
        const match: VariantTreeOption | undefined =
          sub.options.find((o) => o.id === nextPath[idx]) || sub.options[0];
        if (match?.image_url) nextImage = match.image_url;
        sub = match?.sub_variants;
        idx += 1;
      }
    }

    if (nextImage) {
      setVariantImageOverride(nextImage);
      const galleryIdx = resolvedProductImages.findIndex(
        (u) => u === nextImage
      );
      setActiveMedia({ type: "image", idx: galleryIdx >= 0 ? galleryIdx : 0 });
    }
  };

  const activeGalleryImage =
    variantImageOverride ||
    resolvedProductImages[activeMedia.idx] ||
    getProductImageUrl(product);

  const viewerImages = useMemo(() => {
    if (
      variantImageOverride &&
      !resolvedProductImages.includes(variantImageOverride)
    ) {
      return [variantImageOverride, ...resolvedProductImages];
    }
    return resolvedProductImages;
  }, [variantImageOverride, resolvedProductImages]);

  const currentPrice = effectiveSelectedVariant?.price ?? product.selling_price;
  const currentStock = effectiveSelectedVariant?.stock ?? product.stock;
  const isOutOfStock = currentStock === 0;
  const isWishlisted = wishlistIds.includes(product.id);
  const discountPct =
    product.compare_at_price > currentPrice
      ? Math.round(
          ((product.compare_at_price - currentPrice) /
            product.compare_at_price) *
            100
        )
      : 0;

  const productVideoUrl = (product.fb_video_url || product.video_url || "").trim();
  const hasProductVideo = Boolean(productVideoUrl);

  const specificationRows = useMemo(() => {
    const rows: Array<{ key: string; value: string }> = [];
    const seen = new Set<string>();
    const addRow = (key: string, value: string) => {
      const cleanKey = key.trim();
      const cleanVal = value.trim();
      if (!cleanKey || !cleanVal) return;
      const lower = cleanKey.toLowerCase();
      if (seen.has(lower)) return;
      seen.add(lower);
      rows.push({ key: cleanKey, value: cleanVal });
    };

    if (product.sku) {
      addRow(t.skuLabel, product.sku);
    }
    if (product.extra_details && product.extra_details.length > 0) {
      product.extra_details.forEach((detail) => {
        addRow(detail.label, detail.value);
      });
    }
    if (product.specs) {
      Object.entries(product.specs).forEach(([k, v]) => {
        addRow(k, Array.isArray(v) ? v.join(", ") : v);
      });
    }
    return rows;
  }, [product.sku, product.extra_details, product.specs, t.skuLabel]);

  const relatedProducts = useMemo(() => {
    if (!product.category) {
      return allProducts.filter((p) => p.id !== product.id).slice(0, 5);
    }
    return allProducts
      .filter(
        (p) =>
          p.category.toLowerCase() === product.category.toLowerCase() &&
          p.id !== product.id
      )
      .slice(0, 5);
  }, [allProducts, product.category, product.id]);

  const openAllReviews = (initialFilter: ReviewFilterTab = "all") => {
    setAllReviewsState({ open: true, initialFilter });
  };

  const openSpecificPreviewMedia = (mediaId: string) => {
    const idx = allReviewMedia.findIndex((m) => m.id === mediaId);
    setPreviewLightboxIndex(idx >= 0 ? idx : 0);
  };

  return (
    <main className="w-full max-w-7xl mx-auto px-3 sm:px-5 py-4 sm:py-6 pb-24 sm:pb-12 space-y-4 sm:space-y-5 overflow-x-hidden">
      {/* Breadcrumb Back Bar */}
      <div className="flex items-center gap-2 text-xs text-zinc-500 min-w-0">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 font-semibold text-zinc-700 hover:text-brand transition-colors shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t.back}</span>
        </button>
        {product.category && (
          <>
            <span aria-hidden="true">/</span>
            <span className="truncate shrink-0">
              {getCategoryLabel(product.category, language)}
            </span>
          </>
        )}
        <span aria-hidden="true">/</span>
        <span className="truncate text-zinc-800 font-medium min-w-0">
          {product.name}
        </span>
      </div>

      {/* TOP MODULE: Photo + Video Gallery + Purchase Controls + Delivery Panel */}
      <section className="bg-white rounded-xl border border-zinc-200/80 p-3.5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          {/* Left: Unified Photos + Playable Product Video Gallery */}
          <div className="lg:col-span-5 space-y-2.5 min-w-0">
            <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200/70 flex items-center justify-center">
              {activeMedia.type === "video" && hasProductVideo ? (
                <ProductVideoPlayer
                  title={product.name}
                  poster={getProductImageUrl(product)}
                  fbVideoUrl={productVideoUrl}
                  durationLabel={product.video_duration}
                  autoPlay={true}
                  language={language}
                />
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const openIdx = variantImageOverride
                        ? viewerImages.findIndex((u) => u === variantImageOverride)
                        : activeMedia.idx;
                      setGalleryViewerIndex(openIdx >= 0 ? openIdx : 0);
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    style={NO_CALLOUT_WRAPPER_STYLE}
                    aria-label="Open full screen product photo viewer"
                    className="w-full h-full block cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand select-none touch-manipulation"
                  >
                    <ProductVisual
                      src={activeGalleryImage}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  {hasProductVideo && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMedia({ type: "video", idx: 0 });
                      }}
                      className="absolute bottom-3 left-3 z-20 bg-zinc-950/75 hover:bg-brand backdrop-blur-sm text-white text-xs font-semibold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 shadow-md transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>
                        Play{product.video_duration ? ` (${product.video_duration})` : ""}
                      </span>
                    </button>
                  )}

                  {/* Sleek Semi-Transparent "Find Similar" Pill Positioned Bottom-Right INSIDE Media Frame */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFindSimilar(product);
                    }}
                    aria-label={t.findSimilar}
                    className="absolute bottom-3 right-3 z-20 bg-zinc-950/70 hover:bg-zinc-950/90 backdrop-blur-md text-white border border-white/25 text-xs font-semibold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 shadow-md transition-all active:scale-95 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-white/85 shrink-0" />
                    <span>{t.findSimilar}</span>
                  </button>
                </>
              )}
            </div>

            {/* Thumbnail Strip (Video Thumbnail with Play Badge + Product Photos) */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {hasProductVideo && (
                <button
                  type="button"
                  onClick={() => setActiveMedia({ type: "video", idx: 0 })}
                  onContextMenu={(e) => e.preventDefault()}
                  style={NO_CALLOUT_WRAPPER_STYLE}
                  aria-label="Play product video"
                  className={`relative w-16 h-14 sm:w-20 sm:h-16 rounded-md overflow-hidden border-2 shrink-0 transition-all select-none touch-manipulation ${
                    activeMedia.type === "video"
                      ? "border-brand"
                      : "border-zinc-200 opacity-85 hover:opacity-100"
                  }`}
                >
                  <ProductVisual
                    src={getProductImageUrl(product)}
                    alt={`${product.name} video thumbnail`}
                  />
                  <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center pointer-events-none">
                    <span className="w-6 h-6 rounded-full bg-brand text-brand-fg flex items-center justify-center shadow">
                      <Play className="w-3 h-3 fill-white ml-0.5" />
                    </span>
                    {product.video_duration && (
                      <span className="text-[9px] font-bold text-white mt-0.5">
                        {product.video_duration}
                      </span>
                    )}
                  </div>
                </button>
              )}

              {resolvedProductImages.map((imgUrl, idx) => {
                const isSelected =
                  activeMedia.type === "image" &&
                  (variantImageOverride
                    ? variantImageOverride === imgUrl
                    : activeMedia.idx === idx);
                return (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => {
                      setVariantImageOverride(null);
                      setActiveMedia({ type: "image", idx });
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    style={NO_CALLOUT_WRAPPER_STYLE}
                    aria-label={`View image ${idx + 1}`}
                    className={`w-16 h-14 sm:w-20 sm:h-16 rounded-md overflow-hidden border-2 shrink-0 transition-all select-none touch-manipulation ${
                      isSelected
                        ? "border-brand"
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
                <button
                  type="button"
                  onClick={() => openAllReviews("all")}
                  className="inline-flex items-center gap-1 text-zinc-800 hover:text-brand font-semibold tabular-nums transition-colors"
                >
                  <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                  <span>{effectiveRating.toFixed(1)}</span>
                  <span className="font-normal text-zinc-500">
                    ({effectiveReviewCount} Ratings)
                  </span>
                </button>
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
                    <span className="text-[11px] font-bold bg-[#E11D48] text-white px-2 py-0.5 rounded-full tabular-nums">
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
                {currentStock > 0 ? t.inStock(currentStock) : t.outOfStock}
              </p>
            </div>

            {/* Cascading Multi-Level Variant Selectors (variants_tree) or Flat Variants */}
            {activeTreeLevels.length > 0 ? (
              <div className="space-y-3 bg-[#fafafa] border border-zinc-200/80 rounded-lg p-3">
                {activeTreeLevels.map((lvl) => (
                  <div key={`${lvl.depth}-${lvl.groupName}`} className="space-y-2">
                    <p className="text-xs font-semibold text-zinc-700">
                      {lvl.groupName}:{" "}
                      <span className="font-bold text-zinc-950">
                        {lvl.selected.label}
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {lvl.options.map((opt) => {
                        const isSelected = lvl.selected.id === opt.id;
                        const optOos = opt.stock === 0;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectTreeOption(lvl.depth, opt)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs sm:text-sm font-medium border transition-all cursor-pointer ${
                              isSelected
                                ? optOos
                                  ? "border-rose-500 bg-rose-50 text-rose-700 font-semibold shadow-2xs"
                                  : "border-brand bg-brand/10 text-brand font-semibold shadow-2xs"
                                : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500"
                            } ${optOos && !isSelected ? "opacity-65" : ""}`}
                          >
                            {opt.image_url ? (
                              <img
                                src={opt.image_url}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-5 h-5 rounded-sm object-cover border border-zinc-200 shrink-0"
                              />
                            ) : opt.color ? (
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: opt.color }}
                                aria-hidden="true"
                              />
                            ) : null}
                            <span className={optOos ? "line-through" : ""}>
                              {opt.label}
                            </span>
                            {optOos && (
                              <span className="text-[10px] font-semibold text-rose-600 no-underline">
                                ({t.outOfStock})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              product.variants.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-zinc-700">
                    Option:{" "}
                    <span className="text-zinc-950">{selectedVariant?.label}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((variant) => {
                      const isSelected = selectedVariant?.id === variant.id;
                      const variantOos = variant.stock === 0;
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => {
                            setSelectedVariant(variant);
                            setQuantity(1);
                            if (variant.image_url) {
                              setVariantImageOverride(variant.image_url);
                              const galleryIdx = resolvedProductImages.findIndex(
                                (u) => u === variant.image_url
                              );
                              setActiveMedia({
                                type: "image",
                                idx: galleryIdx >= 0 ? galleryIdx : 0,
                              });
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium border transition-colors ${
                            isSelected
                              ? variantOos
                                ? "border-rose-500 bg-rose-50 text-rose-700 font-semibold"
                                : "border-brand bg-brand/10 text-brand font-semibold"
                              : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500"
                          } ${variantOos && !isSelected ? "opacity-65" : ""}`}
                        >
                          {variant.image_url && (
                            <img
                              src={variant.image_url}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-5 h-5 rounded-sm object-cover border border-zinc-200 shrink-0"
                            />
                          )}
                          <span className={variantOos ? "line-through" : ""}>
                            {variant.label}
                          </span>
                          {variantOos && (
                            <span className="ml-1 text-[10px] font-semibold text-rose-600 no-underline inline-block">
                              ({t.outOfStock})
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            )}

            {/* Quantity Stepper (hidden when Out of Stock) */}
            {!isOutOfStock && (
              <div className="flex items-center gap-3 pt-1">
                <span className="text-xs font-semibold text-zinc-700">
                  {t.quantity}
                </span>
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
            )}

            {/* Prominent Action Buttons (Desktop & Tablet) — Full-width Wishlist CTA when Out of Stock */}
            {isOutOfStock ? (
              <div className="hidden sm:block pt-2">
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product)}
                  className={`w-full h-11 px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    isWishlisted
                      ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300"
                      : "bg-brand hover:bg-brand-hover text-brand-fg shadow-xs"
                  }`}
                >
                  {isWishlisted ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{t.inWishlist}</span>
                    </>
                  ) : (
                    <>
                      <Heart className="w-4 h-4 shrink-0" />
                      <span>{t.addToWishlist}</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="hidden sm:grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onBuyNow(product, effectiveSelectedVariant, quantity)
                  }
                  className="h-11 px-4 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Zap className="w-4 h-4" />
                  <span>{t.buyNow}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAddToCart(product, effectiveSelectedVariant, quantity)
                  }
                  className="h-11 px-4 rounded-lg bg-[#FFB000] hover:bg-[#e89f00] text-zinc-950 font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{t.addToCart}</span>
                </button>
              </div>
            )}
          </div>

          {/* Right: Delivery & Assurance Box */}
          <div className="lg:col-span-3 bg-[#fafafa] rounded-lg border border-zinc-200/80 p-4 space-y-3.5 text-xs min-w-0">
            <p className="font-bold text-zinc-900 text-sm">
              {t.deliveryAndPayment}
            </p>

            {(() => {
              const insideFee = store?.deliveryInsideDhaka ?? null;
              const outsideFee = store?.deliveryOutsideDhaka ?? null;
              const insideDays =
                store?.deliveryInsideDays || store?.deliveryTimeInside || "";
              const outsideDays =
                store?.deliveryOutsideDays || store?.deliveryTimeOutside || "";
              const hasDeliveryInfo =
                insideFee !== null ||
                outsideFee !== null ||
                Boolean(insideDays) ||
                Boolean(outsideDays);

              const showAdvanceRow = Boolean(
                store?.advancePaymentEnabled === true &&
                  (store?.advanceDiscountAmount ?? 0) > 0
              );
              const advanceAmount = store?.advanceDiscountAmount ?? 0;
              const advanceLabel =
                store?.advanceDiscountType === "percent"
                  ? `${advanceAmount}%`
                  : formatTaka(advanceAmount);
              const enabledWallets = [
                store?.paymentConfig?.bkashEnabled || store?.bkashMerchant
                  ? "bKash"
                  : null,
                store?.paymentConfig?.nagadEnabled || store?.nagadMerchant
                  ? "Nagad"
                  : null,
              ].filter(Boolean) as string[];

              const showFreeCancel = store
                ? store.freeCancelEnabled !== false
                : false;
              const freeCancelHours = store?.freeCancelHours ?? 12;

              const showReturnProtection =
                store?.returnPolicyEnabled === true || returnPolicyEnabled;

              return (
                <>
                  {hasDeliveryInfo && (
                    <div className="flex items-start gap-2.5">
                      <Truck className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-zinc-900">
                          {t.nationwideDelivery}
                        </p>
                        {(insideFee !== null || insideDays) && (
                          <p className="text-zinc-600 tabular-nums">
                            {language === "bn" ? "ঢাকার ভেতরে" : "Inside Dhaka"}
                            {insideFee !== null
                              ? `: ${formatTaka(insideFee)}`
                              : ""}
                            {insideDays ? ` (${insideDays})` : ""}
                          </p>
                        )}
                        {(outsideFee !== null || outsideDays) && (
                          <p className="text-zinc-600 tabular-nums">
                            {language === "bn"
                              ? "ঢাকার বাইরে"
                              : "Outside Dhaka"}
                            {outsideFee !== null
                              ? `: ${formatTaka(outsideFee)}`
                              : ""}
                            {outsideDays ? ` (${outsideDays})` : ""}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {showAdvanceRow && (
                    <div
                      className={`${
                        hasDeliveryInfo
                          ? "border-t border-zinc-200/80 pt-3"
                          : ""
                      } flex items-start gap-2.5`}
                    >
                      <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {language === "bn"
                            ? `অগ্রিম পেমেন্টে ${advanceLabel} ছাড়`
                            : `${advanceLabel} Advance Payment Discount`}
                        </p>
                        {enabledWallets.length > 0 && (
                          <p className="text-zinc-600 mt-0.5">
                            {language === "bn"
                              ? `${enabledWallets.join(" / ")} এর মাধ্যমে অগ্রিম পেমেন্টে প্রযোজ্য।`
                              : `Available via ${enabledWallets.join(" / ")}.`}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {showFreeCancel && (
                    <div
                      className={`${
                        hasDeliveryInfo || showAdvanceRow
                          ? "border-t border-zinc-200/80 pt-3"
                          : ""
                      } flex items-start gap-2.5`}
                    >
                      <ShieldCheck className="w-4 h-4 text-zinc-700 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="font-semibold text-zinc-900">
                          {language === "bn"
                            ? `${freeCancelHours} ঘণ্টা ফ্রি অর্ডার বাতিল`
                            : `${freeCancelHours}-Hour Free Cancellation`}
                        </p>
                        <p className="text-zinc-600 mt-0.5">
                          {language === "bn"
                            ? `অর্ডার করার ${freeCancelHours} ঘণ্টার মধ্যে বিনামূল্যে বাতিল করা যাবে।`
                            : `Cancel your order free of charge within ${freeCancelHours} hours of placing it.`}
                        </p>
                      </div>
                    </div>
                  )}

                  {showReturnProtection && (
                    <div
                      className={`${
                        hasDeliveryInfo || showAdvanceRow || showFreeCancel
                          ? "border-t border-zinc-200/80 pt-3"
                          : ""
                      } flex items-start gap-2.5`}
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="font-semibold text-zinc-900">
                          {t.returnEligibleBadgeTitle}
                        </p>
                        <p className="text-zinc-600 mt-0.5">
                          {t.returnEligibleBadgeDesc}
                        </p>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}

            {product.warranty && (
              <div className="border-t border-zinc-200/80 pt-3 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-semibold text-zinc-900">
                    {t.warrantyLabel}:{" "}
                    <span className="font-bold text-zinc-950">
                      {product.warranty}
                    </span>
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION A: Detailed Product Description & Specifications Table */}
      <section className="bg-white rounded-xl border border-zinc-200/80 overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-100 bg-[#fafafa]">
          <h2 className="text-base font-bold text-zinc-950">
            {t.detailsAndSpecs}
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-2 min-w-0">
            <h3 className="text-sm font-bold text-zinc-900">{t.description}</h3>
            <p className="text-sm text-zinc-600 leading-relaxed break-words">
              {product.description}
            </p>
          </div>

          <div className="lg:col-span-6 space-y-2 min-w-0">
            <h3 className="text-sm font-bold text-zinc-900">{t.keySpecs}</h3>
            {specificationRows.length > 0 && (
              <dl className="divide-y divide-zinc-100 border border-zinc-200/70 rounded-lg overflow-hidden text-sm">
                {specificationRows.map((row) => (
                  <div
                    key={row.key}
                    className="grid grid-cols-12 bg-white even:bg-[#fafafa]"
                  >
                    <dt className="col-span-5 px-3 py-2.5 text-zinc-500 font-medium border-r border-zinc-100 break-words">
                      {row.key}
                    </dt>
                    <dd className="col-span-7 px-3 py-2.5 text-zinc-900 font-semibold break-words">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </section>

      {/* SECTION B: Step 1 — Compact Ratings & Verified Customer Reviews Preview */}
      <section className="bg-white rounded-xl border border-zinc-200/80 overflow-hidden">
        {/* Clickable Header with Rating Summary (e.g. 4.9 ★ (112)) & Right Arrow */}
        <button
          type="button"
          onClick={() => openAllReviews("all")}
          className="w-full px-4 sm:px-6 py-3.5 border-b border-zinc-100 bg-[#fafafa] hover:bg-brand/10 flex items-center justify-between gap-2 text-left transition-colors group"
        >
          <h2 className="text-sm sm:text-base font-bold text-zinc-950 group-hover:text-brand transition-colors">
            {t.ratingsAndReviews}
          </h2>
          <div className="flex items-center gap-1.5 text-xs sm:text-sm shrink-0">
            <span className="font-bold text-zinc-950 tabular-nums">
              {effectiveRating.toFixed(1)}
            </span>
            <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-[#F59E0B] text-[#F59E0B]" />
            <span className="text-zinc-500 tabular-nums">
              ({effectiveReviewCount})
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-brand transition-colors" />
          </div>
        </button>

        {/* Clickable "With Photos & Videos (count)" Filter Chip + View All link */}
        <div className="px-4 sm:px-6 py-3 border-b border-zinc-100 flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => openAllReviews("media")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 hover:border-brand bg-[#f5f5f5] hover:bg-brand/10 text-xs font-semibold text-zinc-800 hover:text-brand transition-colors tabular-nums"
          >
            <Camera className="w-3.5 h-3.5 text-brand shrink-0" />
            <span>{t.withPhotosVideos(reviewsWithMediaCount)}</span>
          </button>

          <button
            type="button"
            onClick={() => openAllReviews("all")}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
          >
            <span>{t.viewAll}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 2–3 Compact Review Previews */}
        <div className="p-4 sm:p-6">
          {previewReviews.length === 0 ? (
            <p className="text-sm text-zinc-500 py-3 text-center">
              No written reviews yet for this product. Verified buyers can share photos and videos after delivery.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {previewReviews.map((review) => (
                <article
                  key={review.id}
                  className="py-3.5 first:pt-0 last:pb-0 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-brand/15 text-brand font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                        {getReviewerInitials(review.author)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-zinc-950">
                            {review.author}
                          </span>
                          {review.verified && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                              Verified
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                          {review.date}
                          {review.variant ? ` · ${review.variant}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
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

                  <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed line-clamp-3 break-words">
                    {review.comment}
                  </p>

                  {/* Compact Media Thumbnails on Preview Card */}
                  {((review.videos && review.videos.length > 0) ||
                    review.photos.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {(review.videos || []).map((vid) => (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() =>
                            openSpecificPreviewMedia(`vid-${review.id}-${vid.id}`)
                          }
                          aria-label={`Play review video by ${review.author}`}
                          className="relative w-15 h-15 sm:w-16 sm:h-16 rounded-md overflow-hidden border border-zinc-200 hover:border-brand transition-colors shrink-0 bg-black"
                        >
                          {vid.video_url ? (
                            <video
                              src={vid.video_url}
                              muted
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ProductVisual
                              src={vid.thumbnail}
                              alt={`Review video by ${review.author}`}
                            />
                          )}
                          <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center">
                            <span className="w-6 h-6 rounded-full bg-brand text-brand-fg flex items-center justify-center shadow">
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
                            openSpecificPreviewMedia(`img-${review.id}-${pIdx}`)
                          }
                          onContextMenu={(e) => e.preventDefault()}
                          style={NO_CALLOUT_WRAPPER_STYLE}
                          aria-label={`View review photo by ${review.author}`}
                          className="w-15 h-15 sm:w-16 sm:h-16 rounded-md overflow-hidden border border-zinc-200 hover:border-brand transition-colors shrink-0 select-none touch-manipulation"
                        >
                          <ProductVisual
                            src={photoUrl}
                            alt={`Review photo by ${review.author}`}
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Read-Only Seller Response Box */}
                  {review.seller_reply && (
                    <div className="mt-2 ml-2 sm:ml-4 bg-[#f8f9fa] border-l-[3px] border-brand rounded-r-lg p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900">
                          <Store className="w-3.5 h-3.5 text-brand shrink-0" />
                          <span>{t.sellerResponse}</span>
                        </div>
                        {review.seller_reply_date && (
                          <span className="text-[11px] text-zinc-500">
                            {review.seller_reply_date}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-600 leading-relaxed break-words">
                        {review.seller_reply}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Bottom CTA to open Step 2 Full-Page Vertical All Reviews */}
        {mergedProductReviews.length > 0 && (
          <button
            type="button"
            onClick={() => openAllReviews("all")}
            className="w-full py-3 px-4 border-t border-zinc-100 bg-[#fafafa] hover:bg-blue-50/70 text-xs sm:text-sm font-semibold text-[#2563EB] flex items-center justify-center gap-1 transition-colors"
          >
            <span>{t.viewAllReviews(mergedProductReviews.length)}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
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
              {product.category
                ? t.relatedInCategory(getCategoryLabel(product.category, language))
                : t.relatedProducts}
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {relatedProducts.map((relProduct) => (
              <ProductCard
                key={relProduct.id}
                product={relProduct}
                language={language}
                isWishlisted={wishlistIds.includes(relProduct.id)}
                onOpenProduct={onOpenProduct}
                onQuickAdd={onQuickAdd}
                onToggleWishlist={onToggleWishlist}
                onFindSimilar={onFindSimilar}
              />
            ))}
          </div>
        </section>
      )}

      {/* Compact Mobile Sticky Bottom Bar — Replaces Add to Cart & Buy Now with full-width Wishlist CTA when Out of Stock */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-zinc-200 px-3 py-2 shadow-lg">
        {isOutOfStock ? (
          <button
            type="button"
            onClick={() => onToggleWishlist(product)}
            className={`w-full h-11 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
              isWishlisted
                ? "bg-rose-50 text-rose-700 border border-rose-300"
                : "bg-brand hover:bg-brand-hover text-brand-fg"
            }`}
          >
            {isWishlisted ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>{t.inWishlist}</span>
              </>
            ) : (
              <>
                <Heart className="w-4 h-4 shrink-0" />
                <span>{t.addToWishlist}</span>
              </>
            )}
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onAddToCart(product, effectiveSelectedVariant, quantity)
              }
              className="h-11 rounded-lg bg-[#FFB000] text-zinc-950 font-semibold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{t.addToCart}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onBuyNow(product, effectiveSelectedVariant, quantity)
              }
              className="h-11 rounded-lg bg-brand text-brand-fg font-semibold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Zap className="w-4 h-4" />
              <span>{t.buyNow}</span>
            </button>
          </div>
        )}
      </div>

      {/* Pure Full-Screen Black Mobile Gallery Viewer (Back Button History Supported) */}
      <ProductImageViewer
        images={viewerImages}
        productName={product.name}
        initialIndex={galleryViewerIndex}
        onClose={() => setGalleryViewerIndex(null)}
      />

      {/* STEP 2: Full-Page Vertical "All Reviews" View */}
      {allReviewsState.open && (
        <AllReviewsView
          product={{
            ...product,
            rating: effectiveRating,
            review_count: effectiveReviewCount,
            reviews: mergedProductReviews,
          }}
          initialFilter={allReviewsState.initialFilter}
          onClose={closeAllReviewsLayer}
        />
      )}

      {/* STEP 3: Full-Screen Black Media Viewer (when tapping media from Product Page preview) */}
      <ReviewMediaLightbox
        items={allReviewMedia}
        currentIndex={previewLightboxIndex}
        onChangeIndex={setPreviewLightboxIndex}
        onClose={() => setPreviewLightboxIndex(null)}
      />
    </main>
  );
}
