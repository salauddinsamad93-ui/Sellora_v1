import { Product, VariantTreeGroup } from "../types/store";

export type SimilarityMatchTag =
  | "Visual + Title Match"
  | "Similar Photo"
  | "Keyword Match"
  | "Text Match";

export interface ImageFingerprint {
  /** 256-bit perceptual difference hash (16x16 horizontal gradients) */
  dHash: Uint8Array;
  /** 8x8 spatial RGB grid (192 normalized numbers in [0..1]) */
  spatialRgb: Float32Array;
  /** 48-bin color & brightness histogram (36 tone/chroma + 12 luminance bins, L2 normalized) */
  histogram: Float32Array;
}

export interface RankedSimilarityProduct {
  product: Product;
  matchPercent: number;
  visualScore: number | null;
  textScore: number;
  reasonTag: SimilarityMatchTag;
  reasonBn: string;
}

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "this",
  "that",
  "your",
  "our",
  "you",
  "are",
  "was",
  "has",
  "have",
  "not",
  "but",
  "all",
  "any",
  "product",
  "products",
  "item",
  "items",
  "best",
  "new",
  "good",
  "high",
  "quality",
  "original",
  "price",
  "buy",
  "now",
  "shop",
  "store",
  "pcs",
  "piece",
  "set",
  "pack",
  "size",
  "color",
  "inch",
  "pro",
  "max",
  "plus",
  "ultra",
  "এবং",
  "ও",
  "এই",
  "সেই",
  "জন্য",
  "থেকে",
  "সাথে",
  "একটি",
  "পণ্য",
  "দাম",
  "নতুন",
  "সেরা",
  "ভালো",
  "ভাল",
  "অরিজিনাল",
  "কিনুন",
  "সাইজ",
  "কালার",
  "রঙ",
]);

const fingerprintCache = new Map<string, Promise<ImageFingerprint | null>>();

/**
 * Collects all unique uploaded image URLs on a product (primary, gallery, flat variants, and nested sub-variants).
 */
export function collectProductImageUrls(product: Product): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];

  const pushUrl = (raw?: string | null) => {
    if (typeof raw !== "string") return;
    const clean = raw.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    urls.push(clean);
  };

  pushUrl(product.image_url);
  pushUrl(product.image);
  if (Array.isArray(product.images)) {
    product.images.forEach(pushUrl);
  }
  if (Array.isArray(product.variants)) {
    product.variants.forEach((v) => pushUrl(v.image_url));
  }

  const walkTree = (group?: VariantTreeGroup, depth = 0) => {
    if (!group || depth > 5 || !Array.isArray(group.options)) return;
    for (const opt of group.options) {
      pushUrl(opt.image_url);
      if (opt.sub_variants) {
        walkTree(opt.sub_variants, depth + 1);
      }
    }
  };
  walkTree(product.variants_tree);

  return urls;
}

function l2Normalize(vec: Float32Array): Float32Array {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i++) {
    sumSq += vec[i] * vec[i];
  }
  if (sumSq <= 0) return vec;
  const inv = 1 / Math.sqrt(sumSq);
  for (let i = 0; i < vec.length; i++) {
    vec[i] *= inv;
  }
  return vec;
}

function rgbToHueSatLum(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return [h * 60, s, l];
}

