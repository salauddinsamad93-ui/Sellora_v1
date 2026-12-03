import { CategoryId, Product } from "../types/store";

export interface VisualFeatures {
  /** 10 normalized tone buckets: [red, orange, yellow, green, teal, blue, navy, white, grey, dark] */
  colorHistogram: number[];
  brightness: number;
  contrast: number;
  saturationMean: number;
  edgeDensity: number;
  aspectRatio: number;
  dominantTone: string;
}

export interface RankedVisualProduct {
  product: Product;
  score: number;
}

export interface ClientImageAnalysis {
  detectedItem: string;
  hasExactMatch: boolean;
  exactMatches: RankedVisualProduct[];
  similarProducts: RankedVisualProduct[];
  allRankedProducts: RankedVisualProduct[];
  features: VisualFeatures;
}

export interface SimilarProductMatch {
  product: Product;
  score: number;
  reasonEn: string;
  reasonBn: string;
}

const TONE_LABELS = [
  "Red / Maroon",
  "Orange / Warm",
  "Yellow / Sand",
  "Olive / Green",
  "Teal / Mint",
  "Sky / Light Blue",
  "Navy / Indigo",
  "White / Light",
  "Silver / Grey",
  "Black / Charcoal",
] as const;

// Map visual keys & color words to 10-bucket tone indices
const COLOR_TO_BUCKETS: Record<string, number[]> = {
  red: [0],
  maroon: [0],
  rose: [0],
  orange: [1],
  amber: [1, 2],
  gold: [2],
  yellow: [2],
  beige: [2, 7],
  sand: [2, 7],
  olive: [3],
  green: [3],
  sage: [3, 8],
  teal: [4],
  cyan: [4, 5],
  mint: [4],
  sky: [5],
  blue: [5, 6],
  navy: [6],
  indigo: [6],
  white: [7],
  pearl: [7],
  frost: [7],
  "off-white": [7, 2],
  silver: [8],
  steel: [8],
  titanium: [8],
  grey: [8],
  gray: [8],
  graphite: [8, 9],
  charcoal: [9, 8],
  obsidian: [9],
  black: [9],
};

// Cross-category affinity for forgiving visual & functional similarity
const CATEGORY_AFFINITY: Record<CategoryId, CategoryId[]> = {
  "Home Appliances": ["Kitchen Appliances", "Study & Stationery", "Health & Body Care"],
  "Kitchen Appliances": ["Home Appliances", "Health & Body Care"],
  Fashion: ["Study & Stationery", "Health & Body Care"],
  "Health & Body Care": ["Home Appliances", "Kitchen Appliances", "Fashion"],
  "Study & Stationery": ["Kids Toys & Appliances", "Home Appliances", "Fashion"],
  "Kids Toys & Appliances": ["Study & Stationery", "Home Appliances"],
};

// Known external non-catalog items so filename hints stay honest
const NON_CATALOG_KEYWORDS = [
  "earbud",
  "airpod",
  "headphone",
  "headset",
  "iphone",
  "smartphone",
  "phone",
  "mobile",
  "laptop",
  "macbook",
  "watch",
  "smartwatch",
  "shoe",
  "sneaker",
  "boot",
  "sandal",
  "car",
  "bike",
  "camera",
  "perfume",
  "sunglass",
  "wallet",
  "sofa",
  "chair",
  "bed",
  "tv",
  "television",
  "fridge",
  "refrigerator",
];

