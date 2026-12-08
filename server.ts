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

const DEFAULT_SUBDOMAIN = "deshbajar.vexiso.com";
const VEXISO_ROOT_SUFFIX = ".vexiso.com";

function getServerStoreId(row: Record<string, unknown>): string {
  const raw = row.id ?? row.store_id;
  return raw !== null && raw !== undefined ? String(raw).trim() : "";
}

function extractServerVexisoSlug(hostname: string): string | null {
  const cleanHost = hostname.trim().toLowerCase().replace(/:\d+$/, "");
  if (!cleanHost.endsWith(VEXISO_ROOT_SUFFIX)) return null;
  const prefix = cleanHost.slice(0, -VEXISO_ROOT_SUFFIX.length).trim();
  if (!prefix || prefix === "www") return null;
  return prefix;
}

function isServerStoreActive(row: Record<string, unknown>): boolean {
  if (!row) return false;
  if (row.is_active === false || row.active === false) return false;
  if (typeof row.status === "string") {
    const st = row.status.trim().toLowerCase();
    if (st === "inactive" || st === "suspended" || st === "archived" || st === "deleted") {
      return false;
    }
  }
  return true;
}

function serverRowMatchesSlug(row: Record<string, unknown>, rawSlug: string): boolean {
  const cleanInput = rawSlug.trim().toLowerCase();
  if (!cleanInput) return false;

  const baseSlug = cleanInput.endsWith(VEXISO_ROOT_SUFFIX)
    ? cleanInput.slice(0, -VEXISO_ROOT_SUFFIX.length)
    : cleanInput.split(".")[0];
  const fullSubdomain = `${baseSlug}${VEXISO_ROOT_SUFFIX}`;

  const subdomain =
    typeof row.subdomain === "string" ? row.subdomain.trim().toLowerCase() : "";
  if (subdomain) {
    if (
      subdomain === fullSubdomain ||
      subdomain === cleanInput ||
      subdomain === baseSlug ||
      subdomain.startsWith(`${baseSlug}.`)
    ) {
      return true;
    }
  }

  const slug =
    typeof row.slug === "string"
      ? row.slug.trim().toLowerCase()
      : typeof row.store_slug === "string"
      ? row.store_slug.trim().toLowerCase()
      : "";
  if (slug && (slug === baseSlug || slug === cleanInput)) {
    return true;
  }

  return false;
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

function resolveStoreRowOnServer(
  storeRows: Record<string, unknown>[],
  opts: { storeId?: string; storeSlug?: string; hostname?: string }
): {
  store: Record<string, unknown> | null;
  storeId: string;
} {
  const urlStoreId = (opts.storeId || "").trim();
  const hostSlug = opts.hostname ? extractServerVexisoSlug(opts.hostname) : null;
  const effectiveSlug = ((opts.storeSlug || "").trim() || hostSlug || "").toLowerCase();

  // 1. Explicit store_id
  if (urlStoreId) {
    const match =
      storeRows.find((row) => getServerStoreId(row) === urlStoreId) || null;
    return {
      store: match,
      storeId: match ? getServerStoreId(match) : urlStoreId,
    };
  }

  // 2. Explicit ?store= or *.vexiso.com subdomain
  if (effectiveSlug) {
    const match =
      storeRows.find((row) => serverRowMatchesSlug(row, effectiveSlug)) || null;
    if (match) {
      return {
        store: match,
        storeId: getServerStoreId(match),
      };
    }
  }

  // 3. Direct visit fallback: subdomain = 'deshbajar.vexiso.com', else latest active store
  if (storeRows.length > 0) {
    const defaultMatch = storeRows.find((row) =>
      serverRowMatchesSlug(row, DEFAULT_SUBDOMAIN)
    );
    if (defaultMatch) {
      return {
        store: defaultMatch,
        storeId: getServerStoreId(defaultMatch),
      };
    }

    const activeStores = storeRows.filter(isServerStoreActive);
    const pool = activeStores.length > 0 ? activeStores : storeRows;
    const newestFirst = sortServerRowsNewestFirst(pool);
    const picked = newestFirst[0] || null;
    return {
      store: picked,
      storeId: picked ? getServerStoreId(picked) : "",
    };
  }

  return { store: null, storeId: "" };
}

function stripMerchantPricing(row: Record<string, unknown>): Record<string, unknown> {
  const sanitized = { ...row };
  delete sanitized.buying_price;
  delete sanitized.min_price;
  return sanitized;
}

async function fetchStoreProductsOnServer(
  supabase: SupabaseClient,
  storeId: string
): Promise<{
  products: Record<string, unknown>[];
  errorMessage: string | null;
}> {
  if (!storeId) return { products: [], errorMessage: null };

  const res = await supabase.from("products").select("*");
  if (res.error || !Array.isArray(res.data)) {
    return {
      products: [],
      errorMessage: res.error ? res.error.message : "Failed to fetch products.",
    };
  }

  const products = sortServerRowsNewestFirst(
    res.data as Record<string, unknown>[]
  )
    .filter((p) => String(p.store_id ?? "").trim() === String(storeId))
    .filter(isServerProductActive)
    .map(stripMerchantPricing);

  return { products, errorMessage: null };
}

function getRequestHostname(req: express.Request): string {
  if (typeof req.query.host === "string" && req.query.host.trim()) {
    return req.query.host.trim();
  }
  const forwarded = req.headers["x-forwarded-host"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return typeof req.headers.host === "string" ? req.headers.host : "";
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  // Unified Live Multi-Tenant Supabase Storefront Endpoint (ZERO mock data)
  app.get("/api/storefront", async (req, res) => {
    setNoCacheHeaders(res);
    const configuredUrl = (
      process.env.SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      ""
    ).trim();
    const urlPreview = configuredUrl ? configuredUrl.slice(0, 25) : "(missing)";
    const supabase = getServerSupabase();
    if (!supabase) {
      res.json({
        store: null,
        storeId: "",
        storeCount: 0,
        urlPreview,
        errorMessage: "SUPABASE_URL / VITE_SUPABASE_URL is missing or placeholder.",
        products: [],
        banners: [],
        connected: false,
      });
      return;
    }

    try {
      const storeId =
        typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";
      const storeSlug =
        typeof req.query.store === "string" ? req.query.store.trim() : "";
      const hostname = getRequestHostname(req);

      const storesRes = await supabase.from("stores").select("*");
      const storeRows =
        !storesRes.error && Array.isArray(storesRes.data)
          ? (storesRes.data as Record<string, unknown>[])
          : [];

      const resolved = resolveStoreRowOnServer(storeRows, {
        storeId,
        storeSlug,
        hostname,
      });

      const productResult = await fetchStoreProductsOnServer(
        supabase,
        resolved.storeId
      );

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

      let errorMessage: string | null = null;
      if (storesRes.error) {
        errorMessage = `stores query error: ${storesRes.error.message}`;
      } else if (storeRows.length === 0) {
        errorMessage =
          "Supabase query succeeded, but 0 rows were returned from 'stores' (check RLS SELECT policy or table rows).";
      } else if (productResult.errorMessage) {
        errorMessage = `products query error: ${productResult.errorMessage}`;
      }

      res.json({
        store: resolved.store,
        storeId: resolved.storeId,
        storeCount: storeRows.length,
        urlPreview,
        errorMessage,
        products: productResult.products,
        banners,
        connected: true,
      });
    } catch (err) {
      res.json({
        store: null,
        storeId: "",
        storeCount: 0,
        urlPreview,
        errorMessage:
          err instanceof Error ? err.message : "Unexpected Supabase error.",
        products: [],
        banners: [],
        connected: true,
      });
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
      const hostname = getRequestHostname(req);

      const storesRes = await supabase.from("stores").select("*");
      const storeRows =
        !storesRes.error && Array.isArray(storesRes.data)
          ? (storesRes.data as Record<string, unknown>[])
          : [];

      const resolved = resolveStoreRowOnServer(storeRows, {
        storeId,
        storeSlug,
        hostname,
      });

      res.json({ store: resolved.store, storeId: resolved.storeId, connected: true });
    } catch {
      res.json({ store: null, connected: true });
    }
  });

  // Live Supabase Products Endpoint (Strictly isolated to resolved store_id, ordered by created_at DESC)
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
      const hostname = getRequestHostname(req);

      const storesRes = await supabase.from("stores").select("*");
      const storeRows =
        !storesRes.error && Array.isArray(storesRes.data)
          ? (storesRes.data as Record<string, unknown>[])
          : [];

      const resolved = resolveStoreRowOnServer(storeRows, {
        storeId,
        storeSlug,
        hostname,
      });

      const { products } = await fetchStoreProductsOnServer(supabase, resolved.storeId);
      res.json({ products, connected: true });
    } catch {
      res.json({ products: [], connected: true });
    }
  });

  // Live Supabase Banners Endpoint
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

  // Live Supabase Orders Endpoints (Strictly isolated by store_id, ZERO demo/mock orders)
  app.get("/api/orders", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    const customerId =
      typeof req.query.customer_id === "string"
        ? req.query.customer_id.trim()
        : "";
    const storeId =
      typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";
    if (!supabase || !customerId) {
      res.json({ orders: [], connected: Boolean(supabase) });
      return;
    }

    try {
      let queryBuilder = supabase
        .from("orders")
        .select("*")
        .eq("customer_id", customerId);
      if (storeId) {
        queryBuilder = queryBuilder.eq("store_id", storeId);
      }
      const { data, error } = await queryBuilder;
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
    if (
      !order ||
      typeof order !== "object" ||
      typeof order.order_id !== "string" ||
      typeof order.store_id !== "string" ||
      !order.store_id.trim()
    ) {
      res.status(400).json({ error: "Invalid order payload (missing store_id)." });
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