function computeFingerprintFromImage(
  img: HTMLImageElement
): ImageFingerprint | null {
  try {
    // 1. Perceptual Structural Hash (dHash 16x16 = 256 bits via 17x16 canvas)
    const hashW = 17;
    const hashH = 16;
    const hashCanvas = document.createElement("canvas");
    hashCanvas.width = hashW;
    hashCanvas.height = hashH;
    const hashCtx = hashCanvas.getContext("2d");
    if (!hashCtx) return null;
    hashCtx.drawImage(img, 0, 0, hashW, hashH);
    const hashData = hashCtx.getImageData(0, 0, hashW, hashH).data;
    const dHash = new Uint8Array(256);
    let bitIdx = 0;
    for (let y = 0; y < hashH; y++) {
      for (let x = 0; x < 16; x++) {
        const i1 = (y * hashW + x) * 4;
        const i2 = (y * hashW + (x + 1)) * 4;
        const lum1 =
          0.299 * hashData[i1] +
          0.587 * hashData[i1 + 1] +
          0.114 * hashData[i1 + 2];
        const lum2 =
          0.299 * hashData[i2] +
          0.587 * hashData[i2 + 1] +
          0.114 * hashData[i2 + 2];
        dHash[bitIdx++] = lum1 > lum2 ? 1 : 0;
      }
    }

    // 2. Spatial RGB Color Grid (8x8 grid x 3 channels = 192 numbers)
    const gridSide = 8;
    const gridCanvas = document.createElement("canvas");
    gridCanvas.width = gridSide;
    gridCanvas.height = gridSide;
    const gridCtx = gridCanvas.getContext("2d");
    if (!gridCtx) return null;
    gridCtx.drawImage(img, 0, 0, gridSide, gridSide);
    const gridData = gridCtx.getImageData(0, 0, gridSide, gridSide).data;
    const spatialRgb = new Float32Array(gridSide * gridSide * 3);
    for (let i = 0; i < gridSide * gridSide; i++) {
      const px = i * 4;
      spatialRgb[i * 3] = gridData[px] / 255;
      spatialRgb[i * 3 + 1] = gridData[px + 1] / 255;
      spatialRgb[i * 3 + 2] = gridData[px + 2] / 255;
    }

    // 3. Color & Brightness Histogram (48 normalized numbers: 24 hue + 12 neutral + 12 luminance)
    const histSide = 32;
    const histCanvas = document.createElement("canvas");
    histCanvas.width = histSide;
    histCanvas.height = histSide;
    const histCtx = histCanvas.getContext("2d");
    if (!histCtx) return null;
    histCtx.drawImage(img, 0, 0, histSide, histSide);
    const histData = histCtx.getImageData(0, 0, histSide, histSide).data;
    const histogram = new Float32Array(48);

    for (let i = 0; i < histSide * histSide; i++) {
      const px = i * 4;
      const alpha = histData[px + 3];
      if (alpha < 16) continue;
      const r = histData[px];
      const g = histData[px + 1];
      const b = histData[px + 2];

      const [h, s, l] = rgbToHueSatLum(r, g, b);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      if (s < 0.14) {
        const neutralBin = Math.min(11, Math.max(0, Math.floor(l * 12)));
        histogram[24 + neutralBin] += 1;
      } else {
        const hueBin = Math.min(23, Math.max(0, Math.floor((h % 360) / 15)));
        histogram[hueBin] += 0.6 + s * 0.6;
      }

      const lumBin = Math.min(11, Math.max(0, Math.floor(lum * 12)));
      histogram[36 + lumBin] += 1;
    }

    l2Normalize(histogram);
    return { dHash, spatialRgb, histogram };
  } catch {
    // CORS tainted canvas or read failure returns null (never fake fallback)
    return null;
  }
}

/**
 * Loads an image with crossOrigin='anonymous' onto offscreen <canvas> elements
 * to produce real numerical feature vectors. Returns null if loading or CORS fails.
 */
export function extractImageFingerprint(
  src: string
): Promise<ImageFingerprint | null> {
  const cleanSrc = typeof src === "string" ? src.trim() : "";
  if (!cleanSrc || typeof document === "undefined") {
    return Promise.resolve(null);
  }

  const cached = fingerprintCache.get(cleanSrc);
  if (cached) return cached;

  const task = new Promise<ImageFingerprint | null>((resolve) => {
    let settled = false;
    const finish = (val: ImageFingerprint | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      resolve(val);
    };

    const timeoutId = window.setTimeout(() => finish(null), 5500);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (img.naturalWidth === 0 || img.naturalHeight === 0) {
        finish(null);
        return;
      }
      finish(computeFingerprintFromImage(img));
    };
    img.onerror = () => finish(null);
    img.src = cleanSrc;
  });

  fingerprintCache.set(cleanSrc, task);
  return task;
}

function hammingSimilarity(a: Uint8Array, b: Uint8Array): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dist = 0;
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) dist++;
  }
  return 1 - dist / len;
}

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (magA <= 0 || magB <= 0) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(magA) * Math.sqrt(magB))));
}

/**
 * Computes visual similarity in [0..1] between two extracted fingerprints.
 */