// Known catalog keyword groups for filename-assisted matching
const CATALOG_KEYWORD_GROUPS: {
  label: string;
  category: CategoryId;
  keywords: string[];
  matcher: (p: Product) => boolean;
}[] = [
  {
    label: "Rechargeable Fan",
    category: "Home Appliances",
    keywords: ["fan", "charger fan", "table fan", "desk fan", "mini fan", "cooling"],
    matcher: (p) => p.name.toLowerCase().includes("fan"),
  },
  {
    label: "Cotton Shirt / Apparel",
    category: "Fashion",
    keywords: ["shirt", "polo", "panjabi", "cotton", "linen", "oxford", "collar", "kurta"],
    matcher: (p) => p.category === "Fashion",
  },
  {
    label: "Mixer Grinder / Blender",
    category: "Kitchen Appliances",
    keywords: ["mixer", "grinder", "blender", "spice", "jar"],
    matcher: (p) => p.id === "prod-kit-01" || p.name.toLowerCase().includes("mixer"),
  },
  {
    label: "Electric Kettle",
    category: "Kitchen Appliances",
    keywords: ["kettle", "boiler", "jug"],
    matcher: (p) => p.name.toLowerCase().includes("kettle"),
  },
  {
    label: "Rice Cooker",
    category: "Kitchen Appliances",
    keywords: ["rice", "cooker"],
    matcher: (p) => p.name.toLowerCase().includes("rice cooker"),
  },
  {
    label: "Induction / Infrared Cooker",
    category: "Kitchen Appliances",
    keywords: ["induction", "infrared", "stove", "burner"],
    matcher: (p) =>
      p.name.toLowerCase().includes("induction") ||
      p.name.toLowerCase().includes("infrared"),
  },
  {
    label: "Hair & Beard Trimmer",
    category: "Health & Body Care",
    keywords: ["trimmer", "shaver", "clipper", "beard", "grooming"],
    matcher: (p) => p.name.toLowerCase().includes("trimmer"),
  },
  {
    label: "LED Study Lamp",
    category: "Study & Stationery",
    keywords: ["lamp", "light", "study lamp", "desk lamp"],
    matcher: (p) => p.name.toLowerCase().includes("lamp"),
  },
  {
    label: "Voltage Stabilizer",
    category: "Home Appliances",
    keywords: ["stabilizer", "voltage", "ups", "ips"],
    matcher: (p) => p.name.toLowerCase().includes("stabilizer"),
  },
  {
    label: "Steam / Dry Iron",
    category: "Home Appliances",
    keywords: ["iron", "press", "steam"],
    matcher: (p) => p.name.toLowerCase().includes("iron"),
  },
  {
    label: "Blood Pressure Monitor",
    category: "Health & Body Care",
    keywords: ["bp", "blood pressure", "monitor", "sphygmomanometer"],
    matcher: (p) => p.name.toLowerCase().includes("blood pressure"),
  },
  {
    label: "Digital Weight Scale",
    category: "Health & Body Care",
    keywords: ["scale", "weight", "weighing"],
    matcher: (p) => p.name.toLowerCase().includes("scale"),
  },
  {
    label: "Massage Gun",
    category: "Health & Body Care",
    keywords: ["massage", "massager"],
    matcher: (p) => p.name.toLowerCase().includes("massage"),
  },
  {
    label: "Kids Writing Tablet / Toy",
    category: "Kids Toys & Appliances",
    keywords: ["tablet", "lcd", "drawing", "pad", "toy", "blocks", "tent", "rc car"],
    matcher: (p) => p.category === "Kids Toys & Appliances",
  },
  {
    label: "Backpack / Stationery",
    category: "Study & Stationery",
    keywords: ["backpack", "bag", "calculator", "notebook", "diary", "stationery"],
    matcher: (p) => p.category === "Study & Stationery",
  },
];

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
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

function pixelToBucket(r: number, g: number, b: number): number {
  const [h, s, l] = rgbToHsl(r, g, b);
  if (l > 0.84 && s < 0.25) return 7; // white / light
  if (l < 0.2) return 9; // black / dark charcoal
  if (s < 0.16) return 8; // silver / grey
  if (h >= 340 || h < 15) return 0; // red / maroon
  if (h >= 15 && h < 42) return 1; // orange / warm
  if (h >= 42 && h < 72) return 2; // yellow / sand
  if (h >= 72 && h < 155) return 3; // olive / green
  if (h >= 155 && h < 195) return 4; // teal / mint
  if (h >= 195 && h < 235) return l < 0.36 ? 6 : 5; // sky vs navy
  if (h >= 235 && h < 285) return 6; // navy / indigo
  return 0;
}

/**
 * Extracts color histogram, brightness, contrast, saturation, edge texture density,
 * and aspect ratio from any image data URL via HTML5 Canvas.
 */
