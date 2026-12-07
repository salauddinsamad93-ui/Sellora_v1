import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

interface CatalogItemPayload {
  id: string;
  name: string;
  category: string;
  specs?: Record<string, string | string[]>;
}

function isConfiguredEnv(val: string | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (
    trimmed.includes("your-project-id") ||
    trimmed.includes("your-supabase") ||
    trimmed.startsWith("MY_")
  ) {
    return false;
  }
  return true;
}

function setNoCacheHeaders(res: express.Response): void {
  res.setHeader(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate"
  );
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.setHeader("Surrogate-Control", "no-store");
}

function getServerSupabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!isConfiguredEnv(url) || !isConfiguredEnv(key)) {
    return null;
  }

  return createClient(url.trim(), key.trim(), {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}

function normalizeHostname(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/^www\./, "");
}

function serverRowMatchesDomain(
  row: Record<string, unknown>,
  hostname: string
): boolean {
  const target = normalizeHostname(hostname);
  if (!target) return false;
  let settingsObj: Record<string, unknown> = {};
  if (typeof row.settings === "string") {
    try {
      settingsObj = JSON.parse(row.settings) as Record<string, unknown>;
    } catch {
      settingsObj = {};
    }
  } else if (row.settings && typeof row.settings === "object") {
    settingsObj = row.settings as Record<string, unknown>;
  }

  const candidates = [
    row.domain,
    row.custom_domain,
    row.subdomain,
    row.store_domain,
    row.website,
    settingsObj?.domain,
    settingsObj?.custom_domain,
  ];

  return candidates.some((candidate) => {
    if (typeof candidate !== "string" || !candidate.trim()) return false;
    const normalized = normalizeHostname(candidate);
    if (!normalized) return false;
    return normalized === target || target.startsWith(`${normalized}.`);
  });
}

const GENERIC_STORE_NAMES = new Set([
  "",
  "online store",
  "my store",
  "my online store",
  "default store",
  "untitled store",
  "new store",
  "store",
  "storefront",
  "demo store",
  "test store",
]);

function getServerStoreId(row: Record<string, unknown>): string {
  const raw = row.id ?? row.store_id;
  return raw !== null && raw !== undefined ? String(raw).trim() : "";
}

