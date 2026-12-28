import React, { useEffect, useState, useRef } from "react";
import {
  X,
  Camera,
  Upload,
  ShoppingCart,
  Star,
  RotateCcw,
  Loader2,
  Heart,
  Check,
  PackageOpen,
  Sparkles,
} from "lucide-react";
import { Product } from "../types/store";
import { formatTaka } from "../utils/formatters";
import { processImageFile } from "../utils/imageUpload";
import {
  searchByUploadedImage,
  RankedSimilarityProduct,
} from "../lib/similaritySearch";
import { getProductImageUrl } from "../lib/supabase";
import { AppLanguage, getTranslations } from "../utils/i18n";
import {
  NO_CALLOUT_WRAPPER_STYLE,
  NO_CALLOUT_IMG_STYLE,
} from "../hooks/useLongPress";
import ProductVisual from "./ProductVisual";

interface ImageSearchModalProps {
  isOpen: boolean;
  sessionId?: number;
  products: Product[];
  wishlistIds: string[];
  language: AppLanguage;
  onClose: () => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
  onBrowseAll: () => void;
}

const imageSearchSessionCache: {
  sessionId: number;
  previewSrc: string | null;
  queryLabel: string;
  queryReadable: boolean;
  rankedResults: RankedSimilarityProduct[];
} = {
  sessionId: -1,
  previewSrc: null,
  queryLabel: "",
  queryReadable: true,
  rankedResults: [],
};

function getMatchBadgeClass(pct: number): string {
  if (pct >= 75) return "bg-emerald-600 text-white";
  if (pct >= 45) return "bg-amber-500 text-white";
  return "bg-slate-600 text-white";
}