export function extractImageVisualFeatures(
  dataUrl: string
): Promise<VisualFeatures> {
  return new Promise((resolve) => {
    const fallback: VisualFeatures = {
      colorHistogram: [0.05, 0.1, 0.05, 0.05, 0.05, 0.1, 0.1, 0.2, 0.15, 0.15],
      brightness: 0.55,
      contrast: 0.25,
      saturationMean: 0.3,
      edgeDensity: 0.22,
      aspectRatio: 1,
      dominantTone: "Neutral / Balanced",
    };

    if (typeof document === "undefined" || !dataUrl) {
      resolve(fallback);
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => resolve(fallback);
    img.onload = () => {
      try {
        const size = 36;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(fallback);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size).data;

        const hist = new Array<number>(10).fill(0);
        const lumGrid = new Float32Array(size * size);
        let lumSum = 0;
        let satSum = 0;

        for (let i = 0; i < size * size; i++) {
          const idx = i * 4;
          const r = imageData[idx];
          const g = imageData[idx + 1];
          const b = imageData[idx + 2];

          const x = i % size;
          const y = Math.floor(i / size);
          const distFromCenter =
            Math.hypot(x - size / 2, y - size / 2) / (size * 0.75);
          const weight = distFromCenter < 0.65 ? 1.55 : 0.85;

          const [, s] = rgbToHsl(r, g, b);
          satSum += s;

          const bucket = pixelToBucket(r, g, b);
          hist[bucket] += weight;

          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          lumGrid[i] = lum;
          lumSum += lum;
        }

        const totalWeight = hist.reduce((s, v) => s + v, 0) || 1;
        const normalizedHist = hist.map((v) => v / totalWeight);

        const brightness = lumSum / (size * size);
        const saturationMean = satSum / (size * size);
        let varianceSum = 0;
        let edgeSum = 0;

        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const idx = y * size + x;
            const d = lumGrid[idx] - brightness;
            varianceSum += d * d;
            if (x < size - 1 && y < size - 1) {
              const gx = Math.abs(lumGrid[idx + 1] - lumGrid[idx]);
              const gy = Math.abs(lumGrid[idx + size] - lumGrid[idx]);
              edgeSum += gx + gy;
            }
          }
        }

        const contrast = Math.min(1, Math.sqrt(varianceSum / (size * size)) * 2);
        const edgeDensity = Math.min(1, (edgeSum / ((size - 1) * (size - 1))) * 3);
        const aspectRatio =
          img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;

        let bestBucket = 7;
        let bestVal = -1;
        for (let b = 0; b < 10; b++) {
          const adjusted = b === 7 ? normalizedHist[b] * 0.65 : normalizedHist[b];
          if (adjusted > bestVal) {
            bestVal = adjusted;
            bestBucket = b;
          }
        }

        resolve({
          colorHistogram: normalizedHist,
          brightness,
          contrast,
          saturationMean,
          edgeDensity,
          aspectRatio,
          dominantTone: TONE_LABELS[bestBucket] || "Balanced Tone",
        });
      } catch {
        resolve(fallback);
      }
    };
    img.src = dataUrl;
  });
}

/**
 * Builds a deterministic 10-bucket visual color profile for any catalog product.
 */
export function getProductColorVector(product: Product): number[] {
  const vec = new Array<number>(10).fill(0.02);
  const textPool = [
    product.name,
    product.visualKey || "",
    product.category,
    ...product.variants.map((v) => `${v.label} ${v.color || ""}`),
    ...Object.values(product.specs || {}).flatMap((v) =>
      Array.isArray(v) ? v : [v]
    ),
  ]
    .join(" ")
    .toLowerCase();

  let colorHits = 0;
  for (const [colorWord, buckets] of Object.entries(COLOR_TO_BUCKETS)) {
    if (textPool.includes(colorWord)) {
      colorHits++;
      buckets.forEach((b) => {
        vec[b] += 0.36 / buckets.length;
      });
    }
  }

  if (colorHits === 0) {
    if (product.category === "Home Appliances") {
      vec[7] += 0.28;
      vec[8] += 0.24;
      vec[9] += 0.18;
      vec[1] += 0.08;
    } else if (product.category === "Kitchen Appliances") {
      vec[9] += 0.3;
      vec[8] += 0.26;
      vec[1] += 0.1;
    } else if (product.category === "Fashion") {
      vec[7] += 0.22;
      vec[5] += 0.2;
      vec[6] += 0.18;
    } else if (product.category === "Health & Body Care") {
      vec[7] += 0.26;
      vec[9] += 0.22;
      vec[4] += 0.15;
    } else if (product.category === "Study & Stationery") {
      vec[9] += 0.25;
      vec[6] += 0.18;
      vec[7] += 0.2;
    } else if (product.category === "Kids Toys & Appliances") {
      vec[1] += 0.24;
      vec[5] += 0.24;
      vec[2] += 0.18;
    }
  }

  const sum = vec.reduce((s, v) => s + v, 0) || 1;
  return vec.map((v) => v / sum);
}

