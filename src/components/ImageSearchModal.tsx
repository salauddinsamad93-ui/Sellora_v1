import React, { useState, useRef } from "react";
import {
  X,
  Camera,
  Upload,
  Sparkles,
  ShoppingCart,
  Star,
  RotateCcw,
  Loader2,
  CheckCircle2,
  SearchX,
  Heart,
  Check,
} from "lucide-react";
import { Product } from "../types/store";
import { GENERATED_IMAGES } from "../data/mockProducts";
import { formatTaka } from "../utils/formatters";
import { processImageFile } from "../utils/imageUpload";
import {
  analyzeImageClientSide,
  extractImageVisualFeatures,
  rankCatalogByVisualPercentage,
  RankedVisualProduct,
} from "../utils/visualSearchEngine";
import { AppLanguage, getTranslations } from "../utils/i18n";
import ProductVisual from "./ProductVisual";

interface ImageSearchModalProps {
  isOpen: boolean;
  products: Product[];
  wishlistIds: string[];
  language: AppLanguage;
  onClose: () => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
  onBrowseAll: () => void;
}

interface SampleQuery {
  id: string;
  label: string;
  image: string;
  exactMatchIds: string[];
  relatedIds: string[];
}

const SAMPLE_IMAGES: SampleQuery[] = [
  {
    id: "sample-shirt",
    label: "Cotton Shirt",
    image: GENERATED_IMAGES.cottonShirt,
    exactMatchIds: ["prod-shirt-01", "prod-shirt-02", "prod-shirt-03"],
    relatedIds: ["prod-shirt-04", "prod-shirt-05"],
  },
  {
    id: "sample-fan",
    label: "Charger Fan",
    image: GENERATED_IMAGES.chargerFan,
    exactMatchIds: ["prod-fan-01", "prod-fan-02", "prod-fan-03"],
    relatedIds: ["prod-app-03", "prod-std-01"],
  },
  {
    id: "sample-mixer",
    label: "Mixer Grinder",
    image: GENERATED_IMAGES.kitchenMixer,
    exactMatchIds: ["prod-kit-01"],
    relatedIds: ["prod-kit-02", "prod-kit-03", "prod-kit-04"],
  },
  {
    id: "sample-lamp",
    label: "LED Study Lamp",
    image: GENERATED_IMAGES.studyLamp,
    exactMatchIds: ["prod-std-01"],
    relatedIds: ["prod-std-02", "prod-std-03", "prod-std-04"],
  },
  {
    id: "sample-trimmer",
    label: "Beard Trimmer",
    image: GENERATED_IMAGES.beardTrimmer,
    exactMatchIds: ["prod-hlt-01"],
    relatedIds: ["prod-hlt-02", "prod-hlt-03", "prod-hlt-04"],
  },
  {
    id: "sample-tablet",
    label: "Kids LCD Pad",
    image: GENERATED_IMAGES.kidsTablet,
    exactMatchIds: ["prod-kid-01"],
    relatedIds: ["prod-kid-02", "prod-kid-03", "prod-kid-04"],
  },
];

interface AnalysisResult {
  detectedItem: string;
  hasExactMatch: boolean;
  exactMatches: RankedVisualProduct[];
  relatedProducts: RankedVisualProduct[];
}

