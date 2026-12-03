import { CategoryId, Product } from "../types/store";

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "for",
  "with",
  "and",
  "or",
  "of",
  "in",
  "on",
  "to",
  "by",
  "best",
  "price",
  "bd",
  "bangladesh",
]);

/**
 * Bidirectional synonym / domain tag map tailored for Bangladesh multi-category retail.
 * Helps queries like "rechargeable fan", "ac dc fan", "spice blender", "study light",
 * "beard shaver", "formal cotton", or Bangla terms resolve accurately.
 */
const SYNONYM_GROUPS: string[][] = [
  ["fan", "charger", "rechargeable", "cooling", "airflow", "ac", "dc", "ফ্যান", "চার্জার"],
  ["rechargeable", "charger", "battery", "backup", "cordless", "usb", "রিচার্জেবল"],
  ["shirt", "formal", "casual", "oxford", "linen", "polo", "panjabi", "cotton", "collar", "শার্ট", "পাঞ্জাবি"],
  ["mixer", "grinder", "blender", "spice", "masala", "juicer", "মিক্সার", "ব্লেন্ডার"],
  ["kettle", "boiler", "water", "tea", "electric", "কেটলি"],
  ["cooker", "rice", "induction", "infrared", "stove", "kitchen", "কুকার"],
  ["iron", "steam", "dry", "press", "ceramic", "ইস্ত্রি"],
  ["stabilizer", "voltage", "ips", "protector", "fridge"],
  ["trimmer", "shaver", "beard", "hair", "grooming", "titanium", "ট্রিমার"],
  ["bp", "blood", "pressure", "monitor", "health", "medical"],
  ["scale", "weight", "body", "weighing", "digital"],
  ["massage", "massager", "gun", "percussion", "pain"],
  ["lamp", "light", "led", "study", "desk", "reading", "table", "ল্যাম্প", "লাইট"],
  ["backpack", "bag", "laptop", "school", "college", "university", "ব্যাগ"],
  ["calculator", "scientific", "engineering", "exam", "ক্যালকুলেটর"],
  ["notebook", "diary", "khata", "paper", "grid", "ruled", "খাতা"],
  ["tablet", "pad", "lcd", "writing", "drawing", "slate", "ট্যাবলেট"],
  ["car", "rc", "remote", "stunt", "toy", "kids", "খেলনা", "গাড়ি"],
  ["blocks", "lego", "stem", "building", "bricks", "toy", "kids"],
  ["tent", "castle", "playhouse", "kids", "indoor", "toy"],
];

const CURATED_POPULAR_PHRASES: string[] = [
  "rechargeable fan",
  "rechargeable charger fan",
  "rechargeable table fan",
  "rechargeable hair trimmer",
  "rechargeable led study lamp",
  "rechargeable rc stunt car",
  "16 inch charger fan",
  "mini desk charger fan",
  "cotton formal shirt",
  "oxford check shirt",
  "linen mandarin collar shirt",
  "cotton polo shirt",
  "handloom cotton panjabi",
  "mixer grinder 750w",
  "copper motor mixer grinder",
  "electric kettle 1.8l",
  "automatic rice cooker",
  "induction cooker",
  "steam iron",
  "voltage stabilizer",
  "beard trimmer",
  "blood pressure monitor",
  "digital weight scale",
  "mini massage gun",
  "led study lamp",
  "laptop backpack",
  "scientific calculator",
  "hardcover notebook set",
  "kids lcd writing tablet",
  "rc stunt car",
  "kids building blocks",
  "kids play castle tent",
];

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenizeQuery(query: string): string[] {
  const clean = normalizeText(query);
  if (!clean) return [];
  const rawTokens = clean.split(" ").filter(Boolean);
  const meaningful = rawTokens.filter((t) => !STOP_WORDS.has(t));
  return meaningful.length > 0 ? meaningful : rawTokens;
}

function getSynonymsForToken(token: string): string[] {
  const expanded = new Set<string>([token]);
  for (const group of SYNONYM_GROUPS) {
    if (
      group.some(
        (word) =>
          word === token ||
          (token.length >= 3 && (word.startsWith(token) || token.startsWith(word)))
      )
    ) {
      group.forEach((w) => expanded.add(w));
    }
  }
  return Array.from(expanded);
}

function buildProductSearchIndex(product: Product) {
  const titleNorm = normalizeText(product.name);
  const categoryNorm = normalizeText(product.category);
  const descNorm = normalizeText(product.description);
  const specsNorm = normalizeText(
    Object.entries(product.specs || {})
      .map(([k, v]) => `${k} ${Array.isArray(v) ? v.join(" ") : v}`)
      .join(" ")
  );
  const variantsNorm = normalizeText(
    (product.variants || []).map((v) => v.label).join(" ")
  );
  const fullText = `${titleNorm} ${categoryNorm} ${specsNorm} ${variantsNorm} ${descNorm}`;
  const fullTokens = fullText.split(" ").filter(Boolean);

  return {
    titleNorm,
    categoryNorm,
    descNorm,
    specsNorm,
    variantsNorm,
    fullText,
    fullTokens,
  };
}

function tokenMatchesText(
  token: string,
  text: string,
  words: string[]
): "exact_word" | "partial_word" | "none" {
  if (words.includes(token)) return "exact_word";
  if (token.length >= 2 && words.some((w) => w.startsWith(token))) {
    return "partial_word";
  }
  if (token.length >= 3 && text.includes(token)) {
    return "partial_word";
  }
  return "none";
}