function getProductVisualPriors(product: Product): {
  brightness: number;
  saturation: number;
  edgeDensity: number;
} {
  const vec = getProductColorVector(product);
  const darkMass = vec[9] + vec[6] * 0.65;
  const brightMass = vec[7] + vec[2] * 0.55 + vec[5] * 0.45;
  const chromaMass = vec[0] + vec[1] + vec[2] + vec[3] + vec[4] + vec[5] + vec[6];

  const brightness = Math.min(0.9, Math.max(0.18, 0.5 + (brightMass - darkMass) * 0.55));
  const saturation = Math.min(0.85, Math.max(0.1, chromaMass * 0.85));

  let edgeDensity = 0.25;
  if (product.category === "Fashion") edgeDensity = 0.22;
  else if (product.category === "Kids Toys & Appliances") edgeDensity = 0.38;
  else if (product.category === "Home Appliances") edgeDensity = 0.3;
  else if (product.category === "Kitchen Appliances") edgeDensity = 0.28;
  else if (product.category === "Study & Stationery") edgeDensity = 0.32;
  else if (product.category === "Health & Body Care") edgeDensity = 0.24;

  return { brightness, saturation, edgeDensity };
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

function histogramIntersection(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    sum += Math.min(a[i], b[i]);
  }
  return Math.min(1, sum);
}

function extractProductTokens(product: Product): Set<string> {
  const stopWords = new Set([
    "with",
    "for",
    "and",
    "the",
    "from",
    "inch",
    "all",
    "our",
    "your",
    "fit",
    "set",
    "pro",
  ]);
  const raw = [
    product.name,
    product.category,
    product.description,
    ...product.variants.map((v) => `${v.label} ${v.color || ""}`),
    ...Object.entries(product.specs || {}).flatMap(([k, v]) =>
      Array.isArray(v) ? [k, ...v] : [k, v]
    ),
  ]
    .join(" ")
    .toLowerCase();

  return new Set(
    raw
      .split(/[^a-z0-9]+/)
      .filter((tok) => tok.length >= 3 && !stopWords.has(tok))
  );
}

/**
 * Computes a pure Canvas visual similarity ratio in [0..1] combining color histogram,
 * histogram intersection, luminance, saturation, and texture/edge density.
 */
export function computeVisualAffinity(
  features: VisualFeatures,
  product: Product
): number {
  const prodVec = getProductColorVector(product);
  const colorCos = cosineSimilarity(features.colorHistogram, prodVec);
  const colorInt = histogramIntersection(features.colorHistogram, prodVec);
  const priors = getProductVisualPriors(product);

  const lumSim = 1 - Math.min(1, Math.abs(features.brightness - priors.brightness));
  const satSim = 1 - Math.min(1, Math.abs(features.saturationMean - priors.saturation));
  const texSim = 1 - Math.min(1, Math.abs(features.edgeDensity - priors.edgeDensity) * 1.4);

  return Math.min(
    1,
    Math.max(
      0,
      colorCos * 0.44 +
        colorInt * 0.24 +
        lumSim * 0.14 +
        satSim * 0.1 +
        texSim * 0.08
    )
  );
}

/**
 * Merges semantic/AI match signals (exact IDs, related IDs, detected label)
 * with HTML5 Canvas visual features to produce a strictly descending percentage
 * ranking across the entire catalog (e.g., 95% -> 84% -> 69% -> 51% -> 34%).
 */