export default function ImageSearchModal({
  isOpen,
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
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [queryLabel, setQueryLabel] = useState<string>("");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setResult(null);
    setQueryLabel(file.name);
    setAnalyzing(true);

    let processedDataUrl = "";
    let processedBase64 = "";
    let processedMime = file.type || "image/jpeg";

    try {
      const processed = await processImageFile(file, 768, 0.8);
      processedDataUrl = processed.dataUrl;
      processedBase64 = processed.base64;
      processedMime = processed.mimeType;
      setPreviewSrc(processedDataUrl);
    } catch {
      processedDataUrl = URL.createObjectURL(file);
      setPreviewSrc(processedDataUrl);
    }

    // Compute real HTML5 Canvas visual similarity percentages across the catalog
    const clientAnalysis = await analyzeImageClientSide(
      processedDataUrl,
      file.name,
      products
    );

    // Attempt Gemini Vision server-side API and fuse with Canvas visual percentages
    try {
      if (processedBase64) {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 9000);

        const response = await fetch("/api/image-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            imageBase64: processedBase64,
            mimeType: processedMime,
            filename: file.name,
            catalog: products.map((p) => ({
              id: p.id,
              name: p.name,
              category: p.category,
              specs: p.specs,
            })),
          }),
        });
        window.clearTimeout(timeoutId);

        if (response.ok) {
          const data: {
            detectedItem?: string;
            hasExactMatch?: boolean;
            exactMatchIds?: string[];
            relatedProductIds?: string[];
          } = await response.json();

          const detectedLabel = data.detectedItem || clientAnalysis.detectedItem;
          const exactIds = data.hasExactMatch ? data.exactMatchIds || [] : [];
          const relatedIds = data.relatedProductIds || [];

          const fused = rankCatalogByVisualPercentage({
            products,
            features: clientAnalysis.features,
            detectedLabel,
            exactMatchIds: exactIds,
            relatedMatchIds: relatedIds,
            isNonCatalog: !data.hasExactMatch && exactIds.length === 0,
          });

          setResult({
            detectedItem: detectedLabel,
            hasExactMatch: fused.exactMatches.length > 0,
            exactMatches: fused.exactMatches,
            relatedProducts: fused.similarProducts,
          });
          setAnalyzing(false);
          return;
        }
      }
    } catch {
      // Seamless automatic fallback to client-side Canvas percentage ranking below
    }

    setResult({
      detectedItem: clientAnalysis.detectedItem,
      hasExactMatch: clientAnalysis.hasExactMatch,
      exactMatches: clientAnalysis.exactMatches,
      relatedProducts: clientAnalysis.similarProducts,
    });
    setAnalyzing(false);
  };

  const handleSelectSample = async (sample: SampleQuery) => {
    setAnalyzing(true);
    setPreviewSrc(sample.image);
    setQueryLabel(sample.label);

    const features = await extractImageVisualFeatures(sample.image);
    const ranked = rankCatalogByVisualPercentage({
      products,
      features,
      detectedLabel: sample.label,
      exactMatchIds: sample.exactMatchIds,
      relatedMatchIds: sample.relatedIds,
      isNonCatalog: false,
    });

    setResult({
      detectedItem: sample.label,
      hasExactMatch: ranked.exactMatches.length > 0,
      exactMatches: ranked.exactMatches,
      relatedProducts: ranked.similarProducts,
    });
    setAnalyzing(false);
  };

  const handleReset = () => {
    setPreviewSrc(null);
    setQueryLabel("");
    setResult(null);
    setAnalyzing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const renderProductGrid = (items: RankedVisualProduct[]) => {
    // Enforce strict highest-to-lowest percentage sort before rendering
    const strictlySorted = [...items].sort((a, b) => b.score - a.score);

    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {strictlySorted.map(({ product, score }) => {
          const isOutOfStock = product.stock === 0;
          const isWishlisted = wishlistIds.includes(product.id);
          const discountPct =
            product.compare_at_price > product.selling_price
              ? Math.round(
                  ((product.compare_at_price - product.selling_price) /
                    product.compare_at_price) *
                    100
                )
              : 0;

          const badgeTone =
            score >= 85
              ? "bg-emerald-600 text-white"
              : score >= 65
              ? "bg-[#F85606] text-white"
              : "bg-zinc-900/80 text-white";

          return (
            <article
              key={product.id}
              className="bg-white rounded-lg border border-zinc-200/80 hover:border-[#F85606] overflow-hidden flex flex-col transition-colors"
            >
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProduct(product);
                }}
                className="text-left flex-1 flex flex-col group cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full bg-zinc-100 overflow-hidden">
                  <ProductVisual
                    src={product.images[0]}
                    alt={product.name}
                    className="group-hover:scale-105 transition-transform duration-150"
                  />
                  {isOutOfStock ? (
                    <span className="absolute top-1.5 left-1.5 bg-zinc-900/85 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                      {t.outOfStock}
                    </span>
                  ) : discountPct > 0 ? (
                    <span className="absolute top-1.5 left-1.5 bg-rose-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums">
                      -{discountPct}%
                    </span>
                  ) : null}

                  {/* Clean Percentage Match Badge on Every Ranked Card */}
                  <span
                    className={`absolute bottom-1.5 right-1.5 ${badgeTone} text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs tabular-nums`}
                  >
                    {t.matchBadge(score)}
                  </span>
                </div>
                <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                  <p className="text-xs font-medium text-zinc-900 group-hover:text-[#F85606] line-clamp-2 leading-snug transition-colors">
                    {product.name}
                  </p>
                  <div>
                    <p className="text-sm font-extrabold text-[#F85606] tabular-nums">
                      {formatTaka(product.selling_price)}
                    </p>
                    <div className="flex items-center gap-1 text-[10px] text-zinc-500 mt-0.5">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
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
                    className="w-full h-7 rounded-md bg-[#f5f5f5] hover:bg-[#F85606] hover:text-white text-zinc-800 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                  >
                    <ShoppingCart className="w-3 h-3" />
                    <span>{t.addToCart}</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    );
  };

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

      <div className="relative w-full max-w-2xl bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-zinc-200 max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-2 shrink-0 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-orange-50 text-[#F85606] flex items-center justify-center shrink-0">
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
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-5 space-y-5">
          {!previewSrc ? (
            <>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-zinc-300 hover:border-[#F85606] bg-[#fafafa] hover:bg-orange-50/30 rounded-xl p-6 text-center cursor-pointer transition-colors space-y-2.5"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-full bg-orange-100 text-[#F85606] flex items-center justify-center mx-auto">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-zinc-900">
                    {t.uploadPhotoTitle}
                  </p>
                  <p className="text-xs text-zinc-500">{t.uploadPhotoDesc}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F85606] text-white text-xs font-semibold">
                  <Camera className="w-3.5 h-3.5" />
                  {t.choosePhoto}
                </span>
              </div>

              {/* Quick Sample Photos */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-800">
                  <Sparkles className="w-3.5 h-3.5 text-[#F85606]" />
                  <span>{t.trySamplePhoto}</span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {SAMPLE_IMAGES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleSelectSample(sample)}
                      className="group flex flex-col items-center gap-1.5 p-1.5 rounded-xl border border-zinc-200 hover:border-[#F85606] bg-white hover:bg-orange-50/40 transition-colors"
                    >
                      <div className="w-full aspect-square rounded-lg overflow-hidden bg-zinc-100">
                        <ProductVisual
                          src={sample.image}
                          alt={sample.label}
                          className="group-hover:scale-105 transition-transform duration-150"
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-zinc-700 group-hover:text-[#F85606] text-center leading-tight line-clamp-1">
                        {sample.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Uploaded Image Thumbnail Header */}
              <div className="p-3 rounded-xl bg-[#fafafa] border border-zinc-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-16 h-16 rounded-lg overflow-hidden border border-zinc-200 bg-white shrink-0">
                    <img
                      src={previewSrc}
                      alt={queryLabel}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    {analyzing ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F85606]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        <span>{t.analyzingImage}</span>
                      </div>
                    ) : result ? (
                      <>
                        <p className="text-[11px] text-zinc-500">
                          {t.detectedItem}
                        </p>
                        <p className="text-sm font-bold text-zinc-950 truncate">
                          {result.detectedItem}
                        </p>
                        {result.hasExactMatch ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 mt-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {result.exactMatches.length} {t.exactMatchesFound}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 mt-0.5">
                            <SearchX className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.noExactMatchFound}</span>
                          </span>
                        )}
                      </>
                    ) : (
                      <p className="text-sm font-bold text-zinc-900 truncate">
                        {queryLabel}
                      </p>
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

              {/* Loading Indicator */}
              {analyzing && (
                <div className="py-8 flex flex-col items-center justify-center gap-2 text-zinc-500">
                  <Loader2 className="w-6 h-6 animate-spin text-[#F85606]" />
                  <p className="text-xs font-medium">{t.analyzingImage}</p>
                </div>
              )}

              {/* Percentage-Ranked Visual Search Results (Strictly Highest % to Lowest %) */}
              {!analyzing && result && (
                <div className="space-y-5">
                  {result.hasExactMatch ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs sm:text-sm font-bold text-zinc-950">
                          {t.exactMatchesFound} ({result.exactMatches.length})
                        </h3>
                        <span className="text-[11px] text-zinc-400">
                          {t.rankedByVisualMatch}
                        </span>
                      </div>
                      {renderProductGrid(result.exactMatches)}
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                        <SearchX className="w-4 h-4" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-sm font-bold text-amber-950">
                          {t.noExactMatchFound}
                        </p>
                        <p className="text-xs text-amber-800/90">
                          {language === "bn"
                            ? "রঙ, উজ্জ্বলতা, টেক্সচার ও ক্যাটাগরির মিল অনুযায়ী সর্বোচ্চ থেকে সর্বনিম্ন শতকরা হারে পণ্য সাজানো হয়েছে।"
                            : "Showing all catalog items ranked from highest to lowest visual & feature match percentage."}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Visually Similar & Related Products Sorted Strictly Highest -> Lowest */}
                  {result.relatedProducts.length > 0 ? (
                    <div className="space-y-2.5 pt-1 border-t border-zinc-100">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs sm:text-sm font-bold text-zinc-900">
                          {t.visuallySimilarProducts} ({result.relatedProducts.length})
                        </h3>
                        {!result.hasExactMatch && (
                          <span className="text-[11px] text-zinc-400 truncate">
                            {t.rankedByVisualMatch}
                          </span>
                        )}
                      </div>
                      {renderProductGrid(result.relatedProducts)}
                    </div>
                  ) : (
                    <div className="text-center py-3 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onBrowseAll();
                        }}
                        className="px-4 py-2 rounded-lg bg-[#F85606] hover:bg-[#e04a02] text-white text-xs font-semibold transition-colors"
                      >
                        {t.browseAllProducts}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