export default function ImageSearchModal({
  isOpen,
  sessionId = 0,
  products,
  wishlistIds,
  language,
  onClose,
  onOpenProduct,
  onQuickAdd,
  onToggleWishlist,
  onBrowseAll,
}: ImageSearchModalProps) {
  const t = getTranslations(language);
  const sameCachedSession = imageSearchSessionCache.sessionId === sessionId;
  const [previewSrc, setPreviewSrc] = useState<string | null>(() =>
    sameCachedSession ? imageSearchSessionCache.previewSrc : null
  );
  const [queryLabel, setQueryLabel] = useState<string>(() =>
    sameCachedSession ? imageSearchSessionCache.queryLabel : ""
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [queryReadable, setQueryReadable] = useState<boolean>(() =>
    sameCachedSession ? imageSearchSessionCache.queryReadable : true
  );
  const [rankedResults, setRankedResults] = useState<RankedSimilarityProduct[]>(
    () => (sameCachedSession ? imageSearchSessionCache.rankedResults : [])
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sessionId !== imageSearchSessionCache.sessionId) {
      imageSearchSessionCache.sessionId = sessionId;
      imageSearchSessionCache.previewSrc = null;
      imageSearchSessionCache.queryLabel = "";
      imageSearchSessionCache.queryReadable = true;
      imageSearchSessionCache.rankedResults = [];
      setPreviewSrc(null);
      setQueryLabel("");
      setQueryReadable(true);
      setRankedResults([]);
      setAnalyzing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }, [sessionId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRankedResults([]);
    setQueryReadable(true);
    setQueryLabel(file.name);
    setAnalyzing(true);
    imageSearchSessionCache.sessionId = sessionId;
    imageSearchSessionCache.queryLabel = file.name;
    imageSearchSessionCache.queryReadable = true;
    imageSearchSessionCache.rankedResults = [];

    let processedDataUrl = "";
    try {
      const processed = await processImageFile(file, 768, 0.85);
      processedDataUrl = processed.dataUrl;
      setPreviewSrc(processedDataUrl);
    } catch {
      processedDataUrl = URL.createObjectURL(file);
      setPreviewSrc(processedDataUrl);
    }
    imageSearchSessionCache.previewSrc = processedDataUrl;

    if (products.length === 0) {
      setRankedResults([]);
      setAnalyzing(false);
      return;
    }

    try {
      const { queryReadable: readable, results } = await searchByUploadedImage(
        processedDataUrl,
        products
      );
      const strictlySorted = [...results].sort(
        (a, b) => b.matchPercent - a.matchPercent
      );
      setQueryReadable(readable);
      setRankedResults(strictlySorted);
      imageSearchSessionCache.queryReadable = readable;
      imageSearchSessionCache.rankedResults = strictlySorted;
    } finally {
      setAnalyzing(false);
    }
  };

  const handleReset = () => {
    imageSearchSessionCache.sessionId = sessionId;
    imageSearchSessionCache.previewSrc = null;
    imageSearchSessionCache.queryLabel = "";
    imageSearchSessionCache.queryReadable = true;
    imageSearchSessionCache.rankedResults = [];
    setPreviewSrc(null);
    setQueryLabel("");
    setRankedResults([]);
    setQueryReadable(true);
    setAnalyzing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const topMatch = rankedResults[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.imageSearchTitle}
    >
      <div
        className="fixed inset-0 bg-zinc-950/65 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] max-w-2xl bg-white rounded-none sm:rounded-2xl shadow-2xl border-0 sm:border border-zinc-200 flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:py-3.5 border-b border-zinc-200 flex items-center justify-between gap-2 shrink-0 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-zinc-950 leading-tight">
                {t.imageSearchTitle}
              </h2>
              <p className="text-[11px] text-zinc-500 truncate">
                {t.imageSearchSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close image search"
            className="w-8 h-8 rounded-lg hover:bg-zinc-100 text-zinc-500 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pt-4 px-4 pb-6 sm:p-5 space-y-5">
          {products.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center justify-center gap-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[#f5f5f5] text-zinc-400 flex items-center justify-center">
                <PackageOpen className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-zinc-900">
                {language === "bn"
                  ? "এখনো কোনো পণ্য নেই"
                  : "No products available yet"}
              </p>
            </div>
          ) : !previewSrc ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-zinc-300 hover:border-brand bg-[#fafafa] hover:bg-brand/10 rounded-xl p-8 text-center cursor-pointer transition-colors space-y-2.5"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="w-12 h-12 rounded-full bg-brand/15 text-brand flex items-center justify-center mx-auto">
                <Upload className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-zinc-900">
                  {t.uploadPhotoTitle}
                </p>
                <p className="text-xs text-zinc-500">{t.uploadPhotoDesc}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-brand-fg text-xs font-semibold">
                <Camera className="w-3.5 h-3.5" />
                {t.choosePhoto}
              </span>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Query Photo Summary Header Card */}
              <div className="p-3 rounded-xl bg-[#fafafa] border border-zinc-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    onContextMenu={(e) => e.preventDefault()}
                    style={NO_CALLOUT_WRAPPER_STYLE}
                    className="w-16 h-16 rounded-lg overflow-hidden border border-zinc-200 bg-white shrink-0 select-none"
                  >
                    <img
                      src={previewSrc}
                      alt={queryLabel}
                      draggable={false}
                      style={NO_CALLOUT_IMG_STYLE}
                      onContextMenu={(e) => e.preventDefault()}
                      className="w-full h-full object-cover pointer-events-none select-none"
                    />
                  </div>
                  <div className="min-w-0">
                    {analyzing ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        <span>{t.analyzingImage}</span>
                      </div>
                    ) : (
                      <>
                        <p className="text-[11px] font-semibold text-brand inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3 shrink-0" />
                          <span>{t.visualAndKeywordMatches}</span>
                        </p>
                        <p className="text-xs sm:text-sm font-bold text-zinc-950 truncate mt-0.5">
                          {topMatch && topMatch.matchPercent > 0
                            ? `${t.topMatchPrefix} ${topMatch.product.name}`
                            : !queryReadable
                            ? language === "bn"
                              ? "ছবিটি বিশ্লেষণ করা যায়নি"
                              : "Could not read image pixels"
                            : language === "bn"
                            ? "কোনো সরাসরি ভিজ্যুয়াল মিল পাওয়া যায়নি"
                            : "No close visual match found"}
                        </p>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          {t.rankedByVisualMatch}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleReset}
                  className="h-8 px-2.5 rounded-lg border border-zinc-300 hover:border-zinc-900 bg-white text-xs font-semibold text-zinc-700 inline-flex items-center gap-1 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.newPhoto}</span>
                </button>
              </div>

              {analyzing && (
                <div className="py-8 flex flex-col items-center justify-center gap-2 text-zinc-500">
                  <Loader2 className="w-6 h-6 animate-spin text-brand" />
                  <p className="text-xs font-medium">{t.analyzingImage}</p>
                </div>
              )}

              {!analyzing && rankedResults.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs sm:text-sm font-bold text-zinc-950">
                      {t.visualAndKeywordMatches} ({rankedResults.length})
                    </h3>
                    <span className="text-[11px] text-zinc-400">
                      {t.rankedByVisualMatch}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {rankedResults.map(
                      ({ product, matchPercent, reasonTag, reasonBn }) => {
                        const isOutOfStock = product.stock === 0;
                        const isWishlisted = wishlistIds.includes(product.id);
                        const discountPct =
                          product.compare_at_price > product.selling_price
                            ? Math.round(
                                ((product.compare_at_price -
                                  product.selling_price) /
                                  product.compare_at_price) *
                                  100
                              )
                            : 0;

                        return (
                          <article
                            key={product.id}
                            onContextMenu={(e) => e.preventDefault()}
                            style={NO_CALLOUT_WRAPPER_STYLE}
                            className="bg-white rounded-lg border border-zinc-200/80 hover:border-brand overflow-hidden flex flex-col transition-colors select-none touch-manipulation"
                          >
                            <button
                              type="button"
                              onClick={() => onOpenProduct(product)}
                              className="text-left flex-1 flex flex-col group cursor-pointer"
                            >
                              <div className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden">
                                <ProductVisual
                                  src={getProductImageUrl(product)}
                                  alt={product.name}
                                  className="group-hover:scale-105 transition-transform duration-150"
                                />
                                {isOutOfStock ? (
                                  <span className="absolute top-1.5 left-1.5 bg-zinc-900/85 text-white text-[10px] font-bold px-1.5 py-0.5 rounded pointer-events-none">
                                    {t.outOfStock}
                                  </span>
                                ) : discountPct > 0 ? (
                                  <span className="absolute top-1.5 left-1.5 bg-[#E11D48] text-white text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums pointer-events-none">
                                    -{discountPct}%
                                  </span>
                                ) : null}

                                <span
                                  className={`absolute bottom-1.5 right-1.5 ${getMatchBadgeClass(
                                    matchPercent
                                  )} text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs tabular-nums pointer-events-none`}
                                >
                                  {t.matchBadge(matchPercent)}
                                </span>
                              </div>

                              <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                                <div className="space-y-0.5">
                                  <p className="text-[10px] font-semibold text-zinc-500 truncate">
                                    {language === "bn" ? reasonBn : reasonTag}
                                  </p>
                                  <p className="text-xs font-medium text-zinc-900 group-hover:text-brand line-clamp-2 leading-snug transition-colors">
                                    {product.name}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-sm font-extrabold text-[#F85606] tabular-nums">
                                    {formatTaka(product.selling_price)}
                                  </p>
                                  <div className="flex items-center gap-1 text-[10px] text-zinc-500 mt-0.5">
                                    <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                                    <span className="tabular-nums">
                                      {product.rating.toFixed(1)}
                                    </span>
                                    <span>·</span>
                                    <span className="tabular-nums">
                                      {t.soldCount(product.sold_count)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </button>

                            <div className="px-2.5 pb-2.5">
                              {isOutOfStock ? (
                                <button
                                  type="button"
                                  onClick={() => onToggleWishlist(product)}
                                  className={`w-full h-7 rounded-md text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                                    isWishlisted
                                      ? "bg-rose-50 text-rose-600 border border-rose-200"
                                      : "bg-zinc-900 hover:bg-zinc-800 text-white"
                                  }`}
                                >
                                  {isWishlisted ? (
                                    <>
                                      <Check className="w-3 h-3" />
                                      <span>{t.inWishlist}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Heart className="w-3 h-3" />
                                      <span>{t.addToWishlist}</span>
                                    </>
                                  )}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onQuickAdd(product)}
                                  className="w-full h-7 rounded-md bg-[#f5f5f5] hover:bg-brand hover:text-brand-fg text-zinc-800 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                                >
                                  <ShoppingCart className="w-3 h-3" />
                                  <span>{t.addToCart}</span>
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      }
                    )}
                  </div>
                </div>
              )}

              {!analyzing && rankedResults.length === 0 && (
                <div className="text-center py-4">
                  <button
                    type="button"
                    onClick={onBrowseAll}
                    className="px-4 py-2 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs font-semibold transition-colors"
                  >
                    {t.browseAllProducts}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
