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

function getServerStoreId(row: Record<string, unknown>): string {
  const raw = row.id ?? row.store_id;
  return raw !== null && raw !== undefined ? String(raw).trim() : "";
}

function getAllServerStoreNames(row: Record<string, unknown>): string[] {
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
    row.slug,
    row.store_slug,
    settingsObj?.name,
    settingsObj?.store_name,
    settingsObj?.storeName,
    settingsObj?.shop_name,
    settingsObj?.title,
  ];
  return candidates
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim());
}

function getServerRowTimestamp(row: Record<string, unknown>): number {
  const created =
    typeof row.created_at === "string" ? Date.parse(row.created_at) : NaN;
  if (!Number.isNaN(created)) return created;
  const updated =
    typeof row.updated_at === "string" ? Date.parse(row.updated_at) : NaN;
  if (!Number.isNaN(updated)) return updated;
  return 0;
}

function sortServerRowsNewestFirst(
  rows: Record<string, unknown>[]
): Record<string, unknown>[] {
  return rows
    .map((row, idx) => ({ row, idx, ts: getServerRowTimestamp(row) }))
    .sort((a, b) => {
      if (b.ts !== a.ts) return b.ts - a.ts;
      return b.idx - a.idx;
    })
    .map((item) => item.row);
}

function isServerProductActive(row: Record<string, unknown>): boolean {
  if (!row) return false;
  if (row.is_active === false || row.active === false) return false;
  if (typeof row.status === "string") {
    const st = row.status.trim().toLowerCase();
    if (
      st === "archived" ||
      st === "inactive" ||
      st === "draft" ||
      st === "deleted"
    ) {
      return false;
    }
  }
  return true;
}