export function compareFingerprints(
  a: ImageFingerprint,
  b: ImageFingerprint
): number {
  const dHashSim = hammingSimilarity(a.dHash, b.dHash);
  const spatialSim = cosineSimilarity(a.spatialRgb, b.spatialRgb);
  const histSim = cosineSimilarity(a.histogram, b.histogram);

  // Near-identical recompressed images match across structure, spatial layout & color distribution
  if (dHashSim >= 0.96 && spatialSim >= 0.985 && histSim >= 0.98) {
    return Math.min(
      1,
      0.98 + ((dHashSim - 0.96) / 0.04) * 0.01 + ((spatialSim - 0.985) / 0.015) * 0.01
    );
  }

  const combined = dHashSim * 0.4 + spatialSim * 0.35 + histSim * 0.25;
  return Math.max(0, Math.min(1, combined));
}

/**
 * Tokenizes Bangla + English text: lowercased, punctuation stripped, stopwords ignored.
 */
export function tokenizeText(raw: string): string[] {
  if (!raw) return [];
  const normalized = raw.normalize("NFKC").toLowerCase();
  const parts = normalized.split(/[^a-z0-9\u0980-\u09ff]+/);
  const seen = new Set<string>();
  const tokens: string[] = [];

  for (const part of parts) {
    const clean = part.trim();
    if (clean.length < 2) continue;
    if (/^\d+$/.test(clean) && clean.length < 2) continue;
    if (STOPWORDS.has(clean)) continue;
    if (!seen.has(clean)) {
      seen.add(clean);
      tokens.push(clean);
    }
  }
  return tokens;
}

function tokenOverlapScore(queryTokens: string[], targetTokens: string[]): number {
  if (queryTokens.length === 0 || targetTokens.length === 0) return 0;

  const targetSet = new Set(targetTokens);
  let matchedWeight = 0;

  for (const qt of queryTokens) {
    if (targetSet.has(qt)) {
      matchedWeight += 1;
      continue;
    }
    if (qt.length >= 3) {
      let bestPartial = 0;
      for (const tt of targetTokens) {
        if (tt.length >= 3 && (tt.includes(qt) || qt.includes(tt))) {
          const minLen = Math.min(qt.length, tt.length);
          const maxLen = Math.max(qt.length, tt.length);
          bestPartial = Math.max(bestPartial, 0.72 * (minLen / maxLen));
        }
      }
      matchedWeight += bestPartial;
    }
  }

  // Symmetric Dice-like normalization so concise matching titles aren't penalized by long query text
  const recall = matchedWeight / queryTokens.length;
  const precision = matchedWeight / Math.max(1, targetTokens.length);
  return Math.max(0, Math.min(1, recall * 0.7 + precision * 0.3));
}

function getCategorySubcategoryString(product: Product): string {
  const specsCategory = product.specs?.category;
  const specsSubcategory =
    product.specs?.subcategory ||
    product.specs?.sub_category ||
    product.specs?.type;

  const parts: string[] = [product.category || ""];
  if (typeof specsCategory === "string") parts.push(specsCategory);
  if (typeof specsSubcategory === "string") parts.push(specsSubcategory);
  if (Array.isArray(specsSubcategory)) parts.push(...specsSubcategory);
  return parts.filter(Boolean).join(" ");
}

function getExtraDetailsAndSpecsString(product: Product): string {
  const parts: string[] = [];
  if (Array.isArray(product.extra_details)) {
    for (const detail of product.extra_details) {
      if (detail?.label) parts.push(detail.label);
      if (detail?.value) parts.push(detail.value);
    }
  }
  if (product.specs && typeof product.specs === "object") {
    for (const [k, v] of Object.entries(product.specs)) {
      parts.push(k);
      if (Array.isArray(v)) parts.push(...v);
      else if (typeof v === "string") parts.push(v);
    }
  }
  if (Array.isArray(product.variants)) {
    for (const v of product.variants) {
      if (v.label) parts.push(v.label);
      if (v.color) parts.push(v.color);
    }
  }
  if (product.warranty) parts.push(product.warranty);
  return parts.join(" ");
}