export function rankCatalogByVisualPercentage({
  products,
  features,
  detectedLabel,
  exactMatchIds = [],
  relatedMatchIds = [],
  isNonCatalog = false,
}: {
  products: Product[];
  features: VisualFeatures;
  detectedLabel: string;
  exactMatchIds?: string[];
  relatedMatchIds?: string[];
  isNonCatalog?: boolean;
}): {
  exactMatches: RankedVisualProduct[];
  similarProducts: RankedVisualProduct[];
  allRankedProducts: RankedVisualProduct[];
} {
  const exactSet = new Set(exactMatchIds);
  const relatedRankMap = new Map<string, number>();
  relatedMatchIds.forEach((id, idx) => {
    if (!exactSet.has(id)) relatedRankMap.set(id, idx);
  });

  const labelTokens = detectedLabel
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 3);

  // Infer primary category from exact or related matches for smooth category falloff
  const primaryCategories = new Set<CategoryId>();
  products.forEach((p) => {
    if (exactSet.has(p.id) || relatedRankMap.has(p.id)) {
      primaryCategories.add(p.category);
    }
  });
  const affinityCategories = new Set<CategoryId>();
  primaryCategories.forEach((cat) => {
    (CATEGORY_AFFINITY[cat] || []).forEach((ac) => affinityCategories.add(ac));
  });

  const exactList: RankedVisualProduct[] = [];
  const similarList: RankedVisualProduct[] = [];

  products.forEach((product) => {
    const visualAff = computeVisualAffinity(features, product);

    // Keyword / token overlap signal
    let tokenRatio = 0;
    if (labelTokens.length > 0) {
      const pTokens = extractProductTokens(product);
      let hits = 0;
      for (const lt of labelTokens) {
        for (const pt of pTokens) {
          if (pt === lt || pt.includes(lt) || lt.includes(pt)) {
            hits++;
            break;
          }
        }
      }
      tokenRatio = Math.min(1, hits / Math.max(1, labelTokens.length));
    }

    // Subtle deterministic tie-breaker per product so scores look natural & well-spaced
    const ratingTie = (product.rating - 4.4) * 3.5;

    if (exactSet.has(product.id) && !isNonCatalog) {
      // Exact matches sit cleanly at the top: 86% – 96%
      const exactIdx = exactMatchIds.indexOf(product.id);
      const orderFactor = Math.max(0, 4 - exactIdx * 1.4);
      const rawPct = 85 + visualAff * 7.5 + tokenRatio * 3 + orderFactor + ratingTie * 0.4;
      const score = Math.min(97, Math.max(85, Math.round(rawPct)));
      exactList.push({ product, score });
      return;
    }

    // Non-exact products: combine visual affinity + semantic/category proximity
    const hasExactTier = exactMatchIds.length > 0 && !isNonCatalog;
    let score: number;

    if (relatedRankMap.has(product.id)) {
      const rankIdx = relatedRankMap.get(product.id) ?? 0;
      const rankBonus = Math.max(0, 14 - rankIdx * 2.5);
      const rawPct =
        54 + visualAff * 22 + tokenRatio * 8 + rankBonus + ratingTie * 0.5;
      const maxCap = hasExactTier ? 83 : isNonCatalog ? 78 : 84;
      score = Math.min(maxCap, Math.max(52, Math.round(rawPct)));
    } else if (primaryCategories.has(product.category)) {
      const rawPct = 44 + visualAff * 26 + tokenRatio * 10 + ratingTie * 0.6;
      const maxCap = hasExactTier ? 79 : 76;
      score = Math.min(maxCap, Math.max(42, Math.round(rawPct)));
    } else if (affinityCategories.has(product.category)) {
      const rawPct = 30 + visualAff * 30 + tokenRatio * 8 + ratingTie * 0.5;
      score = Math.min(68, Math.max(32, Math.round(rawPct)));
    } else {
      // Pure visual similarity spread (color histogram + luminance + saturation + texture)
      const rawPct = 20 + visualAff * 56 + tokenRatio * 16 + ratingTie * 0.6;
      const maxCap = isNonCatalog ? 76 : hasExactTier ? 66 : 82;
      score = Math.min(maxCap, Math.max(24, Math.round(rawPct)));
    }

    similarList.push({ product, score });
  });

  // Sort both lists strictly descending (highest % at top -> lowest % at bottom)
  exactList.sort((a, b) => b.score - a.score || b.product.sold_count - a.product.sold_count);
  similarList.sort((a, b) => b.score - a.score || b.product.sold_count - a.product.sold_count);

  // Guarantee strict monotonic boundary between exactMatches and similarProducts
  if (exactList.length > 0 && similarList.length > 0) {
    const lowestExact = exactList[exactList.length - 1].score;
    for (let i = 0; i < similarList.length; i++) {
      if (similarList[i].score >= lowestExact) {
        similarList[i] = {
          ...similarList[i],
          score: Math.max(24, lowestExact - 2 - Math.min(i, 4)),
        };
      }
    }
    similarList.sort((a, b) => b.score - a.score);
  }

  const allRankedProducts = [...exactList, ...similarList].sort(
    (a, b) => b.score - a.score
  );

  return {
    exactMatches: exactList,
    similarProducts: similarList,
    allRankedProducts,
  };
}

/**
 * Forgiving client-side image analysis engine using HTML5 Canvas visual features
 * (color histogram, brightness, saturation, edge texture) + filename/keyword hints.
 * Always computes realistic similarity percentages sorted strictly highest -> lowest.
 */