function resolveStoreAndProductsOnServer(
  storeRows: Record<string, unknown>[],
  productRows: Record<string, unknown>[],
  opts: { storeId?: string; storeSlug?: string }
): {
  store: Record<string, unknown> | null;
  storeId: string;
  products: Record<string, unknown>[];
} {
  const urlStoreId = (opts.storeId || "").trim();
  const urlStoreSlug = (opts.storeSlug || "").trim().toLowerCase();

  let resolvedStoreRow: Record<string, unknown> | null = null;
  let resolvedStoreId = "";

  // 1. Check ?store_id= or ?store=
  if (urlStoreId) {
    resolvedStoreRow =
      storeRows.find((row) => getServerStoreId(row) === urlStoreId) || null;
    resolvedStoreId = resolvedStoreRow
      ? getServerStoreId(resolvedStoreRow)
      : urlStoreId;
  } else if (urlStoreSlug) {
    resolvedStoreRow =
      storeRows.find((row) =>
        getAllServerStoreNames(row).some(
          (candidate) => candidate.toLowerCase() === urlStoreSlug
        )
      ) ||
      storeRows.find((row) =>
        getAllServerStoreNames(row).some((candidate) =>
          candidate.toLowerCase().includes(urlStoreSlug)
        )
      ) ||
      null;
    if (resolvedStoreRow) {
      resolvedStoreId = getServerStoreId(resolvedStoreRow);
    }
  }

  // 2. Match "Deshbajar" (case-insensitive) in stores, or pick the last row in stores
  if (!resolvedStoreRow && !resolvedStoreId && storeRows.length > 0) {
    const deshbajarMatch =
      storeRows.find((row) =>
        getAllServerStoreNames(row).some(
          (candidate) => candidate.toLowerCase() === "deshbajar"
        )
      ) ||
      storeRows.find((row) =>
        getAllServerStoreNames(row).some((candidate) =>
          candidate.toLowerCase().includes("deshbajar")
        )
      );

    resolvedStoreRow = deshbajarMatch || storeRows[storeRows.length - 1];
    resolvedStoreId = getServerStoreId(resolvedStoreRow);
  }

  const newestFirstProducts = sortServerRowsNewestFirst(productRows);

  // 3. Fallback: if stores is empty or fails, take store_id from most recent row in products
  if (!resolvedStoreId && newestFirstProducts.length > 0) {
    const rowWithStoreId = newestFirstProducts.find(
      (p) =>
        p?.store_id !== null &&
        p?.store_id !== undefined &&
        String(p.store_id).trim().length > 0
    );
    if (rowWithStoreId) {
      resolvedStoreId = String(rowWithStoreId.store_id).trim();
    }
  }

  const matchingProducts = resolvedStoreId
    ? newestFirstProducts
        .filter((p) => String(p.store_id ?? "").trim() === resolvedStoreId)
        .filter(isServerProductActive)
        .map(stripMerchantPricing)
    : [];

  return {
    store: resolvedStoreRow,
    storeId: resolvedStoreId,
    products: matchingProducts,
  };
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

  // Unified Live Supabase Storefront Endpoint (plain .select('*'), NO .order(), ZERO mock data)
  app.get("/api/storefront", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    if (!supabase) {
      res.json({ store: null, storeId: "", products: [], banners: [], connected: false });
      return;
    }

    try {
      const storeId =
        typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";
      const storeSlug =
        typeof req.query.store === "string" ? req.query.store.trim() : "";

      const [storesRes, productsRes] = await Promise.all([
        supabase.from("stores").select("*"),
        supabase.from("products").select("*"),
      ]);

      const storeRows =
        !storesRes.error && Array.isArray(storesRes.data)
          ? (storesRes.data as Record<string, unknown>[])
          : [];
      const productRows =
        !productsRes.error && Array.isArray(productsRes.data)
          ? (productsRes.data as Record<string, unknown>[])
          : [];

      const resolved = resolveStoreAndProductsOnServer(storeRows, productRows, {
        storeId,
        storeSlug,
      });

      let banners: Record<string, unknown>[] = [];
      if (resolved.storeId) {
        try {
          const bannersRes = await supabase
            .from("banners")
            .select("*")
            .eq("store_id", resolved.storeId);
          if (!bannersRes.error && Array.isArray(bannersRes.data)) {
            banners = sortServerRowsNewestFirst(
              bannersRes.data as Record<string, unknown>[]
            ).filter((row) => row && row.is_active !== false);
          }
        } catch {
          banners = [];
        }
      }

      res.json({
        store: resolved.store,
        storeId: resolved.storeId,
        products: resolved.products,
        banners,
        connected: true,
      });
    } catch {
      res.json({ store: null, storeId: "", products: [], banners: [], connected: true });
    }
  });

  // Live Supabase Active Store Endpoint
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

      const [storesRes, productsRes] = await Promise.all([
        supabase.from("stores").select("*"),
        supabase.from("products").select("*"),
      ]);

      const storeRows =
        !storesRes.error && Array.isArray(storesRes.data)
          ? (storesRes.data as Record<string, unknown>[])
          : [];
      const productRows =
        !productsRes.error && Array.isArray(productsRes.data)
          ? (productsRes.data as Record<string, unknown>[])
          : [];

      const resolved = resolveStoreAndProductsOnServer(storeRows, productRows, {
        storeId,
        storeSlug,
      });

      res.json({ store: resolved.store, storeId: resolved.storeId, connected: true });
    } catch {
      res.json({ store: null, connected: true });
    }
  });

  // Live Supabase Products Endpoint (plain .select('*'), NO .order(), ZERO mock/fallback)
  app.get("/api/products", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    if (!supabase) {
      res.json({ products: [], connected: false });
      return;
    }

    try {
      const storeId =
        typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";
      const storeSlug =
        typeof req.query.store === "string" ? req.query.store.trim() : "";

      const [storesRes, productsRes] = await Promise.all([
        supabase.from("stores").select("*"),
        supabase.from("products").select("*"),
      ]);

      const storeRows =
        !storesRes.error && Array.isArray(storesRes.data)
          ? (storesRes.data as Record<string, unknown>[])
          : [];
      const productRows =
        !productsRes.error && Array.isArray(productsRes.data)
          ? (productsRes.data as Record<string, unknown>[])
          : [];

      const resolved = resolveStoreAndProductsOnServer(storeRows, productRows, {
        storeId,
        storeSlug,
      });

      res.json({ products: resolved.products, connected: true });
    } catch {
      res.json({ products: [], connected: true });
    }
  });

  // Live Supabase Banners Endpoint (plain .select('*'), NO .order())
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

      const { data, error } = await supabase
        .from("banners")
        .select("*")
        .eq("store_id", storeId);

      if (error || !Array.isArray(data)) {
        res.json({ banners: [], connected: true });
        return;
      }

      const activeBanners = sortServerRowsNewestFirst(
        data as Record<string, unknown>[]
      ).filter((row) => row && row.is_active !== false);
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
        .eq("customer_id", customerId);
      if (error || !Array.isArray(data)) {
        res.json({ orders: [], connected: false });
        return;
      }
      res.json({
        orders: sortServerRowsNewestFirst(data as Record<string, unknown>[]),
        connected: true,
      });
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