export function computeProductTextSimilarity(
  source: Product,
  candidate: Product
): { score: number; sameCategory: boolean; titleOverlap: number } {
  const srcTitle = tokenizeText(source.name);
  const candTitle = tokenizeText(candidate.name);
  const titleOverlap = tokenOverlapScore(srcTitle, candTitle);

  const srcCatRaw = getCategorySubcategoryString(source);
  const candCatRaw = getCategorySubcategoryString(candidate);
  const sameCategory =
    Boolean(source.category && candidate.category) &&
    source.category.trim().toLowerCase() === candidate.category.trim().toLowerCase();
  const catOverlap = sameCategory
    ? 1
    : tokenOverlapScore(tokenizeText(srcCatRaw), tokenizeText(candCatRaw));

  const srcDesc = tokenizeText(source.description || "");
  const candDesc = tokenizeText(candidate.description || "");
  const descOverlap = tokenOverlapScore(srcDesc, candDesc);

  const srcExtra = tokenizeText(getExtraDetailsAndSpecsString(source));
  const candExtra = tokenizeText(getExtraDetailsAndSpecsString(candidate));
  const extraOverlap = tokenOverlapScore(srcExtra, candExtra);

  const srcSku = (source.sku || "").trim().toLowerCase();
  const candSku = (candidate.sku || "").trim().toLowerCase();
  let skuOverlap = 0;
  if (srcSku && candSku) {
    if (srcSku === candSku) skuOverlap = 1;
    else {
      const prefixLen = Math.min(4, srcSku.length, candSku.length);
      if (prefixLen >= 3 && srcSku.slice(0, prefixLen) === candSku.slice(0, prefixLen)) {
        skuOverlap = 0.6;
      }
    }
  }

  // Re-normalize across fields that actually have data on the source product
  const weights: Array<{ score: number; weight: number }> = [
    { score: titleOverlap, weight: 0.5 },
    { score: catOverlap, weight: srcCatRaw ? 0.25 : 0 },
    { score: descOverlap, weight: srcDesc.length > 0 && candDesc.length > 0 ? 0.13 : 0 },
    { score: extraOverlap, weight: srcExtra.length > 0 && candExtra.length > 0 ? 0.07 : 0 },
    { score: skuOverlap, weight: srcSku && candSku ? 0.05 : 0 },
  ];

  const totalWeight = weights.reduce((sum, item) => sum + item.weight, 0) || 1;
  const weightedSum = weights.reduce((sum, item) => sum + item.score * item.weight, 0);

  return {
    score: Math.max(0, Math.min(1, weightedSum / totalWeight)),
    sameCategory,
    titleOverlap,
  };
}

function getReasonLabels(tag: SimilarityMatchTag): string {
  switch (tag) {
    case "Visual + Title Match":
      return "ছবি ও নামের মিল";
    case "Similar Photo":
      return "অনুরূপ ছবি";
    case "Text Match":
      return "টেক্সট মিল";
    case "Keyword Match":
    default:
      return "কীওয়ার্ড মিল";
  }
}

async function computeBestProductVisualScore(
  queryFingerprints: ImageFingerprint[],
  queryUrls: string[],
  candidate: Product
): Promise<number | null> {
  const candUrls = collectProductImageUrls(candidate);
  if (candUrls.length === 0) return null;

  // Identical image URL check
  const queryUrlSet = new Set(queryUrls);
  if (candUrls.some((u) => queryUrlSet.has(u))) {
    return 1.0;
  }

  if (queryFingerprints.length === 0) return null;

  const candFingerprints = (
    await Promise.all(candUrls.map((url) => extractImageFingerprint(url)))
  ).filter((fp): fp is ImageFingerprint => fp !== null);

  if (candFingerprints.length === 0) return null;

  let best = 0;
  for (const qfp of queryFingerprints) {
    for (const cfp of candFingerprints) {
      const sim = compareFingerprints(qfp, cfp);
      if (sim > best) best = sim;
    }
  }
  return best;
}

/**
 * Mode A: Product-triggered Similar Products engine.
 * Combines 60% real Canvas visual vector similarity + 40% Bangla/English keyword/category score.
 * If candidate image fails CORS or is missing, scales text score honestly max ~45% ("Text Match").
 * Always sorted strictly descending (highest % match first).
 */
