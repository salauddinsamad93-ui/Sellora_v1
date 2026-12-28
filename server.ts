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
  const url =
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    "https://nmbjamddeviahkohaidh.supabase.co";
  const key =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5tYmphbWRkZXZpYWhrb2hhaWRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyNjg4OTksImV4cCI6MjExMTg0NDg5OX0.DGC0hFbdUsBQsX6AtPo8GFVjhbsb4ZlhmZM8J7ffmhY";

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

  const normalizeServerPhone = (raw: unknown): string => {
    if (typeof raw !== "string" && typeof raw !== "number") return "";
    const digits = String(raw).replace(/[^\d]/g, "");
    if (!digits) return "";
    if (digits.startsWith("880") && digits.length >= 13) {
      return `0${digits.slice(3, 13)}`;
    }
    if (digits.length === 10 && digits.startsWith("1")) {
      return `0${digits}`;
    }
    return digits.slice(-11);
  };

  // Live Supabase Orders Endpoints (Strictly isolated by store_id, ZERO demo/mock orders)
  app.get("/api/orders", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    const customerId =
      typeof req.query.customer_id === "string"
        ? req.query.customer_id.trim()
        : "";
    const customerPhone =
      typeof req.query.customer_phone === "string"
        ? normalizeServerPhone(req.query.customer_phone)
        : "";
    const storeId =
      typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";

    if (!supabase) {
      res.json({
        orders: [],
        connected: false,
        errorMessage: "Supabase credentials are missing on the server.",
      });
      return;
    }

    if (!customerId && !customerPhone) {
      res.json({ orders: [], connected: true, errorMessage: null });
      return;
    }

    try {
      let queryBuilder = supabase.from("orders").select("*");
      if (storeId) {
        queryBuilder = queryBuilder.eq("store_id", storeId);
      }
      const { data, error } = await queryBuilder;
      if (error) {
        res.json({
          orders: [],
          connected: true,
          errorMessage: error.message,
        });
        return;
      }

      const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
      const matched = rows.filter((row) => {
        let addr: Record<string, unknown> = {};
        if (typeof row.delivery_address === "string") {
          try {
            addr = JSON.parse(row.delivery_address) as Record<string, unknown>;
          } catch {
            addr = {};
          }
        } else if (row.delivery_address && typeof row.delivery_address === "object") {
          addr = row.delivery_address as Record<string, unknown>;
        }

        if (customerId) {
          const cid =
            typeof row.customer_id === "string"
              ? row.customer_id
              : typeof addr.customer_id === "string"
              ? addr.customer_id
              : "";
          if (cid && cid === customerId) return true;
        }

        if (customerPhone) {
          const phones = [
            normalizeServerPhone(row.sender_phone),
            normalizeServerPhone(row.customer_mobile),
            normalizeServerPhone(addr.phone),
          ].filter(Boolean);
          if (
            phones.some(
              (p) => p === customerPhone || p.slice(-10) === customerPhone.slice(-10)
            )
          ) {
            return true;
          }
        }
        return false;
      });

      res.json({
        orders: sortServerRowsNewestFirst(matched),
        connected: true,
        errorMessage: null,
      });
    } catch (err) {
      res.json({
        orders: [],
        connected: false,
        errorMessage: err instanceof Error ? err.message : "Failed to fetch orders.",
      });
    }
  });

  app.post("/api/orders", async (req, res) => {
    const supabase = getServerSupabase();
    if (!supabase) {
      res.status(503).json({
        ok: false,
        connected: false,
        error: "Supabase credentials are not configured.",
      });
      return;
    }
    const order = req.body;
    if (
      !order ||
      typeof order !== "object" ||
      typeof order.order_code !== "string" ||
      !order.order_code.trim() ||
      typeof order.store_id !== "string" ||
      !order.store_id.trim()
    ) {
      res.status(400).json({
        ok: false,
        error: "Invalid order payload (missing store_id or order_code).",
      });
      return;
    }
    try {
      const payloadToInsert: Record<string, unknown> = {
        ...order,
        items: Array.isArray(order.items)
          ? order.items.map((it: Record<string, unknown>) => ({ ...it }))
          : [],
      };
      const itemsArr = payloadToInsert.items as Record<string, unknown>[];
      if (
        payloadToInsert.landing_package_name &&
        itemsArr[0] &&
        typeof itemsArr[0].product_id === "string" &&
        itemsArr[0].product_id.trim() &&
        itemsArr[0].buying_cost === undefined
      ) {
        try {
          const { data: prodRow } = await supabase
            .from("products")
            .select("*")
            .eq("id", itemsArr[0].product_id.trim())
            .maybeSingle();
          if (prodRow && typeof prodRow === "object") {
            const p = prodRow as Record<string, unknown>;
            const rawCost =
              p.buying_cost ?? p.buying_price ?? p.cost_price ?? p.purchase_price;
            const parsedCost = Number(rawCost);
            if (Number.isFinite(parsedCost) && parsedCost >= 0) {
              itemsArr[0].buying_cost = parsedCost;
            }
          }
        } catch {
          // non-blocking
        }
      }

      const optionalCols = [
        "promo_code",
        "promo_discount",
        "delivery_division",
        "delivery_district",
        "delivery_upazila",
        "landing_package_name",
        "landing_package_qty",
        "landing_package_price",
        "package_discount",
      ];

      let { data, error } = await supabase
        .from("orders")
        .insert([payloadToInsert])
        .select("*");

      let retryCount = 0;
      while (error && retryCount < optionalCols.length) {
        const msg = String(error.message || "");
        const missingCol = optionalCols.find(
          (col) => col in payloadToInsert && new RegExp(`\\b${col}\\b`, "i").test(msg)
        );
        if (!missingCol) break;
        delete payloadToInsert[missingCol];
        const retry = await supabase
          .from("orders")
          .insert([payloadToInsert])
          .select("*");
        data = retry.data;
        error = retry.error;
        retryCount += 1;
      }

      if (error) {
        res.status(400).json({
          ok: false,
          connected: true,
          error: error.message,
        });
        return;
      }
      res.json({
        ok: true,
        connected: true,
        order: Array.isArray(data) && data.length > 0 ? data[0] : order,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        connected: true,
        error: err instanceof Error ? err.message : "Unexpected server insert error.",
      });
    }
  });

  app.patch("/api/orders/:orderCode", async (req, res) => {
    const supabase = getServerSupabase();
    const { orderCode } = req.params;
    if (!supabase || !orderCode) {
      res.status(503).json({
        ok: false,
        connected: Boolean(supabase),
        error: "Supabase is not configured or missing order_code.",
      });
      return;
    }
    const status =
      typeof req.body?.status === "string" ? req.body.status.trim() : "";
    if (!status) {
      res.status(400).json({ ok: false, error: "No valid order status provided." });
      return;
    }
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status })
        .eq("order_code", orderCode);
      if (error) {
        res.status(400).json({ ok: false, connected: true, error: error.message });
        return;
      }
      res.json({ ok: true, connected: true });
    } catch (err) {
      res.status(500).json({
        ok: false,
        connected: true,
        error: err instanceof Error ? err.message : "Failed to update order status.",
      });
    }
  });

  app.post("/api/orders/auto-confirm", async (req, res) => {
    const supabase = getServerSupabase();
    if (!supabase) {
      res.status(503).json({
        ok: false,
        confirmed: false,
        error: "Supabase is not configured.",
      });
      return;
    }

    const dbId = typeof req.body?.dbId === "string" ? req.body.dbId.trim() : "";
    const orderCode =
      typeof req.body?.orderCode === "string" ? req.body.orderCode.trim() : "";

    if (!dbId && !orderCode) {
      res.status(400).json({
        ok: false,
        confirmed: false,
        error: "Missing order identifier.",
      });
      return;
    }

    try {
      let query = supabase
        .from("orders")
        .update({ status: "Confirmed" })
        .in("status", ["pending", "Pending", "pending_12h", "Pending (12h)"]);

      query = dbId ? query.eq("id", dbId) : query.eq("order_code", orderCode);

      const { data, error } = await query.select("*");
      if (error) {
        res.status(400).json({
          ok: false,
          confirmed: false,
          error: error.message,
        });
        return;
      }

      const updatedRow =
        Array.isArray(data) && data.length > 0 ? data[0] : null;
      res.json({
        ok: true,
        confirmed: Boolean(updatedRow),
        order: updatedRow,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        confirmed: false,
        error:
          err instanceof Error ? err.message : "Failed to auto-confirm order.",
      });
    }
  });

  app.post("/api/storage/delete", async (req, res) => {
    const supabase = getServerSupabase();
    if (!supabase) {
      res.status(503).json({ ok: false, error: "Supabase is not configured." });
      return;
    }
    const rawTargets = Array.isArray(req.body?.targets) ? req.body.targets : [];
    const ALLOWED_BUCKETS = new Set(["review-media", "product-images", "return-proofs"]);
    let deletedCount = 0;
    const errors: string[] = [];

    for (const entry of rawTargets) {
      if (!entry || typeof entry !== "object") continue;
      const bucket = typeof entry.bucket === "string" ? entry.bucket.trim() : "";
      if (!ALLOWED_BUCKETS.has(bucket)) continue;
      const paths = Array.isArray(entry.paths)
        ? entry.paths.filter(
            (p: unknown): p is string =>
              typeof p === "string" &&
              p.trim().length > 0 &&
              !p.includes("..") &&
              !p.startsWith("/")
          )
        : [];
      if (paths.length === 0) continue;
      try {
        const { error } = await supabase.storage.from(bucket).remove(paths);
        if (error) {
          errors.push(`${bucket}: ${error.message}`);
        } else {
          deletedCount += paths.length;
        }
      } catch (err) {
        errors.push(
          err instanceof Error ? `${bucket}: ${err.message}` : `${bucket}: failed`
        );
      }
    }

    if (errors.length > 0) {
      res.status(400).json({ ok: false, deletedCount, error: errors.join(" | ") });
      return;
    }
    res.json({ ok: true, deletedCount });
  });

  app.delete("/api/orders", async (req, res) => {
    const supabase = getServerSupabase();
    const orderCodes = Array.isArray(req.body?.orderIds)
      ? req.body.orderIds.filter((id: unknown): id is string => typeof id === "string" && id.trim().length > 0)
      : [];
    const dbIds = Array.isArray(req.body?.dbIds)
      ? req.body.dbIds.filter((id: unknown): id is string => typeof id === "string" && id.trim().length > 0)
      : [];
    const storeId =
      typeof req.body?.store_id === "string" ? req.body.store_id.trim() : "";
    if (!supabase || orderCodes.length === 0) {
      res.status(400).json({
        ok: false,
        connected: Boolean(supabase),
        error: "Missing Supabase connection or order codes.",
      });
      return;
    }
    try {
      const codeSet = new Set(orderCodes.map((c: string) => c.trim()));
      const idSet = new Set(dbIds.map((d: string) => d.trim()));
      let reqQuery = supabase.from("return_requests").select("*");
      if (storeId) reqQuery = reqQuery.eq("store_id", storeId);
      const { data: reqRows } = await reqQuery;
      const deletedReturnRequestIds: string[] = [];
      const proofUrls: string[] = [];

      if (Array.isArray(reqRows)) {
        for (const row of reqRows as Record<string, unknown>[]) {
          const rCode = typeof row.order_code === "string" ? row.order_code.trim() : "";
          const rOrderId = typeof row.order_id === "string" ? row.order_id.trim() : "";
          if (
            (rCode && codeSet.has(rCode)) ||
            (rOrderId && (codeSet.has(rOrderId) || idSet.has(rOrderId)))
          ) {
            if (typeof row.id === "string" && row.id.trim()) {
              deletedReturnRequestIds.push(row.id.trim());
            }
            if (Array.isArray(row.proof_images)) {
              for (const u of row.proof_images) {
                if (typeof u === "string" && u.trim()) proofUrls.push(u.trim());
              }
            }
          }
        }
      }

      if (proofUrls.length > 0) {
        const byBucket = new Map<string, string[]>();
        for (const raw of proofUrls) {
          try {
            const parsed = new URL(raw);
            const m = /^\/storage\/v1\/object\/(?:public|sign|authenticated\/)?([^/]+)\/(.+)$/.exec(parsed.pathname);
            if (!m) continue;
            const bucket = decodeURIComponent(m[1]);
            const objPath = decodeURIComponent(m[2]).replace(/^\/+/, "");
            if (!objPath || objPath.includes("..")) continue;
            const arr = byBucket.get(bucket) || [];
            arr.push(objPath);
            byBucket.set(bucket, arr);
          } catch {
            // ignore non-URL
          }
        }
        for (const [bucket, paths] of byBucket.entries()) {
          await supabase.storage.from(bucket).remove(paths);
        }
      }

      if (deletedReturnRequestIds.length > 0) {
        let delReq = supabase
          .from("return_requests")
          .delete()
          .in("id", deletedReturnRequestIds);
        if (storeId) delReq = delReq.eq("store_id", storeId);
        await delReq;
      }

      let ordDel = supabase
        .from("orders")
        .delete()
        .in("order_code", orderCodes);
      if (storeId) ordDel = ordDel.eq("store_id", storeId);
      const { error } = await ordDel;
      if (error) {
        res.status(400).json({ ok: false, connected: true, error: error.message });
        return;
      }
      res.json({ ok: true, connected: true, deletedReturnRequestIds });
    } catch (err) {
      res.status(500).json({
        ok: false,
        connected: true,
        error: err instanceof Error ? err.message : "Failed to delete orders.",
      });
    }
  });

  // Live Supabase Reviews Endpoints
  app.get("/api/reviews", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    const storeId =
      typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";
    if (!supabase || !storeId) {
      res.json({ reviews: [], connected: Boolean(supabase), errorMessage: null });
      return;
    }
    try {
      const { data, error } = await supabase
        .from("reviews")
        .select("*")
        .eq("store_id", storeId);
      if (error) {
        res.json({ reviews: [], connected: true, errorMessage: error.message });
        return;
      }
      const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
      res.json({
        reviews: sortServerRowsNewestFirst(rows),
        connected: true,
        errorMessage: null,
      });
    } catch (err) {
      res.json({
        reviews: [],
        connected: false,
        errorMessage: err instanceof Error ? err.message : "Failed to fetch reviews.",
      });
    }
  });

  app.post("/api/reviews", async (req, res) => {
    const supabase = getServerSupabase();
    if (!supabase) {
      res.status(503).json({
        ok: false,
        error: "Supabase credentials are not configured.",
      });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    if (
      !body ||
      typeof body.store_id !== "string" ||
      !body.store_id.trim() ||
      typeof body.product_id !== "string" ||
      !body.product_id.trim()
    ) {
      res.status(400).json({
        ok: false,
        error: "Missing store_id or product_id in review payload.",
      });
      return;
    }

    const mediaUrls = Array.isArray(body.media_urls)
      ? body.media_urls.filter(
          (u: unknown): u is string => typeof u === "string" && u.trim().length > 0
        )
      : [];

    const insertRow = {
      store_id: body.store_id.trim(),
      product_id: body.product_id.trim(),
      product_name:
        typeof body.product_name === "string" ? body.product_name.trim() : "Product",
      product_image:
        typeof body.product_image === "string" ? body.product_image.trim() : "",
      order_id: typeof body.order_id === "string" ? body.order_id.trim() : "",
      customer_name:
        typeof body.customer_name === "string"
          ? body.customer_name.trim()
          : "Customer",
      customer_phone:
        typeof body.customer_phone === "string"
          ? normalizeServerPhone(body.customer_phone)
          : "",
      rating: Math.min(5, Math.max(1, Number(body.rating) || 1)),
      comment: typeof body.comment === "string" ? body.comment.trim() : "",
      media_urls: mediaUrls,
    };

    try {
      const { data, error } = await supabase
        .from("reviews")
        .insert([insertRow])
        .select("*");
      if (error) {
        res.status(400).json({ ok: false, error: error.message });
        return;
      }
      res.json({
        ok: true,
        review: Array.isArray(data) && data.length > 0 ? data[0] : insertRow,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : "Failed to submit review.",
      });
    }
  });

  app.patch("/api/reviews/:id", async (req, res) => {
    const supabase = getServerSupabase();
    if (!supabase) {
      res.status(503).json({
        ok: false,
        error: "Supabase credentials are not configured.",
      });
      return;
    }
    const reviewId = (req.params.id || "").trim();
    const body = req.body as Record<string, unknown> | undefined;
    if (!reviewId || !body) {
      res.status(400).json({ ok: false, error: "Missing review ID or payload." });
      return;
    }

    const mediaUrls = Array.isArray(body.media_urls)
      ? body.media_urls.filter(
          (u: unknown): u is string => typeof u === "string" && u.trim().length > 0
        )
      : [];

    const updateRow = {
      rating: Math.min(5, Math.max(1, Number(body.rating) || 1)),
      comment: typeof body.comment === "string" ? body.comment.trim() : "",
      media_urls: mediaUrls,
      updated_at: new Date().toISOString(),
    };

    try {
      const { data, error } = await supabase
        .from("reviews")
        .update(updateRow)
        .eq("id", reviewId)
        .select("*");
      if (error) {
        res.status(400).json({ ok: false, error: error.message });
        return;
      }
      res.json({
        ok: true,
        review: Array.isArray(data) && data.length > 0 ? data[0] : null,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : "Failed to update review.",
      });
    }
  });

  app.delete("/api/reviews/:id", async (req, res) => {
    const supabase = getServerSupabase();
    const reviewId = (req.params.id || "").trim();
    const storeId =
      typeof req.body?.store_id === "string" ? req.body.store_id.trim() : "";
    if (!supabase || !reviewId) {
      res.status(400).json({ ok: false, error: "Missing Supabase connection or review ID." });
      return;
    }
    try {
      let query = supabase.from("reviews").delete().eq("id", reviewId);
      if (storeId) query = query.eq("store_id", storeId);
      const { error } = await query;
      if (error) {
        res.status(400).json({ ok: false, error: error.message });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : "Failed to delete review.",
      });
    }
  });

  // Live Supabase Store Notifications Endpoints
  app.get("/api/notifications", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    const storeId =
      typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";
    const customerPhone =
      typeof req.query.customer_phone === "string"
        ? normalizeServerPhone(req.query.customer_phone)
        : "";

    if (!supabase || !storeId) {
      res.json({
        notifications: [],
        connected: Boolean(supabase),
        errorMessage: null,
      });
      return;
    }

    try {
      const { data, error } = await supabase
        .from("store_notifications")
        .select("*")
        .eq("store_id", storeId);

      if (error) {
        res.json({
          notifications: [],
          connected: true,
          errorMessage: error.message,
        });
        return;
      }

      const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
      const matched = rows.filter((row) => {
        const rawType = (
          (typeof row.type === "string" && row.type) ||
          (typeof row.category === "string" && row.category) ||
          (typeof row.notification_type === "string" && row.notification_type) ||
          ""
        )
          .trim()
          .toLowerCase();
        if (
          rawType === "chat" ||
          rawType === "message" ||
          rawType === "messages" ||
          rawType === "live_chat" ||
          rawType === "seller_reply" ||
          rawType === "chat_reply"
        ) {
          return false;
        }
        const rawPhone =
          (typeof row.customer_phone === "string" && row.customer_phone) ||
          (typeof row.phone === "string" && row.phone) ||
          (typeof row.target_phone === "string" && row.target_phone) ||
          "";
        if (!rawPhone.trim() || row.is_broadcast === true) return true;
        if (!customerPhone) return false;
        const norm = normalizeServerPhone(rawPhone);
        return (
          Boolean(norm) &&
          (norm === customerPhone || norm.slice(-10) === customerPhone.slice(-10))
        );
      });

      res.json({
        notifications: sortServerRowsNewestFirst(matched),
        connected: true,
        errorMessage: null,
      });
    } catch (err) {
      res.json({
        notifications: [],
        connected: false,
        errorMessage:
          err instanceof Error ? err.message : "Failed to fetch notifications.",
      });
    }
  });

  app.post("/api/notifications", async (req, res) => {
    const supabase = getServerSupabase();
    if (!supabase || !req.body?.store_id) {
      res.status(400).json({ ok: false });
      return;
    }
    try {
      const { data, error } = await supabase
        .from("store_notifications")
        .insert([req.body])
        .select("*");
      if (error) {
        res.status(400).json({ ok: false, error: error.message });
        return;
      }
      res.json({
        ok: true,
        notification: Array.isArray(data) && data.length > 0 ? data[0] : null,
      });
    } catch {
      res.status(500).json({ ok: false });
    }
  });

  app.patch("/api/notifications", async (req, res) => {
    const supabase = getServerSupabase();
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((id: unknown): id is string => typeof id === "string")
      : [];
    if (!supabase || ids.length === 0) {
      res.json({ ok: false });
      return;
    }
    try {
      const { error } = await supabase
        .from("store_notifications")
        .update({ is_read: true })
        .in("id", ids);
      res.json({ ok: !error });
    } catch {
      res.json({ ok: false });
    }
  });

  app.delete("/api/notifications", async (req, res) => {
    const supabase = getServerSupabase();
    const storeId =
      typeof req.body?.store_id === "string" ? req.body.store_id.trim() : "";
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((id: unknown): id is string => typeof id === "string" && id.trim().length > 0)
      : [];
    if (!supabase || !storeId || ids.length === 0) {
      res.status(400).json({ ok: false, error: "Missing store_id or notification IDs." });
      return;
    }
    try {
      const { error } = await supabase
        .from("store_notifications")
        .delete()
        .eq("store_id", storeId)
        .in("id", ids);
      if (error) {
        res.status(400).json({ ok: false, error: error.message });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : "Failed to delete notifications.",
      });
    }
  });

  // Live Supabase Store Messages Endpoints
  app.get("/api/messages", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    const storeId =
      typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";
    const customerPhone =
      typeof req.query.customer_phone === "string"
        ? normalizeServerPhone(req.query.customer_phone)
        : "";

    if (!supabase || !storeId) {
      res.json({ messages: [], connected: Boolean(supabase), errorMessage: null });
      return;
    }

    try {
      const { data, error } = await supabase
        .from("store_messages")
        .select("*")
        .eq("store_id", storeId);

      if (error) {
        res.json({ messages: [], connected: true, errorMessage: error.message });
        return;
      }

      const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
      const matched = rows.filter((row) => {
        const rawPhone =
          typeof row.customer_phone === "string" ? row.customer_phone : "";
        if (!rawPhone.trim()) return true;
        if (!customerPhone) return false;
        const norm = normalizeServerPhone(rawPhone);
        return (
          Boolean(norm) &&
          (norm === customerPhone || norm.slice(-10) === customerPhone.slice(-10))
        );
      });

      res.json({
        messages: sortServerRowsNewestFirst(matched),
        connected: true,
        errorMessage: null,
      });
    } catch (err) {
      res.json({
        messages: [],
        connected: false,
        errorMessage:
          err instanceof Error ? err.message : "Failed to fetch store messages.",
      });
    }
  });

  app.post("/api/messages", async (req, res) => {
    const supabase = getServerSupabase();
    if (!supabase || !req.body?.store_id || !req.body?.message) {
      res.status(400).json({ ok: false });
      return;
    }
    try {
      const { data, error } = await supabase
        .from("store_messages")
        .insert([req.body])
        .select("*");
      if (error) {
        res.status(400).json({ ok: false, error: error.message });
        return;
      }
      res.json({
        ok: true,
        message: Array.isArray(data) && data.length > 0 ? data[0] : null,
      });
    } catch {
      res.status(500).json({ ok: false });
    }
  });

  app.patch("/api/messages", async (req, res) => {
    const supabase = getServerSupabase();
    const storeId =
      typeof req.body?.store_id === "string" ? req.body.store_id.trim() : "";
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((id: unknown): id is string => typeof id === "string")
      : [];
    if (!supabase || ids.length === 0) {
      res.json({ ok: false });
      return;
    }
    try {
      let query = supabase
        .from("store_messages")
        .update({ is_read: true })
        .in("id", ids);
      if (storeId) {
        query = query.eq("store_id", storeId);
      }
      const { error } = await query;
      res.json({ ok: !error });
    } catch {
      res.json({ ok: false });
    }
  });

  app.delete("/api/messages/:id", async (req, res) => {
    const supabase = getServerSupabase();
    const messageId = (req.params.id || "").trim();
    const storeId =
      typeof req.body?.store_id === "string" ? req.body.store_id.trim() : "";
    if (!supabase || !storeId || !messageId) {
      res.status(400).json({ ok: false, error: "Missing store_id or message ID." });
      return;
    }
    try {
      const { error } = await supabase
        .from("store_messages")
        .delete()
        .eq("store_id", storeId)
        .eq("id", messageId)
        .eq("sender_role", "customer");
      if (error) {
        res.status(400).json({ ok: false, error: error.message });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : "Failed to delete message.",
      });
    }
  });

  // Live Supabase Return Requests Endpoints
  app.get("/api/return-requests", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    const storeId =
      typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";
    const customerPhone =
      typeof req.query.customer_phone === "string"
        ? normalizeServerPhone(req.query.customer_phone)
        : "";

    if (!supabase || !storeId) {
      res.json({ requests: [], connected: Boolean(supabase), errorMessage: null });
      return;
    }

    try {
      const { data, error } = await supabase
        .from("return_requests")
        .select("*")
        .eq("store_id", storeId);

      if (error) {
        res.json({ requests: [], connected: true, errorMessage: error.message });
        return;
      }

      const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
      const matched = rows.filter((row) => {
        const rawPhone =
          typeof row.customer_phone === "string" ? row.customer_phone : "";
        if (!rawPhone.trim()) return true;
        if (!customerPhone) return false;
        const norm = normalizeServerPhone(rawPhone);
        return (
          Boolean(norm) &&
          (norm === customerPhone || norm.slice(-10) === customerPhone.slice(-10))
        );
      });

      res.json({
        requests: sortServerRowsNewestFirst(matched),
        connected: true,
        errorMessage: null,
      });
    } catch (err) {
      res.json({
        requests: [],
        connected: false,
        errorMessage:
          err instanceof Error
            ? err.message
            : "Failed to fetch return requests.",
      });
    }
  });

  app.post("/api/return-requests", async (req, res) => {
    const supabase = getServerSupabase();
    const body = req.body as Record<string, unknown> | undefined;
    if (
      !supabase ||
      !body ||
      typeof body.store_id !== "string" ||
      !body.store_id.trim() ||
      typeof body.order_code !== "string" ||
      !body.order_code.trim() ||
      typeof body.reason !== "string" ||
      !body.reason.trim()
    ) {
      res.status(400).json({
        ok: false,
        error: "Missing store_id, order_code, or reason in return request.",
      });
      return;
    }

    try {
      const { data, error } = await supabase
        .from("return_requests")
        .insert([body])
        .select("*");
      if (error) {
        res.status(400).json({ ok: false, error: error.message });
        return;
      }
      res.json({
        ok: true,
        request: Array.isArray(data) && data.length > 0 ? data[0] : body,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to create return request.",
      });
    }
  });

  app.patch("/api/return-requests", async (req, res) => {
    const supabase = getServerSupabase();
    const body = req.body as Record<string, unknown> | undefined;
    if (
      !supabase ||
      !body ||
      typeof body.store_id !== "string" ||
      !body.store_id.trim() ||
      typeof body.order_code !== "string" ||
      !body.order_code.trim() ||
      typeof body.reason !== "string" ||
      !body.reason.trim()
    ) {
      res.status(400).json({
        ok: false,
        error: "Missing store_id, order_code, or reason in return request update.",
      });
      return;
    }

    const updates: Record<string, unknown> = {
      reason: body.reason.trim(),
      proof_images: Array.isArray(body.proof_images) ? body.proof_images : [],
      status: "Pending",
    };
    if (typeof body.request_type === "string" && body.request_type.trim()) {
      updates.request_type = body.request_type.trim();
    }
    if (body.refund_method !== undefined) {
      updates.refund_method = body.refund_method || null;
    }
    if (body.refund_account !== undefined) {
      updates.refund_account = body.refund_account || null;
    }

    try {
      let query = supabase
        .from("return_requests")
        .update(updates)
        .eq("store_id", body.store_id.trim());

      if (typeof body.id === "string" && body.id.trim()) {
        query = query.eq("id", body.id.trim());
      } else {
        query = query.eq("order_code", body.order_code.trim());
      }

      const { data, error } = await query.select("*");
      if (error) {
        res.status(400).json({ ok: false, error: error.message });
        return;
      }
      res.json({
        ok: true,
        request: Array.isArray(data) && data.length > 0 ? data[0] : body,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to update return request.",
      });
    }
  });

  app.delete("/api/return-requests", async (req, res) => {
    const supabase = getServerSupabase();
    const storeId =
      typeof req.body?.store_id === "string" ? req.body.store_id.trim() : "";
    const requestId = typeof req.body?.id === "string" ? req.body.id.trim() : "";
    const orderCode =
      typeof req.body?.order_code === "string" ? req.body.order_code.trim() : "";
    if (!supabase || !storeId || (!requestId && !orderCode)) {
      res.status(400).json({ ok: false, error: "Missing store_id or return request identifier." });
      return;
    }
    try {
      let query = supabase.from("return_requests").delete().eq("store_id", storeId);
      query = requestId ? query.eq("id", requestId) : query.eq("order_code", orderCode);
      const { error } = await query;
      if (error) {
        res.status(400).json({ ok: false, error: error.message });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to cancel return request.",
      });
    }
  });

  // Live Supabase Landing Pages Endpoints
  app.get("/api/landing-page", async (req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    const storeId =
      typeof req.query.store_id === "string" ? req.query.store_id.trim() : "";
    const slug =
      typeof req.query.slug === "string" ? req.query.slug.trim() : "";

    if (!supabase || !storeId || !slug) {
      res.json({
        landingPage: null,
        connected: Boolean(supabase),
        errorMessage: null,
      });
      return;
    }

    try {
      const { data, error } = await supabase
        .from("landing_pages")
        .select("*")
        .eq("store_id", storeId)
        .eq("is_active", true);

      if (error) {
        res.json({
          landingPage: null,
          connected: true,
          errorMessage: error.message,
        });
        return;
      }

      const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
      const lowerSlug = slug.toLowerCase();
      const matched =
        rows.find(
          (row) =>
            typeof row.slug === "string" && row.slug.trim() === slug
        ) ||
        rows.find(
          (row) =>
            typeof row.slug === "string" &&
            row.slug.trim().toLowerCase() === lowerSlug
        ) ||
        null;

      res.json({
        landingPage: matched,
        connected: true,
        errorMessage: null,
      });
    } catch (err) {
      res.json({
        landingPage: null,
        connected: false,
        errorMessage:
          err instanceof Error ? err.message : "Failed to fetch landing page.",
      });
    }
  });

  app.post("/api/landing-page/view", async (req, res) => {
    const supabase = getServerSupabase();
    const id = typeof req.body?.id === "string" ? req.body.id.trim() : "";
    const currentViews = Number(req.body?.currentViewsCount) || 0;
    if (!supabase || !id) {
      res.json({ ok: false });
      return;
    }
    try {
      const { error } = await supabase
        .from("landing_pages")
        .update({ views_count: Math.max(0, Math.round(currentViews)) + 1 })
        .eq("id", id);
      res.json({ ok: !error });
    } catch {
      res.json({ ok: false });
    }
  });

  // Live Supabase Store Customers Upsert Endpoint
  app.post("/api/store-customers", async (req, res) => {
    const supabase = getServerSupabase();
    const body = req.body as Record<string, unknown> | undefined;
    const storeId =
      typeof body?.store_id === "string" ? body.store_id.trim() : "";
    const phone =
      typeof body?.phone === "string" ? normalizeServerPhone(body.phone) : "";
    const name =
      typeof body?.name === "string" && body.name.trim()
        ? body.name.trim()
        : "Customer";
    const address =
      typeof body?.address === "string" ? body.address.trim() : "";

    if (!supabase || !storeId || !phone) {
      res.status(400).json({
        ok: false,
        error: "Missing Supabase connection, store_id, or customer phone.",
      });
      return;
    }

    try {
      const { data: existingRows } = await supabase
        .from("store_customers")
        .select("*")
        .eq("store_id", storeId);

      const rows = Array.isArray(existingRows)
        ? (existingRows as Record<string, unknown>[])
        : [];
      const matched = rows.find((row) => {
        const raw =
          (typeof row.phone === "string" && row.phone) ||
          (typeof row.mobile === "string" && row.mobile) ||
          "";
        const norm = normalizeServerPhone(raw);
        return Boolean(norm) && (norm === phone || norm.slice(-10) === phone.slice(-10));
      });

      if (matched && matched.id) {
        const { error: updErr } = await supabase
          .from("store_customers")
          .update({ name, phone, address })
          .eq("id", String(matched.id));
        if (!updErr) {
          res.json({ ok: true });
          return;
        }
      }

      const { error: insErr } = await supabase
        .from("store_customers")
        .insert([{ store_id: storeId, name, phone, address }]);
      if (insErr) {
        res.status(400).json({ ok: false, error: insErr.message });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to save store customer.",
      });
    }
  });

  app.delete("/api/store-customers", async (req, res) => {
    const supabase = getServerSupabase();
    const storeId =
      typeof req.body?.store_id === "string" ? req.body.store_id.trim() : "";
    const phone =
      typeof req.body?.phone === "string" ? normalizeServerPhone(req.body.phone) : "";
    if (!supabase || !storeId || !phone) {
      res.status(400).json({ ok: false, error: "Missing store_id or customer phone." });
      return;
    }
    const matchesTarget = (raw: unknown): boolean => {
      const norm = normalizeServerPhone(raw);
      return Boolean(norm) && (norm === phone || norm.slice(-10) === phone.slice(-10));
    };
    try {
      const { data: custRows } = await supabase
        .from("store_customers")
        .select("*")
        .eq("store_id", storeId);
      const custIds = (Array.isArray(custRows) ? (custRows as Record<string, unknown>[]) : [])
        .filter((r) => matchesTarget(r.phone ?? r.mobile ?? r.customer_phone))
        .map((r) => (typeof r.id === "string" ? r.id : ""))
        .filter(Boolean);
      if (custIds.length > 0) {
        const { error } = await supabase
          .from("store_customers")
          .delete()
          .eq("store_id", storeId)
          .in("id", custIds);
        if (error) {
          res.status(400).json({ ok: false, error: error.message });
          return;
        }
      }

      const { data: msgRows } = await supabase
        .from("store_messages")
        .select("*")
        .eq("store_id", storeId);
      const msgIds = (Array.isArray(msgRows) ? (msgRows as Record<string, unknown>[]) : [])
        .filter((r) => matchesTarget(r.customer_phone ?? r.phone))
        .map((r) => (typeof r.id === "string" ? r.id : ""))
        .filter(Boolean);
      if (msgIds.length > 0) {
        const { error } = await supabase
          .from("store_messages")
          .delete()
          .eq("store_id", storeId)
          .in("id", msgIds);
        if (error) {
          res.status(400).json({ ok: false, error: error.message });
          return;
        }
      }

      const { data: notifRows } = await supabase
        .from("store_notifications")
        .select("*")
        .eq("store_id", storeId);
      const notifIds = (Array.isArray(notifRows) ? (notifRows as Record<string, unknown>[]) : [])
        .filter(
          (r) =>
            r.is_broadcast !== true &&
            matchesTarget(r.customer_phone ?? r.phone ?? r.target_phone)
        )
        .map((r) => (typeof r.id === "string" ? r.id : ""))
        .filter(Boolean);
      if (notifIds.length > 0) {
        const { error } = await supabase
          .from("store_notifications")
          .delete()
          .eq("store_id", storeId)
          .in("id", notifIds);
        if (error) {
          res.status(400).json({ ok: false, error: error.message });
          return;
        }
      }

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to delete customer data.",
      });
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

  // Platform Settings Endpoint (fetches cached AI Assistant logo URL)
  app.get("/api/platform-settings", async (_req, res) => {
    setNoCacheHeaders(res);
    const supabase = getServerSupabase();
    if (!supabase) {
      res.json({ ai_logo_url: null, connected: false });
      return;
    }
    try {
      const { data, error } = await supabase
        .from("platform_settings")
        .select("ai_logo_url")
        .limit(1)
        .maybeSingle();
      if (error || !data) {
        res.json({ ai_logo_url: null, connected: true });
        return;
      }
      const aiLogoUrl =
        typeof (data as Record<string, unknown>).ai_logo_url === "string"
          ? ((data as Record<string, unknown>).ai_logo_url as string).trim()
          : null;
      res.json({ ai_logo_url: aiLogoUrl || null, connected: true });
    } catch {
      res.json({ ai_logo_url: null, connected: true });
    }
  });

  // Isolated Customer AI Shopping Assistant Gateway Proxy (ZERO fake AI replies)
  app.post("/api/ai-assistant", async (req, res) => {
    setNoCacheHeaders(res);
    const { role, store_id, message, history, language } = (req.body || {}) as {
      role?: string;
      store_id?: string;
      message?: string;
      history?: Array<{ role: string; content: string }>;
      language?: string;
    };

    if (!store_id || typeof store_id !== "string" || !store_id.trim()) {
      res.status(400).json({
        ok: false,
        error: "Missing active store_id.",
      });
      return;
    }
    if (!message || typeof message !== "string" || !message.trim()) {
      res.status(400).json({
        ok: false,
        error: "Message is required.",
      });
      return;
    }

    const gatewayUrl = (
      process.env.VEXISO_AI_GATEWAY_URL ||
      process.env.AI_ASSISTANT_EDGE_FUNCTION_URL ||
      ""
    ).trim();

    if (!gatewayUrl) {
      res.status(503).json({
        ok: false,
        notDeployed: true,
        error:
          language === "bn"
            ? "এআই অ্যাসিস্ট্যান্ট লাইভ গেটওয়ে এখনো ডিপ্লয় করা হয়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন অথবা Account → Settings → Help & Support থেকে Live Chat ব্যবহার করুন।"
            : "The live AI Assistant gateway Edge Function is not deployed yet. Please try again later or use Live Chat inside Account → Settings → Help & Support.",
      });
      return;
    }

    try {
      const upstream = await fetch(gatewayUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.VEXISO_AI_GATEWAY_KEY
            ? { Authorization: `Bearer ${process.env.VEXISO_AI_GATEWAY_KEY}` }
            : {}),
        },
        body: JSON.stringify({
          role: role === "customer" ? "customer" : "customer",
          store_id: store_id.trim(),
          message: message.trim(),
          history: Array.isArray(history) ? history.slice(-12) : [],
          language: language === "bn" ? "bn" : "en",
        }),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        res.status(upstream.status).json({
          ok: false,
          error:
            (data && typeof data.error === "string" && data.error) ||
            "AI Assistant gateway returned an error.",
        });
        return;
      }
      res.json({ ok: true, ...data });
    } catch {
      res.status(502).json({
        ok: false,
        error: "Could not reach AI Assistant gateway service.",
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