export async function analyzeImageClientSide(
  dataUrl: string,
  filename: string,
  products: Product[]
): Promise<ClientImageAnalysis> {
  const features = await extractImageVisualFeatures(dataUrl);
  const cleanName = filename
    .replace(/\.[^/.]+$/, "")
    .replace(/[-_]+/g, " ")
    .toLowerCase()
    .trim();

  const matchedNonCatalog = NON_CATALOG_KEYWORDS.find((kw) =>
    cleanName.includes(kw)
  );

  let exactMatchIds: string[] = [];
  let relatedMatchIds: string[] = [];
  let detectedItem = "";

  if (matchedNonCatalog) {
    detectedItem =
      matchedNonCatalog.charAt(0).toUpperCase() + matchedNonCatalog.slice(1);
    exactMatchIds = [];
  } else {
    for (const group of CATALOG_KEYWORD_GROUPS) {
      if (group.keywords.some((kw) => cleanName.includes(kw))) {
        const hits = products.filter(group.matcher);
        if (hits.length > 0) {
          detectedItem = group.label;
          exactMatchIds = hits.slice(0, 6).map((p) => p.id);
          const exactSet = new Set(exactMatchIds);
          relatedMatchIds = products
            .filter((p) => p.category === group.category && !exactSet.has(p.id))
            .slice(0, 6)
            .map((p) => p.id);
          break;
        }
      }
    }
  }

  if (!detectedItem) {
    detectedItem = `${features.dominantTone} Visual Query`;
  }

  const ranked = rankCatalogByVisualPercentage({
    products,
    features,
    detectedLabel: cleanName || detectedItem,
    exactMatchIds,
    relatedMatchIds,
    isNonCatalog: Boolean(matchedNonCatalog),
  });

  return {
    detectedItem,
    hasExactMatch: ranked.exactMatches.length > 0,
    exactMatches: ranked.exactMatches,
    similarProducts: ranked.similarProducts,
    allRankedProducts: ranked.allRankedProducts,
    features,
  };
}

/**
 * Forgiving "Find Similar" recommender for Product Detail Page button and
 * Long-Press gestures on any product card across the storefront.
 */
export function findSimilarProducts(
  source: Product,
  allProducts: Product[],
  limit = 10
): SimilarProductMatch[] {
  const sourceVec = getProductColorVector(source);
  const sourceTokens = extractProductTokens(source);
  const relatedCats = CATEGORY_AFFINITY[source.category] || [];

  return allProducts
    .filter((candidate) => candidate.id !== source.id)
    .map((candidate) => {
      let score = 0;
      let reasonEn = "Visually similar";
      let reasonBn = "দৃশ্যত অনুরূপ";

      const sameCategory = candidate.category === source.category;
      const relatedCategory = relatedCats.includes(candidate.category);
      if (sameCategory) {
        score += 42;
        reasonEn = "Same category & style";
        reasonBn = "একই ক্যাটাগরি ও স্টাইল";
      } else if (relatedCategory) {
        score += 18;
        reasonEn = "Related lifestyle match";
        reasonBn = "সম্পর্কিত ক্যাটাগরি";
      }

      const candVec = getProductColorVector(candidate);
      const colorSim = cosineSimilarity(sourceVec, candVec);
      score += colorSim * 28;
      if (!sameCategory && colorSim > 0.78) {
        reasonEn = "Similar color & finish";
        reasonBn = "অনুরূপ রঙ ও ফিনিশ";
      }

      const candTokens = extractProductTokens(candidate);
      let sharedCount = 0;
      sourceTokens.forEach((tok) => {
        if (candTokens.has(tok)) sharedCount++;
      });
      const tokenScore = Math.min(25, sharedCount * 5.5);
      score += tokenScore;
      if (sharedCount >= 3 && sameCategory) {
        reasonEn = "Close feature & style match";
        reasonBn = "ফিচার ও ডিজাইনে মিল";
      }

      const maxP = Math.max(source.selling_price, candidate.selling_price, 1);
      const minP = Math.min(source.selling_price, candidate.selling_price);
      const priceRatio = minP / maxP;
      score += priceRatio * 10;

      score += candidate.rating * 1.2;

      return {
        product: candidate,
        score: Math.min(98, Math.max(42, Math.round(score))),
        reasonEn,
        reasonBn,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