export async function findSimilarForProduct(
  source: Product,
  allProducts: Product[]
): Promise<RankedSimilarityProduct[]> {
  const candidates = allProducts.filter((p) => p.id !== source.id);
  if (candidates.length === 0) return [];

  const sourceUrls = collectProductImageUrls(source);
  const sourceFingerprints = (
    await Promise.all(sourceUrls.map((u) => extractImageFingerprint(u)))
  ).filter((fp): fp is ImageFingerprint => fp !== null);

  const ranked = await Promise.all(
    candidates.map(async (candidate): Promise<RankedSimilarityProduct> => {
      const visualScore = await computeBestProductVisualScore(
        sourceFingerprints,
        sourceUrls,
        candidate
      );
      const { score: textScore } = computeProductTextSimilarity(source, candidate);

      let matchPercent: number;
      let reasonTag: SimilarityMatchTag;

      if (visualScore === null) {
        // Honest fallback when image is missing or unreadable due to CORS: max 45%
        matchPercent = Math.max(
          0,
          Math.min(45, Math.round(textScore * 45))
        );
        reasonTag = "Text Match";
      } else {
        const candUrls = collectProductImageUrls(candidate);
        const exactSameImage =
          candUrls.some((u) => sourceUrls.includes(u)) || visualScore >= 0.985;

        if (exactSameImage && textScore >= 0.35) {
          matchPercent = Math.min(100, Math.max(98, Math.round(98 + textScore * 2)));
        } else {
          matchPercent = Math.max(
            0,
            Math.min(100, Math.round((visualScore * 0.6 + textScore * 0.4) * 100))
          );
        }

        if (visualScore >= 0.55 && textScore >= 0.35) {
          reasonTag = "Visual + Title Match";
        } else if (visualScore >= 0.55) {
          reasonTag = "Similar Photo";
        } else {
          reasonTag = "Keyword Match";
        }
      }

      return {
        product: candidate,
        matchPercent,
        visualScore,
        textScore,
        reasonTag,
        reasonBn: getReasonLabels(reasonTag),
      };
    })
  );

  return ranked.sort((a, b) => b.matchPercent - a.matchPercent);
}

/**
 * Mode B: Uploaded Photo / Camera Visual Search engine.
 * Ranks catalog primarily by real Canvas visual vectors (100% weight when pixels extracted).
 * Compares against every uploaded image of each candidate product and keeps the highest visual score.
 * Exact same product photo lands at #1 with 98–100% Match.
 * Missing/CORS-failed candidate images receive 0 visual score (never inflated fake percentages).
 */
export async function searchByUploadedImage(
  queryImageSrc: string,
  allProducts: Product[]
): Promise<{
  queryReadable: boolean;
  results: RankedSimilarityProduct[];
}> {
  if (allProducts.length === 0) {
    return { queryReadable: true, results: [] };
  }

  const queryFp = await extractImageFingerprint(queryImageSrc);
  if (!queryFp) {
    return {
      queryReadable: false,
      results: allProducts.map((product) => ({
        product,
        matchPercent: 0,
        visualScore: null,
        textScore: 0,
        reasonTag: "Text Match",
        reasonBn: getReasonLabels("Text Match"),
      })),
    };
  }

  const ranked = await Promise.all(
    allProducts.map(async (candidate): Promise<RankedSimilarityProduct> => {
      const visualScore = await computeBestProductVisualScore(
        [queryFp],
        [queryImageSrc],
        candidate
      );

      if (visualScore === null) {
        return {
          product: candidate,
          matchPercent: 0,
          visualScore: null,
          textScore: 0,
          reasonTag: "Text Match",
          reasonBn: getReasonLabels("Text Match"),
        };
      }

      const matchPercent = Math.max(0, Math.min(100, Math.round(visualScore * 100)));
      const reasonTag: SimilarityMatchTag =
        matchPercent >= 45 ? "Similar Photo" : "Keyword Match";

      return {
        product: candidate,
        matchPercent,
        visualScore,
        textScore: 0,
        reasonTag,
        reasonBn: getReasonLabels(reasonTag),
      };
    })
  );

  ranked.sort((a, b) => b.matchPercent - a.matchPercent);
  return { queryReadable: true, results: ranked };
}