export interface TokenSearchResult {
  exactMatches: Product[];
  relatedMatches: Product[];
}

/**
 * Intelligent token-based, case-insensitive, partial-word, and synonym-aware search.
 * - Matches multi-word queries like "rechargeable fan" even when words aren't adjacent.
 * - Ranks exact phrase & all-token matches highest.
 * - Places partial-token matches into `relatedMatches` so users always see honest tiers.
 */
export function searchProducts(
  products: Product[],
  query: string,
  selectedCategory: CategoryId | null
): TokenSearchResult {
  const scoped = selectedCategory
    ? products.filter((p) => p.category === selectedCategory)
    : products;

  const cleanQuery = normalizeText(query);
  if (!cleanQuery) {
    return { exactMatches: scoped, relatedMatches: [] };
  }

  const tokens = tokenizeQuery(cleanQuery);
  if (tokens.length === 0) {
    return { exactMatches: scoped, relatedMatches: [] };
  }

  const exactScored: { product: Product; score: number }[] = [];
  const relatedScored: { product: Product; score: number }[] = [];

  for (const product of scoped) {
    const idx = buildProductSearchIndex(product);
    let score = 0;
    let directTokensMatched = 0;
    let synonymTokensMatched = 0;

    // Bonus for full contiguous phrase match
    if (idx.titleNorm.includes(cleanQuery)) {
      score += 80;
    } else if (idx.fullText.includes(cleanQuery)) {
      score += 40;
    }

    const titleWords = idx.titleNorm.split(" ").filter(Boolean);

    for (const token of tokens) {
      const titleHit = tokenMatchesText(token, idx.titleNorm, titleWords);
      const fullHit = tokenMatchesText(token, idx.fullText, idx.fullTokens);

      if (titleHit === "exact_word") {
        score += 35;
        directTokensMatched += 1;
      } else if (titleHit === "partial_word") {
        score += 24;
        directTokensMatched += 1;
      } else if (fullHit === "exact_word") {
        score += 18;
        directTokensMatched += 1;
      } else if (fullHit === "partial_word") {
        score += 12;
        directTokensMatched += 1;
      } else {
        // Check synonym group fallback
        const synonyms = getSynonymsForToken(token).filter((s) => s !== token);
        const synHit = synonyms.some(
          (syn) => tokenMatchesText(syn, idx.fullText, idx.fullTokens) !== "none"
        );
        if (synHit) {
          score += 7;
          synonymTokensMatched += 1;
        }
      }
    }

    const totalCovered = directTokensMatched + synonymTokensMatched;

    if (
      directTokensMatched === tokens.length ||
      (tokens.length >= 2 && directTokensMatched >= tokens.length - 1 && totalCovered === tokens.length && score >= 30)
    ) {
      exactScored.push({ product, score: score + product.sold_count * 0.01 });
    } else if (directTokensMatched > 0 || (tokens.length === 1 && synonymTokensMatched > 0)) {
      relatedScored.push({ product, score: score + product.sold_count * 0.01 });
    }
  }

  exactScored.sort((a, b) => b.score - a.score);
  relatedScored.sort((a, b) => b.score - a.score);

  return {
    exactMatches: exactScored.map((s) => s.product),
    relatedMatches: relatedScored.map((s) => s.product),
  };
}

/**
 * Generates clean Daraz-style vertical text search phrase suggestions
 * (no product cards/prices in dropdown).
 */
export function getSearchSuggestions(
  query: string,
  products: Product[],
  searchHistory: string[] = []
): string[] {
  const clean = normalizeText(query);
  if (!clean) return [];

  const tokens = tokenizeQuery(clean);
  const candidates = new Map<string, number>();

  const addCandidate = (phrase: string, baseWeight: number) => {
    const norm = normalizeText(phrase);
    if (!norm || norm.length < 2) return;

    let score = 0;
    if (norm.startsWith(clean)) {
      score = baseWeight + 50;
    } else if (norm.includes(clean)) {
      score = baseWeight + 35;
    } else {
      const words = norm.split(" ");
      let hits = 0;
      for (const t of tokens) {
        if (words.some((w) => w.startsWith(t)) || norm.includes(t)) {
          hits += 1;
        }
      }
      if (hits === tokens.length) {
        score = baseWeight + 25;
      } else if (hits > 0) {
        score = baseWeight + hits * 8;
      }
    }

    if (score > 0) {
      const display = phrase.trim().toLowerCase();
      const prev = candidates.get(display) ?? 0;
      if (score > prev) {
        candidates.set(display, score);
      }
    }
  };

  // 1. User's past search history (subtle boost)
  searchHistory.forEach((term, idx) => {
    addCandidate(term, 30 - Math.min(15, idx * 2));
  });

  // 2. Curated natural search phrases
  CURATED_POPULAR_PHRASES.forEach((phrase) => {
    addCandidate(phrase, 24);
  });

  // 3. Dynamic keyword phrases synthesized from actual catalog products
  products.forEach((p) => {
    // Simplified natural phrase from product name
    const cleanName = p.name
      .replace(/\([^)]*\)/g, "")
      .replace(/\b\d+[- ]?(inch|w|l|va|mah|gsm|kg|piece|function)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    addCandidate(cleanName, 18);
    addCandidate(p.category, 14);
  });

  return Array.from(candidates.entries())
    .sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)
    .map(([phrase]) => phrase)
    .slice(0, 7);
}