function getServerStoreName(row: Record<string, unknown>): string {
  let settingsObj: Record<string, unknown> = {};
  if (typeof row.settings === "string") {
    try {
      settingsObj = JSON.parse(row.settings) as Record<string, unknown>;
    } catch {
      settingsObj = {};
    }
  } else if (row.settings && typeof row.settings === "object") {
    settingsObj = row.settings as Record<string, unknown>;
  }
  const candidates = [
    row.name,
    row.store_name,
    row.shop_name,
    row.business_name,
    row.title,
    settingsObj?.store_name,
    settingsObj?.storeName,
    settingsObj?.name,
  ];
  for (const val of candidates) {
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return "";
}

function isServerPlaceholderStore(row: Record<string, unknown>): boolean {
  return GENERIC_STORE_NAMES.has(getServerStoreName(row).toLowerCase());
}

function getServerFreshnessTimestamp(row: Record<string, unknown>): number {
  const updated =
    typeof row.updated_at === "string" ? Date.parse(row.updated_at) : NaN;
  if (!Number.isNaN(updated)) return updated;
  const created =
    typeof row.created_at === "string" ? Date.parse(row.created_at) : NaN;
  if (!Number.isNaN(created)) return created;
  return 0;
}

async function resolveActiveStoreOnServer(
  supabase: SupabaseClient,
  opts: { storeId?: string; storeSlug?: string; domain?: string }
): Promise<Record<string, unknown> | null> {
  const storeId = (opts.storeId || "").trim();
  const storeSlug = (opts.storeSlug || "").trim();
  const domain = (opts.domain || "").trim();

  if (storeId) {
    const { data } = await supabase
      .from("stores")
      .select("*")
      .eq("id", storeId)
      .limit(1);
    if (Array.isArray(data) && data[0]) {
      return data[0] as Record<string, unknown>;
    }
  }

  if (storeSlug) {
    const bySlug = await supabase
      .from("stores")
      .select("*")
      .ilike("slug", storeSlug)
      .limit(1);
    if (Array.isArray(bySlug.data) && bySlug.data[0]) {
      return bySlug.data[0] as Record<string, unknown>;
    }
    const byName = await supabase
      .from("stores")
      .select("*")
      .ilike("name", storeSlug)
      .limit(1);
    if (Array.isArray(byName.data) && byName.data[0]) {
      return byName.data[0] as Record<string, unknown>;
    }
  }

  let rows: Record<string, unknown>[] = [];
  const byUpdated = await supabase
    .from("stores")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(100);

  if (!byUpdated.error && Array.isArray(byUpdated.data)) {
    rows = byUpdated.data as Record<string, unknown>[];
  } else {
    const byCreated = await supabase
      .from("stores")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (!byCreated.error && Array.isArray(byCreated.data)) {
      rows = byCreated.data as Record<string, unknown>[];
    } else {
      const fallback = await supabase.from("stores").select("*").limit(100);
      if (!fallback.error && Array.isArray(fallback.data)) {
        rows = fallback.data as Record<string, unknown>[];
      }
    }
  }

  if (rows.length === 0) return null;

  if (domain) {
    const domainMatch = rows.find((row) => serverRowMatchesDomain(row, domain));
    if (domainMatch) return domainMatch;
  }

  const namedStores = rows.filter((row) => !isServerPlaceholderStore(row));
  const candidates = namedStores.length > 0 ? namedStores : rows;

  const productCounts = new Map<string, number>();
  try {
    const { data: prodRows } = await supabase
      .from("products")
      .select("store_id")
      .limit(1000);
    if (Array.isArray(prodRows)) {
      for (const p of prodRows as Record<string, unknown>[]) {
        const sid = p?.store_id ? String(p.store_id).trim() : "";
        if (sid) {
          productCounts.set(sid, (productCounts.get(sid) || 0) + 1);
        }
      }
    }
  } catch {
    // ignore product count lookup failures
  }

  const storesWithProducts = candidates.filter(
    (row) => (productCounts.get(getServerStoreId(row)) || 0) > 0
  );
  const pool = storesWithProducts.length > 0 ? storesWithProducts : candidates;

  const sorted = [...pool].sort((a, b) => {
    const tsDiff =
      getServerFreshnessTimestamp(b) - getServerFreshnessTimestamp(a);
    if (tsDiff !== 0) return tsDiff;
    return (
      (productCounts.get(getServerStoreId(b)) || 0) -
      (productCounts.get(getServerStoreId(a)) || 0)
    );
  });

  return sorted[0];
}

function stripMerchantPricing(row: Record<string, unknown>): Record<string, unknown> {
  const sanitized = { ...row };
  delete sanitized.buying_price;
  delete sanitized.min_price;
  return sanitized;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  // Live Supabase Active Store Endpoint (?store_id= -> ?store= -> domain -> latest store)
  app.get("/api/store", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    if (!supabase) {
      res.json({ store: null, connected: false });
      return;
    }

    try {
      const storeId =
        typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";
      const storeSlug =
        typeof req.query.store === "string" ? req.query.store.trim() : "";
      const queryDomain =
        typeof req.query.domain === "string" ? req.query.domain.trim() : "";
      const headerHost =
        (typeof req.headers["x-forwarded-host"] === "string"
          ? req.headers["x-forwarded-host"]
          : req.headers.host) || "";
      const domain = queryDomain || headerHost;

      const store = await resolveActiveStoreOnServer(supabase, {
        storeId,
        storeSlug,
        domain,
      });

      res.json({ store, connected: true });
    } catch {
      res.json({ store: null, connected: true });
    }
  });

  // Live Supabase Products Endpoint filtered by store_id, ordered by created_at DESC (ZERO mock/fallback)
  app.get("/api/products", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    if (!supabase) {
      res.json({ products: [], connected: false });
      return;
    }

    try {
      let storeId =
        typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";

      if (!storeId) {
        const storeSlug =
          typeof req.query.store === "string" ? req.query.store.trim() : "";
        const domain =
          (typeof req.query.domain === "string" ? req.query.domain.trim() : "") ||
          (typeof req.headers["x-forwarded-host"] === "string"
            ? req.headers["x-forwarded-host"]
            : req.headers.host) ||
          "";
        const activeStore = await resolveActiveStoreOnServer(supabase, {
          storeSlug,
          domain,
        });
        storeId =
          activeStore && typeof activeStore.id === "string"
            ? activeStore.id
            : activeStore && activeStore.id !== undefined
            ? String(activeStore.id)
            : "";
      }

      if (!storeId) {
        res.json({ products: [], connected: true });
        return;
      }

      let rows: Record<string, unknown>[] = [];
      const ordered = await supabase
        .from("products")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });

      if (!ordered.error && Array.isArray(ordered.data)) {
        rows = ordered.data as Record<string, unknown>[];
      } else {
        const fallback = await supabase
          .from("products")
          .select("*")
          .eq("store_id", storeId);
        if (!fallback.error && Array.isArray(fallback.data)) {
          rows = fallback.data as Record<string, unknown>[];
        }
      }

      const safeProducts = rows
        .filter((row) => {
          if (!row) return false;
          if (row.is_active === false || row.active === false) return false;
          if (typeof row.status === "string") {
            const st = row.status.trim().toLowerCase();
            if (st === "archived" || st === "inactive" || st === "draft" || st === "deleted") {
              return false;
            }
          }
          return true;
        })
        .map((row) => stripMerchantPricing(row));

      res.json({ products: safeProducts, connected: true });
    } catch {
      res.json({ products: [], connected: true });
    }
  });

  // Live Supabase Banners Endpoint filtered by store_id (ZERO hardcoded banners)
  app.get("/api/banners", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    if (!supabase) {
      res.json({ banners: [], connected: false });
      return;
    }

    try {
      const storeId =
        typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";
      if (!storeId) {
        res.json({ banners: [], connected: true });
        return;
      }

      const ordered = await supabase
        .from("banners")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });

      let data = ordered.data;
      if (ordered.error || !Array.isArray(data)) {
        const fallback = await supabase
          .from("banners")
          .select("*")
          .eq("store_id", storeId);
        if (fallback.error || !Array.isArray(fallback.data)) {
          res.json({ banners: [], connected: true });
          return;
        }
        data = fallback.data;
      }

      const activeBanners = data.filter((row) => row && row.is_active !== false);
      res.json({ banners: activeBanners, connected: true });
    } catch {
      res.json({ banners: [], connected: true });
    }
  });

  // Live Supabase Orders Endpoints (Strictly ZERO demo/mock orders)
  app.get("/api/orders", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    const customerId =
      typeof req.query.customer_id === "string"
        ? req.query.customer_id.trim()
        : "";
    if (!supabase || !customerId) {
      res.json({ orders: [], connected: Boolean(supabase) });
      return;
    }

    try {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false });
      if (error || !Array.isArray(data)) {
        res.json({ orders: [], connected: false });
        return;
      }
      res.json({ orders: data, connected: true });
    } catch {
      res.json({ orders: [], connected: false });
    }
  });

  app.post("/api/orders", async (req, res) => {
    const supabase = getServerSupabase();
    if (!supabase) {
      res.status(200).json({ ok: false, connected: false });
      return;
    }
    const order = req.body;
    if (!order || typeof order !== "object" || typeof order.order_id !== "string") {
      res.status(400).json({ error: "Invalid order payload." });
      return;
    }
    try {
      const { error } = await supabase.from("orders").insert([order]);
      res.json({ ok: !error, connected: true });
    } catch {
      res.json({ ok: false, connected: true });
    }
  });

  app.patch("/api/orders/:orderId", async (req, res) => {
    const supabase = getServerSupabase();
    const { orderId } = req.params;
    if (!supabase || !orderId) {
      res.status(200).json({ ok: false, connected: false });
      return;
    }
    const updates: Record<string, unknown> = {};
    if (typeof req.body?.status === "string") {
      updates.status = req.body.status;
    }
    if (typeof req.body?.cancelled_at === "string") {
      updates.cancelled_at = req.body.cancelled_at;
    }
    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "No valid order updates provided." });
      return;
    }
    try {
      const { error } = await supabase
        .from("orders")
        .update(updates)
        .eq("order_id", orderId);
      res.json({ ok: !error, connected: true });
    } catch {
      res.json({ ok: false, connected: true });
    }
  });

  app.delete("/api/orders", async (req, res) => {
    const supabase = getServerSupabase();
    const orderIds = Array.isArray(req.body?.orderIds)
      ? req.body.orderIds.filter((id: unknown): id is string => typeof id === "string")
      : [];
    if (!supabase || orderIds.length === 0) {
      res.status(200).json({ ok: false, connected: Boolean(supabase) });
      return;
    }
    try {
      const { error } = await supabase
        .from("orders")
        .delete()
        .in("order_id", orderIds);
      res.json({ ok: !error, connected: true });
    } catch {
      res.json({ ok: false, connected: true });
    }
  });

  // Server-side Honest Visual Image Search endpoint using Gemini Vision
  app.post("/api/image-search", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        res.status(503).json({
          error: "Visual search AI key not configured.",
        });
        return;
      }

      const { imageBase64, mimeType, catalog } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        catalog?: CatalogItemPayload[];
      };

      if (!imageBase64 || !Array.isArray(catalog) || catalog.length === 0) {
        res.status(400).json({ error: "Invalid image or catalog payload." });
        return;
      }

      const safeMime =
        typeof mimeType === "string" && mimeType.startsWith("image/")
          ? mimeType
          : "image/jpeg";

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const catalogSummary = catalog
        .map(
          (item) =>
            `- ID: ${item.id} | Name: ${item.name} | Category: ${item.category}`
        )
        .join("\n");

      const prompt = `You are a forgiving, honest visual product-matching engine for an e-commerce storefront.
The uploaded image may be cropped, slightly blurry, taken in dim lighting, a partial product view, or a mobile screenshot.

Examine the uploaded image carefully and compare what you see against the store's actual catalog below:

${catalogSummary}

RULES:
1. "detectedItem": Short, clear name of the main object visible in the photo.
2. "hasExactMatch": Set to TRUE if the store sells that exact type of product—even if the photo is cropped, blurry, or a different angle/color. Set to FALSE if the object is NOT sold in this catalog. Never fabricate an exact match.
3. "exactMatchIds": Array of catalog IDs that genuinely match the product type shown. MUST be [] when hasExactMatch is false.
4. "relatedProductIds": Provide up to 6 catalog IDs ranked by visual, color, material, or category similarity (do not repeat IDs already in exactMatchIds).`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: imageBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedItem: {
                type: Type.STRING,
                description: "Short name of the main item detected in the image.",
              },
              hasExactMatch: {
                type: Type.BOOLEAN,
                description:
                  "True if the store catalog carries this product type (forgiving of crops/blur).",
              },
              exactMatchIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Matching catalog product IDs (empty if no exact match).",
              },
              relatedProductIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  "Up to 6 visually similar or related catalog product IDs ranked by similarity.",
              },
            },
            required: [
              "detectedItem",
              "hasExactMatch",
              "exactMatchIds",
              "relatedProductIds",
            ],
          },
        },
      });

      const rawText = (response.text ?? "{}")
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();

      const parsed = JSON.parse(rawText) as {
        detectedItem?: string;
        hasExactMatch?: boolean;
        exactMatchIds?: string[];
        relatedProductIds?: string[];
      };

      const validIds = new Set(catalog.map((c) => c.id));
      const exactMatchIds = (parsed.exactMatchIds || []).filter((id) =>
        validIds.has(id)
      );
      const exactSet = new Set(exactMatchIds);
      const relatedProductIds = (parsed.relatedProductIds || [])
        .filter((id) => validIds.has(id) && !exactSet.has(id))
        .slice(0, 6);

      const hasExactMatch =
        Boolean(parsed.hasExactMatch) && exactMatchIds.length > 0;

      res.json({
        detectedItem: parsed.detectedItem || "Uploaded Photo",
        hasExactMatch,
        exactMatchIds: hasExactMatch ? exactMatchIds : [],
        relatedProductIds,
      });
    } catch (err) {
      console.error("Image search API error:", err);
      res.status(502).json({
        error: "Visual search service unavailable.",
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
