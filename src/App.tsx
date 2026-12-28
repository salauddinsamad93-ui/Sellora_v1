/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  CheckCircle2,
  Bell,
  X,
  Clock,
  Truck,
  Sparkles,
  Package,
  AlertTriangle,
  RefreshCw,
  Phone,
  MessageCircle,
  MessageSquare,
  Mail,
  Send,
  Globe,
  MessagesSquare,
} from "lucide-react";
import { DEFAULT_STORE_SETTINGS } from "./config/storeConfig";
import {
  CartItem,
  CategoryId,
  CustomerAddress,
  CustomerNotificationRecord,
  CustomerReviewRecord,
  CustomerUser,
  LandingPageRecord,
  Order,
  Product,
  ProductVariant,
  ReturnRequestRecord,
  SortOption,
  StoreBanner,
  StoreInfo,
  StoreMessageRecord,
  StorePolicyKey,
} from "./types/store";
import {
  applyStoreThemeCssVariables,
  atomicAutoConfirmOrderInSupabase,
  cleanupExpiredReadNotificationsInSupabase,
  cleanupRenamedStoreThemeCache,
  createOrderInSupabase,
  createReviewInSupabase,
  createStoreMessageInSupabase,
  createStoreNotificationInSupabase,
  deleteCustomerAccountAndDataInSupabase,
  deleteOrdersInSupabase,
  deleteReturnRequestInSupabase,
  deleteReviewInSupabase,
  deleteStorageFilesByUrls,
  deleteStoreMessageInSupabase,
  deleteStoreNotificationsInSupabase,
  fetchLandingPageFromSupabase,
  fetchOrdersFromSupabase,
  fetchPlatformAiLogoUrl,
  fetchReturnRequestsFromSupabase,
  fetchReviewsFromSupabase,
  fetchStorefrontDataFromSupabase,
  fetchStoreMessagesFromSupabase,
  fetchStoreNotificationsFromSupabase,
  getProductImageUrl,
  incrementLandingPageViewsInSupabase,
  markStoreMessagesReadInSupabase,
  markStoreNotificationsReadInSupabase,
  readCachedPlatformAiLogoUrl,
  readCachedStoreTheme,
  RESOLVED_SUPABASE_URL,
  resolveCurrentTenantSlugKey,
  subscribeToStoreUpdates,
  SupabaseDiagnostics,
  updateOrderStatusInSupabase,
  updateReviewInSupabase,
  writeCachedStoreTheme,
} from "./lib/supabase";
import { normalizeBDPhone } from "./utils/formatters";
import {
  initTrackingPixels,
  mergeTrackingConfig,
  trackAddToCart,
  trackPageView,
  trackPurchase,
} from "./lib/tracking";
import { searchProducts } from "./utils/searchEngine";
import {
  AppLanguage,
  getCategoryLabel,
  getTranslations,
} from "./utils/i18n";
import Header from "./components/Header";
import Homepage from "./components/Homepage";
import SearchPage from "./components/SearchPage";
import SearchResultsPage from "./components/SearchResultsPage";
import ProductDetailPage from "./components/ProductDetailPage";
import CartDrawer from "./components/CartDrawer";
import AuthModal from "./components/AuthModal";
import CheckoutPage from "./components/CheckoutPage";
import AccountPage, {
  OrderBucketFilter,
  SubmitOrderReviewPayload,
  UpdateOrderReviewPayload,
} from "./components/AccountPage";
import RecentlyViewedPage, {
  ResolvedRecentlyViewedItem,
} from "./components/RecentlyViewedPage";
import {
  NavigationStackProvider,
  useNavigationStack,
} from "./lib/navigationStack";
import {
  StoreThemeMode,
  applyThemeModeToDocument,
  readStoredThemeMode,
  subscribeToSystemThemeChange,
  writeStoredThemeMode,
} from "./lib/theme";
import SettingsPage, {
  NotificationPrefs,
  SettingsSection,
} from "./components/SettingsPage";
import MessagesPage, { StoreNotification } from "./components/MessagesPage";
import NotificationsDrawer from "./components/NotificationsDrawer";
import StorefrontSkeleton from "./components/StorefrontSkeleton";
import BottomNav, { BottomNavTab } from "./components/BottomNav";
import ImageSearchModal from "./components/ImageSearchModal";
import SimilarProductsSheet from "./components/SimilarProductsSheet";
import PolicyModal from "./components/PolicyModal";
import LandingPageView from "./components/LandingPageView";
import OrderTrackingPage from "./components/OrderTrackingPage";
import StoreAssistantDrawer from "./components/StoreAssistantDrawer";

type ViewState =
  | "home"
  | "search"
  | "product"
  | "checkout"
  | "account"
  | "recently_viewed"
  | "settings"
  | "messages"
  | "track_order";

interface RecentlyViewedEntry {
  productId: string;
  viewedAt: string;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const STORAGE_KEYS = {
  cart: "storefront_cart",
  users: "storefront_users",
  activeUser: "storefront_active_user_id",
  recentlyViewed: "storefront_recently_viewed",
  notifications: "storefront_notifications",
  language: "storefront_language",
  notifPrefs: "storefront_notif_prefs",
  searchHistory: "storefront_search_history",
  categoryAffinity: "storefront_category_affinity",
  guestAvatar: "storefront_guest_avatar",
  wishlist: "storefront_wishlist",
};

const LEGACY_SEEDED_NOTIF_IDS = new Set([
  "notif-flash-1",
  "notif-adv-2",
  "notif-policy-3",
]);

function normalizeExternalSupportUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:")) {
    return null;
  }
  if (lower.startsWith("http://") || lower.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

function normalizeWhatsAppSupportHref(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:")) return null;
  if (lower.startsWith("http://") || lower.startsWith("https://")) {
    return trimmed;
  }
  const digits = trimmed.replace(/[^\d]/g, "");
  if (!digits) return null;
  const intl =
    digits.length === 11 && digits.startsWith("01") ? `88${digits}` : digits;
  return `https://wa.me/${intl}`;
}

function normalizeTelegramSupportHref(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:")) return null;
  if (lower.startsWith("http://") || lower.startsWith("https://")) {
    return trimmed;
  }
  const stripped = trimmed.replace(/[\s\-()]/g, "");
  if (/^\+?\d{7,15}$/.test(stripped)) {
    const digits = stripped.replace(/[^\d]/g, "");
    const intl =
      digits.length === 11 && digits.startsWith("01")
        ? `88${digits}`
        : digits;
    return `https://t.me/+${intl}`;
  }
  const handle = trimmed.replace(/^@+/, "");
  return handle ? `https://t.me/${handle}` : null;
}

function normalizeTelSupportHref(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : null;
}

function normalizeMailtoSupportHref(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || !trimmed.includes("@")) return null;
  return `mailto:${trimmed}`;
}

function loadAndPurgeRecentlyViewed(): RecentlyViewedEntry[] {
  const cutoff = Date.now() - THIRTY_DAYS_MS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.recentlyViewed);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((item): RecentlyViewedEntry | null => {
        if (
          item &&
          typeof item === "object" &&
          typeof item.productId === "string" &&
          typeof item.viewedAt === "string"
        ) {
          return { productId: item.productId, viewedAt: item.viewedAt };
        }
        return null;
      })
      .filter((entry): entry is RecentlyViewedEntry => {
        if (!entry) return false;
        const ts = new Date(entry.viewedAt).getTime();
        return !Number.isNaN(ts) && ts >= cutoff;
      });
  } catch {
    return [];
  }
}

function loadAndPurgeNotifications(): StoreNotification[] {
  const cutoff = Date.now() - THIRTY_DAYS_MS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.notifications);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const fallbackIso = new Date().toISOString();
    return (parsed as StoreNotification[])
      .filter((n) => n && !LEGACY_SEEDED_NOTIF_IDS.has(n.id))
      .map((n) => ({
        ...n,
        createdAt: n.createdAt || fallbackIso,
      }))
      .filter((n) => {
        const ts = new Date(n.createdAt!).getTime();
        return !Number.isNaN(ts) && ts >= cutoff;
      });
  } catch {
    return [];
  }
}

const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  orderUpdates: true,
  pendingReminders: true,
  flashSaleAlerts: true,
  smsAlerts: true,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getSearchHistoryStorageKey(storeKey: string): string {
  const clean = storeKey.trim().toLowerCase() || "default";
  return `vexiso_search_history_${clean}`;
}

interface NavSnapshot {
  view: ViewState;
  previousView: ViewState;
  searchPageOpen: boolean;
  searchQuery: string;
  selectedCategory: CategoryId | null;
  collectionMode: null | "flash" | "ranking" | "all";
  searchInitialSort: SortOption;
  activeProductId: string | null;
  accountInitialOrderFilter: OrderBucketFilter | null;
  expandedOrderId: string | null;
  settingsSection: SettingsSection;
  messagesSurface: "chat" | "alerts";
  cartOpen: boolean;
  notificationsOpen: boolean;
  imageSearchOpen: boolean;
  similarSourceProductId: string | null;
  policyKey: StorePolicyKey | null;
  authModalOpen: boolean;
  trackOrderCode: string;
  trackOrderPhone: string;
}

function areSnapshotsEqual(a: NavSnapshot, b: NavSnapshot): boolean {
  return (
    a.view === b.view &&
    a.previousView === b.previousView &&
    a.searchPageOpen === b.searchPageOpen &&
    a.searchQuery === b.searchQuery &&
    a.selectedCategory === b.selectedCategory &&
    a.collectionMode === b.collectionMode &&
    a.searchInitialSort === b.searchInitialSort &&
    a.activeProductId === b.activeProductId &&
    a.accountInitialOrderFilter === b.accountInitialOrderFilter &&
    a.expandedOrderId === b.expandedOrderId &&
    a.settingsSection === b.settingsSection &&
    a.messagesSurface === b.messagesSurface &&
    a.cartOpen === b.cartOpen &&
    a.notificationsOpen === b.notificationsOpen &&
    a.imageSearchOpen === b.imageSearchOpen &&
    a.similarSourceProductId === b.similarSourceProductId &&
    a.policyKey === b.policyKey &&
    a.authModalOpen === b.authModalOpen &&
    a.trackOrderCode === b.trackOrderCode &&
    a.trackOrderPhone === b.trackOrderPhone
  );
}

function StorefrontApp() {
  const nav = useNavigationStack()!;
  const [tenantSlugKey] = useState<string>(() => resolveCurrentTenantSlugKey());
  const [lpSlug, setLpSlug] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return (new URLSearchParams(window.location.search).get("lp") || "").trim();
  });
  const [landingPage, setLandingPage] = useState<LandingPageRecord | null>(null);
  const [isLoadingLandingPage, setIsLoadingLandingPage] = useState<boolean>(() =>
    Boolean(
      typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("lp")?.trim()
    )
  );
  const [landingPageError, setLandingPageError] = useState<string | null>(null);
  const viewedLpIdsRef = useRef<Set<string>>(new Set());

  const [initialCachedTheme] = useState(() =>
    readCachedStoreTheme(tenantSlugKey)
  );
  const [hasCachedTheme, setHasCachedTheme] = useState<boolean>(() =>
    Boolean(initialCachedTheme)
  );

  const [view, setView] = useState<ViewState>("home");
  const [previousView, setPreviousView] = useState<ViewState>("home");
  const [searchPageOpen, setSearchPageOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | null>(
    null
  );
  const [searchInitialSort, setSearchInitialSort] =
    useState<SortOption>("recommended");
  const [collectionMode, setCollectionMode] = useState<
    null | "flash" | "ranking" | "all"
  >(null);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [accountInitialOrderFilter, setAccountInitialOrderFilter] =
    useState<OrderBucketFilter | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>(null);
  const [messagesSurface, setMessagesSurface] = useState<"chat" | "alerts">(
    "alerts"
  );
  const [trackOrderCode, setTrackOrderCode] = useState<string>("");
  const [trackOrderPhone, setTrackOrderPhone] = useState<string>("");

  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>(STORAGE_KEYS.cart, [])
  );
  const [directCheckoutItem, setDirectCheckoutItem] = useState<CartItem | null>(
    null
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [imageSearchOpen, setImageSearchOpen] = useState(false);
  const [imageSearchSessionId, setImageSearchSessionId] = useState(0);
  const [activePolicyKey, setActivePolicyKey] = useState<StorePolicyKey | null>(
    null
  );
  const [cartDistrict, setCartDistrict] = useState("Dhaka");

  const [users, setUsers] = useState<CustomerUser[]>(() =>
    readStorage<CustomerUser[]>(STORAGE_KEYS.users, [])
  );
  const [activeUserId, setActiveUserId] = useState<string | null>(() =>
    readStorage<string | null>(STORAGE_KEYS.activeUser, null)
  );
  const [guestAvatar, setGuestAvatar] = useState<string | null>(() =>
    readStorage<string | null>(STORAGE_KEYS.guestAvatar, null)
  );

  // Live Supabase Active Store, Catalog & Banners (Theme cached per store slug to prevent color flash)
  const [activeStore, setActiveStore] = useState<StoreInfo>(() => {
    if (initialCachedTheme) {
      applyStoreThemeCssVariables(
        initialCachedTheme.primaryColor,
        initialCachedTheme.name
      );
      return {
        ...DEFAULT_STORE_SETTINGS,
        id: initialCachedTheme.id || "",
        slug: initialCachedTheme.slug || tenantSlugKey,
        name: initialCachedTheme.name || "",
        logoUrl: initialCachedTheme.logoUrl,
        primaryColor: initialCachedTheme.primaryColor,
        announcementText: initialCachedTheme.announcementText || "",
      };
    }
    return DEFAULT_STORE_SETTINGS;
  });
  const [isLoadingStore, setIsLoadingStore] = useState(true);
  const [footerLogoFailed, setFooterLogoFailed] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [banners, setBanners] = useState<StoreBanner[]>([]);
  const [themeMode, setThemeMode] = useState<StoreThemeMode>(() =>
    readStoredThemeMode()
  );
  const [aiLogoUrl, setAiLogoUrl] = useState<string | null>(() =>
    readCachedPlatformAiLogoUrl()
  );
  const [assistantOpen, setAssistantOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchPlatformAiLogoUrl().then((url) => {
      if (active && url) {
        setAiLogoUrl(url);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    applyThemeModeToDocument(themeMode);
    if (themeMode !== "system") return;
    return subscribeToSystemThemeChange(() => {
      applyThemeModeToDocument("system");
    });
  }, [themeMode]);

  const handleChangeThemeMode = useCallback((mode: StoreThemeMode) => {
    setThemeMode(mode);
    writeStoredThemeMode(mode);
    applyThemeModeToDocument(mode);
  }, []);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [supabaseDiagnostics, setSupabaseDiagnostics] =
    useState<SupabaseDiagnostics | null>(null);
  const [diagnosticDismissed, setDiagnosticDismissed] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [returnRequests, setReturnRequests] = useState<ReturnRequestRecord[]>(
    []
  );
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [storeReviews, setStoreReviews] = useState<CustomerReviewRecord[]>([]);
  const [storeMessages, setStoreMessages] = useState<StoreMessageRecord[]>([]);
  const [guestChatPhone, setGuestChatPhone] = useState<string>(() => {
    try {
      const slug = resolveCurrentTenantSlugKey();
      const raw = localStorage.getItem(`vexiso_chat_guest_${slug || "default"}`);
      if (raw) {
        const parsed = JSON.parse(raw) as { phone?: string };
        return parsed.phone || "";
      }
    } catch {
      // ignore
    }
    return "";
  });
  const [storeNotifications, setStoreNotifications] = useState<
    CustomerNotificationRecord[]
  >([]);
  const [isLoadingStoreNotifications, setIsLoadingStoreNotifications] =
    useState(false);
  const [recentlyViewedEntries, setRecentlyViewedEntries] = useState<
    RecentlyViewedEntry[]
  >(() => loadAndPurgeRecentlyViewed());
  const [notifications, setNotifications] = useState<StoreNotification[]>(() =>
    loadAndPurgeNotifications()
  );
  const [language, setLanguage] = useState<AppLanguage>(() =>
    readStorage<AppLanguage>(STORAGE_KEYS.language, "en")
  );
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>(
    () =>
      readStorage<NotificationPrefs>(
        STORAGE_KEYS.notifPrefs,
        DEFAULT_NOTIF_PREFS
      )
  );

  // Per-store Search History (loaded cleanly per active store key)
  const activeStoreHistoryKey = useMemo(
    () =>
      getSearchHistoryStorageKey(
        activeStore.id || activeStore.slug || tenantSlugKey
      ),
    [activeStore.id, activeStore.slug, tenantSlugKey]
  );

  const [searchHistory, setSearchHistory] = useState<string[]>(() => {
    const initialKey = getSearchHistoryStorageKey(
      initialCachedTheme?.id || initialCachedTheme?.slug || tenantSlugKey
    );
    const scoped = readStorage<string[] | null>(initialKey, null);
    if (Array.isArray(scoped)) return scoped;
    return readStorage<string[]>(STORAGE_KEYS.searchHistory, []);
  });
  const [categoryAffinity, setCategoryAffinity] = useState<
    Record<string, number>
  >(() => readStorage<Record<string, number>>(STORAGE_KEYS.categoryAffinity, {}));

  // Real Persisted Wishlist State
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.wishlist, [])
  );

  useEffect(() => {
    setFooterLogoFailed(false);
  }, [activeStore.logoUrl]);

  // Apply cached or fetched store theme before paint without any default cyan fallback
  useLayoutEffect(() => {
    if (activeStore.primaryColor) {
      applyStoreThemeCssVariables(activeStore.primaryColor, activeStore.name);
    } else if (activeStore.name) {
      applyStoreThemeCssVariables(undefined, activeStore.name);
    }
  }, [activeStore.primaryColor, activeStore.name]);

  const loadLiveCatalog = useCallback(async () => {
    setIsLoadingStore(true);
    setIsLoadingProducts(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const storeSlug = params.get("store");
      const storeId = params.get("store_id");
      const hostname = window.location.hostname;

      const {
        store: resolvedStore,
        products: liveProducts,
        banners: tableBanners,
        diagnostics,
      } = await fetchStorefrontDataFromSupabase({
        storeSlug,
        storeId,
        hostname,
      });

      if (
        initialCachedTheme?.id &&
        resolvedStore.id === initialCachedTheme.id &&
        initialCachedTheme.slug &&
        resolvedStore.slug &&
        initialCachedTheme.slug.toLowerCase() !== resolvedStore.slug.toLowerCase()
      ) {
        cleanupRenamedStoreThemeCache(
          resolvedStore.id,
          initialCachedTheme.slug,
          resolvedStore.slug
        );
        if (storeSlug && storeSlug.trim().toLowerCase() !== resolvedStore.slug.toLowerCase()) {
          try {
            const nextUrl = new URL(window.location.href);
            nextUrl.searchParams.set("store", resolvedStore.slug);
            window.history.replaceState(window.history.state, "", nextUrl.toString());
          } catch {
            // ignore URL update errors
          }
        }
      }

      setActiveStore(resolvedStore);
      if (
        !resolvedStore.returnPolicyEnabled &&
        (currentSnapshotRef.current.policyKey === "return" ||
          currentSnapshotRef.current.policyKey === "refund")
      ) {
        if (nav.getStackDepth() > 0) {
          nav.goBack();
        } else {
          replaceNavState({ policyKey: null });
        }
      }
      writeCachedStoreTheme(resolvedStore, [
        storeSlug,
        storeId,
        tenantSlugKey,
      ]);
      setHasCachedTheme(true);
      setSupabaseDiagnostics(diagnostics);
      setDiagnosticDismissed(false);

      // Merge banners from `banners` table with store-level `banner_url` / `banners` field
      const mergedBanners: StoreBanner[] = [...tableBanners];
      if (
        Array.isArray(resolvedStore.storeBanners) &&
        resolvedStore.storeBanners.length > 0
      ) {
        for (const sb of resolvedStore.storeBanners) {
          if (
            !mergedBanners.some(
              (b) => b.image === sb.image && b.title === sb.title
            )
          ) {
            mergedBanners.push(sb);
          }
        }
      }
      if (
        resolvedStore.bannerUrl &&
        !mergedBanners.some((b) => b.image === resolvedStore.bannerUrl)
      ) {
        mergedBanners.unshift({
          id: `store-hero-${resolvedStore.id || "main"}`,
          title: resolvedStore.bannerTitle || resolvedStore.name,
          subtitle:
            resolvedStore.bannerSubtitle || resolvedStore.tagline || undefined,
          image: resolvedStore.bannerUrl,
        });
      }

      setProducts(liveProducts);
      setBanners(mergedBanners);
    } catch (err) {
      setActiveStore(DEFAULT_STORE_SETTINGS);
      setProducts([]);
      setBanners([]);
      setSupabaseDiagnostics({
        hasUrl: Boolean(RESOLVED_SUPABASE_URL),
        hasAnonKey: true,
        urlPreview: (RESOLVED_SUPABASE_URL || "(missing)").slice(0, 25),
        storeCount: 0,
        productCount: 0,
        matchedStoreId: "",
        errorMessage:
          err instanceof Error ? err.message : "Failed to load storefront data.",
      });
    } finally {
      setIsLoadingStore(false);
      setIsLoadingProducts(false);
    }
  }, [tenantSlugKey, initialCachedTheme]);

  useEffect(() => {
    void loadLiveCatalog();
  }, [loadLiveCatalog]);

  // Live Supabase Realtime sync for store settings (return_policy_enabled, slug renames, theme, policies)
  useEffect(() => {
    const cleanStoreId = activeStore.id.trim();
    if (!cleanStoreId) return;

    const unsubscribe = subscribeToStoreUpdates(cleanStoreId, (nextStore) => {
      setActiveStore((prev) => {
        if (
          prev.id === nextStore.id &&
          prev.slug &&
          nextStore.slug &&
          prev.slug.toLowerCase() !== nextStore.slug.toLowerCase()
        ) {
          cleanupRenamedStoreThemeCache(nextStore.id, prev.slug, nextStore.slug);
          try {
            const url = new URL(window.location.href);
            if (url.searchParams.has("store")) {
              url.searchParams.set("store", nextStore.slug);
              window.history.replaceState(window.history.state, "", url.toString());
            }
          } catch {
            // ignore URL update errors
          }
        }
        return nextStore;
      });
      if (
        !nextStore.returnPolicyEnabled &&
        (currentSnapshotRef.current.policyKey === "return" ||
          currentSnapshotRef.current.policyKey === "refund")
      ) {
        if (nav.getStackDepth() > 0) {
          nav.goBack();
        } else {
          replaceNavState({ policyKey: null });
        }
      }
      writeCachedStoreTheme(nextStore, [tenantSlugKey]);
    });

    return () => {
      unsubscribe();
    };
  }, [activeStore.id, tenantSlugKey]);

  // Store-Wide Multi-Platform Tracking (Meta, TikTok, GA4, GTM, Custom Pixel)
  useEffect(() => {
    if (lpSlug || isLoadingStore || !activeStore.id) {
      return;
    }
    initTrackingPixels(mergeTrackingConfig(activeStore));
    trackPageView(`store:${activeStore.id}`);
  }, [lpSlug, isLoadingStore, activeStore]);

  // Fetch & track active Landing Page when ?lp=<slug> is present
  useEffect(() => {
    if (!lpSlug) {
      setLandingPage(null);
      setIsLoadingLandingPage(false);
      setLandingPageError(null);
      return;
    }
    if (isLoadingStore) return;
    if (!activeStore.id) {
      setLandingPage(null);
      setIsLoadingLandingPage(false);
      return;
    }

    let cancelled = false;
    setIsLoadingLandingPage(true);
    setLandingPageError(null);

    void (async () => {
      const res = await fetchLandingPageFromSupabase({
        storeId: activeStore.id,
        slug: lpSlug,
        fallbackAccentColor: activeStore.primaryColor,
      });
      if (cancelled) return;
      setLandingPage(res.landingPage);
      setLandingPageError(res.errorMessage);
      setIsLoadingLandingPage(false);

      if (res.landingPage) {
        initTrackingPixels(mergeTrackingConfig(activeStore, res.landingPage));
        trackPageView(`lp:${res.landingPage.id}:${res.landingPage.slug}`);

        if (res.landingPage.id && !viewedLpIdsRef.current.has(res.landingPage.id)) {
          viewedLpIdsRef.current.add(res.landingPage.id);
          const sessionKey = `vexiso_lp_viewed_${res.landingPage.id}`;
          let alreadyViewedInSession = false;
          try {
            alreadyViewedInSession = sessionStorage.getItem(sessionKey) === "1";
            if (!alreadyViewedInSession) {
              sessionStorage.setItem(sessionKey, "1");
            }
          } catch {
            // ignore storage errors
          }
          if (!alreadyViewedInSession) {
            void incrementLandingPageViewsInSupabase(
              res.landingPage.id,
              res.landingPage.views_count
            );
          }
        }
        if (res.landingPage.headline || activeStore.name) {
          document.title = [res.landingPage.headline, activeStore.name]
            .filter(Boolean)
            .join(" — ");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [lpSlug, isLoadingStore, activeStore.id, activeStore.primaryColor, activeStore.name]);

  const currentUser = users.find((u) => u.id === activeUserId) || null;
  const activeAvatarUrl = currentUser?.avatar || guestAvatar || null;
  const t = getTranslations(language);

  useEffect(() => {
    try {
      localStorage.removeItem("storefront_orders");
    } catch {
      // ignore
    }
  }, []);

  const loadLiveOrders = useCallback(async () => {
    if (!activeUserId && !currentUser?.mobile) {
      setOrders([]);
      setOrdersError(null);
      return;
    }
    setIsLoadingOrders(true);
    try {
      const result = await fetchOrdersFromSupabase({
        customerPhone: currentUser?.mobile,
        customerId: currentUser?.id || activeUserId || undefined,
        storeId: activeStore.id || undefined,
      });
      setOrders(result.orders);
      setOrdersError(result.errorMessage);
    } finally {
      setIsLoadingOrders(false);
    }
  }, [activeUserId, currentUser?.id, currentUser?.mobile, activeStore.id]);

  // Sync live user orders from Supabase scoped to active store & customer phone
  useEffect(() => {
    void loadLiveOrders();
  }, [loadLiveOrders]);

  const loadReturnRequests = useCallback(async () => {
    if (!activeStore.id || (!activeUserId && !currentUser?.mobile)) {
      setReturnRequests([]);
      return;
    }
    const res = await fetchReturnRequestsFromSupabase({
      storeId: activeStore.id,
      customerPhone: currentUser?.mobile,
    });
    setReturnRequests(res.requests);
  }, [activeStore.id, activeUserId, currentUser?.mobile]);

  useEffect(() => {
    void loadReturnRequests();
  }, [loadReturnRequests]);

  useEffect(() => {
    if (view === "account") {
      void loadLiveOrders();
      void loadReturnRequests();
    }
  }, [view, loadLiveOrders, loadReturnRequests]);

  const loadStoreReviews = useCallback(async () => {
    if (!activeStore.id) {
      setStoreReviews([]);
      return;
    }
    const res = await fetchReviewsFromSupabase(activeStore.id);
    setStoreReviews(res.reviews);
  }, [activeStore.id]);

  const loadStoreNotifications = useCallback(async () => {
    if (!activeStore.id) {
      setStoreNotifications([]);
      return;
    }
    setIsLoadingStoreNotifications(true);
    try {
      const res = await fetchStoreNotificationsFromSupabase({
        storeId: activeStore.id,
        customerPhone: currentUser?.mobile,
      });
      setStoreNotifications(res.notifications);
      void cleanupExpiredReadNotificationsInSupabase({
        storeId: activeStore.id,
        customerPhone: currentUser?.mobile,
      }).then((cleanup) => {
        if (cleanup.deletedIds.length > 0) {
          const expiredSet = new Set(cleanup.deletedIds);
          setStoreNotifications((prev) =>
            prev.filter((n) => !expiredSet.has(n.id))
          );
        }
      });
    } finally {
      setIsLoadingStoreNotifications(false);
    }
  }, [activeStore.id, currentUser?.mobile]);

  const activeChatPhone = currentUser?.mobile || guestChatPhone || undefined;

  const loadStoreMessages = useCallback(async () => {
    if (!activeStore.id) {
      setStoreMessages([]);
      return;
    }
    const res = await fetchStoreMessagesFromSupabase({
      storeId: activeStore.id,
      customerPhone: activeChatPhone,
    });
    setStoreMessages(res.messages);
  }, [activeStore.id, activeChatPhone]);

  useEffect(() => {
    void loadStoreReviews();
  }, [loadStoreReviews]);

  useEffect(() => {
    void loadStoreNotifications();
  }, [loadStoreNotifications]);

  useEffect(() => {
    void loadStoreMessages();
  }, [loadStoreMessages]);

  useEffect(() => {
    if (notificationsOpen) {
      void loadStoreNotifications();
    }
  }, [notificationsOpen, loadStoreNotifications]);

  // Continuous 4-second polling for Messenger Live Chat while Messages view is open
  useEffect(() => {
    if (view !== "messages" || !activeStore.id) return;
    void loadStoreMessages();
    void loadStoreNotifications();
    const timer = window.setInterval(() => {
      void loadStoreMessages();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [view, activeStore.id, loadStoreMessages, loadStoreNotifications]);

  const handleSendChatMessage = useCallback(
    async (payload: {
      customerName: string;
      customerPhone: string;
      message: string;
    }): Promise<{ ok: boolean; errorMessage?: string }> => {
      if (!activeStore.id) {
        return { ok: false, errorMessage: "Store is not loaded yet." };
      }
      const res = await createStoreMessageInSupabase({
        store_id: activeStore.id,
        customer_name: payload.customerName,
        customer_phone: payload.customerPhone,
        sender_role: "customer",
        message: payload.message,
      });
      if (!res.ok) {
        return { ok: false, errorMessage: res.errorMessage };
      }
      const nextMsg: StoreMessageRecord = res.createdMessage || {
        id: `local-${Date.now()}`,
        store_id: activeStore.id,
        customer_name: payload.customerName,
        customer_phone: payload.customerPhone,
        sender_role: "customer",
        message: payload.message,
        created_at: new Date().toISOString(),
      };
      setStoreMessages((prev) => [...prev, nextMsg]);
      return { ok: true };
    },
    [activeStore.id]
  );

  const handleMarkStoreNotificationRead = useCallback(
    (id: string) => {
      setStoreNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
      if (activeStore.id) {
        void markStoreNotificationsReadInSupabase(activeStore.id, [id]);
      }
    },
    [activeStore.id]
  );

  const handleMarkAllStoreNotificationsRead = useCallback(() => {
    const unreadIds = storeNotifications
      .filter((n) => !n.read)
      .map((n) => n.id);
    if (unreadIds.length === 0) return;
    setStoreNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (activeStore.id) {
      void markStoreNotificationsReadInSupabase(activeStore.id, unreadIds);
    }
  }, [storeNotifications, activeStore.id]);

  // Ensure any new notifications fetched while the Bell drawer is open immediately clear
  useEffect(() => {
    if (notificationsOpen && storeNotifications.some((n) => !n.read)) {
      handleMarkAllStoreNotificationsRead();
    }
  }, [
    notificationsOpen,
    storeNotifications,
    handleMarkAllStoreNotificationsRead,
  ]);

  const handleMarkUnreadChatMessagesRead = useCallback(() => {
    const unreadIds = storeMessages
      .filter((m) => m.sender_role === "seller" && m.is_read === false)
      .map((m) => m.id);
    if (unreadIds.length === 0) return;
    const idSet = new Set(unreadIds);
    setStoreMessages((prev) =>
      prev.map((m) => (idSet.has(m.id) ? { ...m, is_read: true } : m))
    );
    if (activeStore.id) {
      void markStoreMessagesReadInSupabase(activeStore.id, unreadIds);
    }
  }, [storeMessages, activeStore.id]);

  // Global "Find Similar" Sheet Source Product (triggered from PDP pill OR long-press anywhere)
  const [similarSourceProduct, setSimilarSourceProduct] =
    useState<Product | null>(null);

  const productCacheRef = useRef<Map<string, Product>>(new Map());
  useEffect(() => {
    products.forEach((p) => {
      productCacheRef.current.set(p.id, p);
    });
  }, [products]);
  if (activeProduct) {
    productCacheRef.current.set(activeProduct.id, activeProduct);
  }
  if (similarSourceProduct) {
    productCacheRef.current.set(similarSourceProduct.id, similarSourceProduct);
  }

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<"login" | "register">(
    "login"
  );
  const [checkoutAuthNotice, setCheckoutAuthNotice] = useState(false);
  const [pendingCheckoutIntent, setPendingCheckoutIntent] = useState(false);

  const currentSnapshotRef = useRef<NavSnapshot>({
    view: "home",
    previousView: "home",
    searchPageOpen: false,
    searchQuery: "",
    selectedCategory: null,
    collectionMode: null,
    searchInitialSort: "recommended",
    activeProductId: null,
    accountInitialOrderFilter: null,
    expandedOrderId: null,
    settingsSection: null,
    messagesSurface: "chat",
    cartOpen: false,
    notificationsOpen: false,
    imageSearchOpen: false,
    similarSourceProductId: null,
    policyKey: null,
    authModalOpen: false,
    trackOrderCode: "",
    trackOrderPhone: "",
  });
  currentSnapshotRef.current = {
    view,
    previousView,
    searchPageOpen,
    searchQuery,
    selectedCategory,
    collectionMode,
    searchInitialSort,
    activeProductId: activeProduct?.id || null,
    accountInitialOrderFilter,
    expandedOrderId,
    settingsSection,
    messagesSurface,
    cartOpen,
    notificationsOpen,
    imageSearchOpen,
    similarSourceProductId: similarSourceProduct?.id || null,
    policyKey: activePolicyKey,
    authModalOpen,
    trackOrderCode,
    trackOrderPhone,
  };

  const ROOT_BASE_SNAPSHOT: NavSnapshot = useMemo(
    () => ({
      view: "home",
      previousView: "home",
      searchPageOpen: false,
      searchQuery: "",
      selectedCategory: null,
      collectionMode: null,
      searchInitialSort: "recommended",
      activeProductId: null,
      accountInitialOrderFilter: null,
      expandedOrderId: null,
      settingsSection: null,
      messagesSurface: "chat",
      cartOpen: false,
      notificationsOpen: false,
      imageSearchOpen: false,
      similarSourceProductId: null,
      policyKey: null,
      authModalOpen: false,
      trackOrderCode: "",
      trackOrderPhone: "",
    }),
    []
  );

  const applyNavSnapshot = useCallback((snap: NavSnapshot) => {
    currentSnapshotRef.current = snap;
    setView(snap.view);
    setPreviousView(snap.previousView);
    setSearchPageOpen(snap.searchPageOpen);
    setSearchQuery(snap.searchQuery);
    setSelectedCategory(snap.selectedCategory);
    setCollectionMode(snap.collectionMode);
    setSearchInitialSort(snap.searchInitialSort);
    setActiveProduct(
      snap.activeProductId
        ? productCacheRef.current.get(snap.activeProductId) || null
        : null
    );
    setAccountInitialOrderFilter(snap.accountInitialOrderFilter);
    setExpandedOrderId(snap.expandedOrderId);
    setSettingsSection(snap.settingsSection ?? null);
    setMessagesSurface(snap.messagesSurface ?? "alerts");
    setCartOpen(snap.cartOpen);
    setNotificationsOpen(snap.notificationsOpen);
    setImageSearchOpen(snap.imageSearchOpen);
    setSimilarSourceProduct(
      snap.similarSourceProductId
        ? productCacheRef.current.get(snap.similarSourceProductId) || null
        : null
    );
    setActivePolicyKey(snap.policyKey ?? null);
    setAuthModalOpen(Boolean(snap.authModalOpen));
    setTrackOrderCode(snap.trackOrderCode || "");
    setTrackOrderPhone(snap.trackOrderPhone || "");
  }, []);

  // Clear isolated Buy Now item when leaving Checkout without pending auth intent
  useEffect(() => {
    if (view !== "checkout" && !authModalOpen && !pendingCheckoutIntent) {
      setDirectCheckoutItem(null);
    }
  }, [view, authModalOpen, pendingCheckoutIntent]);

  // Immediately jump to top on forward view transitions so the Footer never flashes first
  useEffect(() => {
    if (nav.isHandlingPopRef.current) return;
    if (
      view === "messages" ||
      view === "checkout" ||
      view === "account" ||
      view === "settings" ||
      view === "product" ||
      view === "recently_viewed" ||
      view === "track_order"
    ) {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [view, messagesSurface, settingsSection, nav.isHandlingPopRef]);

  nav.setSnapshotAdapter({
    getCurrentSnapshot: () => currentSnapshotRef.current,
    onRestoreSnapshot: (snap) => applyNavSnapshot(snap as NavSnapshot),
    areEqual: (a, b) => areSnapshotsEqual(a as NavSnapshot, b as NavSnapshot),
  });

  const commitRootAtDepthZero = useCallback(
    (rootSnap: NavSnapshot, scrollTop?: boolean) => {
      nav.commitRootAtDepthZero(rootSnap, scrollTop, (cleanUrl) => {
        const hadProductParam = cleanUrl.searchParams.has("product");
        const hadTrackParam =
          rootSnap.view !== "track_order" && cleanUrl.searchParams.has("track");
        if (hadProductParam || hadTrackParam) {
          cleanUrl.searchParams.delete("product");
          if (rootSnap.view !== "track_order") {
            cleanUrl.searchParams.delete("track");
            cleanUrl.searchParams.delete("phone");
          }
          return true;
        }
        return false;
      });
    },
    [nav]
  );

  const pushNavState = useCallback(
    (
      overrides: Partial<NavSnapshot>,
      options?: { scrollTop?: boolean }
    ) => {
      const next: NavSnapshot = {
        ...currentSnapshotRef.current,
        ...overrides,
      };
      nav.pushSnapshot(next, options);
    },
    [nav]
  );

  const replaceNavState = useCallback(
    (
      overrides: Partial<NavSnapshot>,
      options?: { scrollTop?: boolean }
    ) => {
      const next: NavSnapshot = {
        ...currentSnapshotRef.current,
        ...overrides,
      };
      nav.replaceSnapshot(next, options);
    },
    [nav]
  );

  const clearStackToRoot = useCallback(
    (
      overrides: Partial<NavSnapshot>,
      options?: { scrollTop?: boolean }
    ) => {
      const targetRoot: NavSnapshot = {
        ...ROOT_BASE_SNAPSHOT,
        ...overrides,
      };
      nav.clearToRoot(targetRoot, {
        scrollTop: options?.scrollTop,
        urlUpdater: (cleanUrl) => {
          const hadProductParam = cleanUrl.searchParams.has("product");
          const hadTrackParam =
            targetRoot.view !== "track_order" &&
            cleanUrl.searchParams.has("track");
          if (hadProductParam || hadTrackParam) {
            cleanUrl.searchParams.delete("product");
            if (targetRoot.view !== "track_order") {
              cleanUrl.searchParams.delete("track");
              cleanUrl.searchParams.delete("phone");
            }
            return true;
          }
          return false;
        },
      });
    },
    [ROOT_BASE_SNAPSHOT, nav]
  );

  const stepBack = useCallback(() => {
    if (nav.getStackDepth() > 0) {
      nav.goBack();
      return;
    }
    const curr = currentSnapshotRef.current;
    if (curr.authModalOpen) {
      replaceNavState({ authModalOpen: false });
      return;
    }
    if (curr.policyKey !== null) {
      replaceNavState({ policyKey: null });
      return;
    }
    if (curr.imageSearchOpen) {
      replaceNavState({ imageSearchOpen: false });
      return;
    }
    if (curr.similarSourceProductId) {
      replaceNavState({ similarSourceProductId: null });
      return;
    }
    if (curr.notificationsOpen) {
      replaceNavState({ notificationsOpen: false });
      return;
    }
    if (curr.cartOpen) {
      replaceNavState({ cartOpen: false });
      return;
    }
    if (curr.searchPageOpen) {
      replaceNavState({ searchPageOpen: false });
      return;
    }
    if (curr.settingsSection !== null) {
      replaceNavState({ settingsSection: null });
      return;
    }
    if (curr.expandedOrderId) {
      replaceNavState({ expandedOrderId: null });
      return;
    }
    if (curr.accountInitialOrderFilter !== null) {
      replaceNavState({
        accountInitialOrderFilter: null,
        expandedOrderId: null,
      });
      return;
    }
    if (curr.view === "recently_viewed" || curr.view === "settings") {
      replaceNavState({
        view: "account",
        accountInitialOrderFilter: null,
        expandedOrderId: null,
        settingsSection: null,
      });
      return;
    }
    if (curr.view !== "home") {
      commitRootAtDepthZero(ROOT_BASE_SNAPSHOT, true);
    }
  }, [nav, replaceNavState, commitRootAtDepthZero, ROOT_BASE_SNAPSHOT]);

  useEffect(() => {
    nav.initRoot(currentSnapshotRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [toastState, setToastState] = useState<{
    message: string;
    variant: "default" | "error";
  } | null>(null);
  const [activeTopBanner, setActiveTopBanner] =
    useState<StoreNotification | null>(null);
  const topBannerTimerRef = useRef<number | null>(null);
  const notifPrefsRef = useRef<NotificationPrefs>(notificationPrefs);
  notifPrefsRef.current = notificationPrefs;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart));
    } catch {
      // ignore storage quota issues
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
    } catch {
      // ignore
    }
  }, [users]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.activeUser,
        JSON.stringify(activeUserId)
      );
    } catch {
      // ignore
    }
  }, [activeUserId]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.guestAvatar,
        JSON.stringify(guestAvatar)
      );
    } catch {
      // ignore
    }
  }, [guestAvatar]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.recentlyViewed,
        JSON.stringify(recentlyViewedEntries)
      );
    } catch {
      // ignore
    }
  }, [recentlyViewedEntries]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.notifications,
        JSON.stringify(notifications)
      );
    } catch {
      // ignore
    }
  }, [notifications]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.language, JSON.stringify(language));
    } catch {
      // ignore
    }
  }, [language]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.notifPrefs,
        JSON.stringify(notificationPrefs)
      );
    } catch {
      // ignore
    }
  }, [notificationPrefs]);

  useEffect(() => {
    const stored = readStorage<string[] | null>(activeStoreHistoryKey, null);
    if (Array.isArray(stored)) {
      setSearchHistory(stored);
    }
  }, [activeStoreHistoryKey]);

  const updateStoreSearchHistory = useCallback(
    (updater: (prev: string[]) => string[]) => {
      setSearchHistory((prev) => {
        const next = updater(prev);
        try {
          localStorage.setItem(activeStoreHistoryKey, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
    },
    [activeStoreHistoryKey]
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.categoryAffinity,
        JSON.stringify(categoryAffinity)
      );
    } catch {
      // ignore
    }
  }, [categoryAffinity]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    if (currentUser?.address?.district) {
      setCartDistrict(currentUser.address.district);
    }
  }, [currentUser?.address?.district]);

  const showToast = useCallback(
    (msg: string, variant: "default" | "error" = "default") => {
      setToastState({ message: msg, variant });
      setTimeout(() => {
        setToastState((prev) => (prev?.message === msg ? null : prev));
      }, 3000);
    },
    []
  );

  const handleDeleteChatMessage = useCallback(
    async (
      messageId: string
    ): Promise<{ ok: boolean; errorMessage?: string }> => {
      if (!activeStore.id) {
        return { ok: false, errorMessage: "Store is not loaded yet." };
      }
      const res = await deleteStoreMessageInSupabase(activeStore.id, messageId);
      if (!res.ok) {
        return {
          ok: false,
          errorMessage: res.errorMessage || "Failed to delete message.",
        };
      }
      setStoreMessages((prev) => prev.filter((m) => m.id !== messageId));
      showToast(
        language === "bn" ? "মেসেজ ডিলিট করা হয়েছে" : "Message deleted"
      );
      return { ok: true };
    },
    [activeStore.id, showToast, language]
  );

  /**
   * Central Live Notification Engine:
   * Strictly respects all 4 toggles in Settings -> Notifications & Message Preferences.
   * When enabled: pushes to Messages inbox, increments unread red badge, and shows sleek top toast banner.
   * When disabled: completely suppresses that notification category.
   */
  const dispatchNotification = useCallback(
    (
      prefKey: keyof NotificationPrefs,
      notif: Omit<StoreNotification, "id" | "timeLabel" | "read" | "prefKey">
    ): boolean => {
      if (!notifPrefsRef.current[prefKey]) {
        return false;
      }

      const created: StoreNotification = {
        ...notif,
        prefKey,
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        timeLabel: "Just now",
        createdAt: new Date().toISOString(),
        read: false,
      };

      setNotifications((prev) => [created, ...prev]);
      setActiveTopBanner(created);

      if (topBannerTimerRef.current !== null) {
        window.clearTimeout(topBannerTimerRef.current);
      }
      topBannerTimerRef.current = window.setTimeout(() => {
        setActiveTopBanner((prev) => (prev?.id === created.id ? null : prev));
        topBannerTimerRef.current = null;
      }, 4500);

      return true;
    },
    []
  );

  const dismissedMsgStorageKey = useMemo(
    () => `vexiso_dismissed_msgs_${activeStore.id || tenantSlugKey}`,
    [activeStore.id, tenantSlugKey]
  );

  const [dismissedDbMessageIds, setDismissedDbMessageIds] = useState<string[]>(
    () =>
      readStorage<string[]>(
        `vexiso_dismissed_msgs_${initialCachedTheme?.id || tenantSlugKey}`,
        []
      )
  );

  useEffect(() => {
    setDismissedDbMessageIds(readStorage<string[]>(dismissedMsgStorageKey, []));
  }, [dismissedMsgStorageKey]);

  const dismissDbMessages = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      setDismissedDbMessageIds((prev) => {
        const next = Array.from(new Set([...prev, ...ids])).slice(-200);
        try {
          localStorage.setItem(dismissedMsgStorageKey, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [dismissedMsgStorageKey]
  );

  const ordersRef = useRef<Order[]>(orders);
  ordersRef.current = orders;
  const inFlightAutoConfirmRef = useRef<Set<string>>(new Set());

  // Real 12-hour atomic auto-confirm engine (runs on load + every 15 seconds)
  useEffect(() => {
    let cancelled = false;

    const runAutoConfirmPass = async () => {
      const now = Date.now();
      const eligibleOrders = ordersRef.current.filter((order) => {
        if (order.status !== "Pending (12h Window)") return false;
        const createdMs = new Date(order.created_at).getTime();
        if (Number.isNaN(createdMs)) return false;
        return now >= createdMs + 12 * 60 * 60 * 1000;
      });

      if (eligibleOrders.length === 0) return;

      let anyConfirmed = false;

      for (const order of eligibleOrders) {
        if (cancelled) break;
        const lockKey = order.db_id || order.order_id;
        if (!lockKey || inFlightAutoConfirmRef.current.has(lockKey)) continue;
        inFlightAutoConfirmRef.current.add(lockKey);

        try {
          const res = await atomicAutoConfirmOrderInSupabase(order);
          if (res.confirmed) {
            anyConfirmed = true;
            const orderCode = order.order_code || order.order_id;
            const resolvedStoreId = (
              order.store_id ||
              activeStore.id ||
              ""
            ).trim();
            const customerPhone =
              order.sender_phone ||
              order.customer_mobile ||
              currentUser?.mobile ||
              "";
            const customerName =
              order.customer_name || currentUser?.fullName || "Customer";

            setOrders((prev) =>
              prev.map((o) =>
                o.order_id === order.order_id
                  ? { ...o, status: "Confirmed" as const }
                  : o
              )
            );

            if (resolvedStoreId) {
              await Promise.all([
                createStoreNotificationInSupabase({
                  store_id: resolvedStoreId,
                  customer_phone: customerPhone,
                  title: "অর্ডার কনফার্ম হয়েছে!",
                  message: `আপনার অর্ডার #${orderCode} ১২ ঘণ্টা পূর্ণ হওয়ায় স্বয়ংক্রিয়ভাবে কনফার্ম হয়েছে।`,
                  type: "order",
                  order_id: orderCode,
                }),
                createStoreMessageInSupabase({
                  store_id: resolvedStoreId,
                  customer_name: customerName,
                  customer_phone: customerPhone,
                  sender_role: "seller",
                  message: `আপনার অর্ডার #${orderCode} ১২ ঘণ্টা পেন্ডিং সময় শেষে স্বয়ংক্রিয়ভাবে কনফার্ম করা হয়েছে। শীঘ্রই ডেলিভারির জন্য পাঠানো হবে।`,
                }),
              ]);
            }

            dispatchNotification("orderUpdates", {
              category: "order",
              title:
                language === "bn"
                  ? `অর্ডার #${orderCode} কনফার্ম হয়েছে!`
                  : `Order #${orderCode} Auto-Confirmed`,
              body:
                language === "bn"
                  ? `আপনার অর্ডার #${orderCode} ১২ ঘণ্টা পূর্ণ হওয়ায় স্বয়ংক্রিয়ভাবে কনফার্ম হয়েছে।`
                  : "Your 12-hour review window ended and your order is now Confirmed for packing and dispatch.",
              orderId: orderCode,
            });
          }
        } finally {
          inFlightAutoConfirmRef.current.delete(lockKey);
        }
      }

      if (anyConfirmed && !cancelled) {
        void loadLiveOrders();
        void loadStoreNotifications();
        void loadStoreMessages();
      }
    };

    void runAutoConfirmPass();
    const timer = window.setInterval(() => {
      void runAutoConfirmPass();
    }, 15000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    orders.length,
    activeStore.id,
    currentUser?.mobile,
    currentUser?.fullName,
    language,
    dispatchNotification,
    loadLiveOrders,
    loadStoreNotifications,
    loadStoreMessages,
  ]);

  const recordCategoryInterest = useCallback(
    (category: CategoryId, weight = 1) => {
      setCategoryAffinity((prev) => ({
        ...prev,
        [category]: (prev[category] || 0) + weight,
      }));
    },
    []
  );

  const buildCartItemFromProduct = useCallback(
    (
      product: Product,
      variant: ProductVariant | null,
      quantity: number
    ): { item: CartItem; chosenVariant: ProductVariant | null } => {
      let chosenVariant = variant || product.variants[0] || null;
      if (!chosenVariant && product.variants_tree?.options?.length) {
        const parts: string[] = [];
        const ids: string[] = [];
        let price = product.selling_price;
        let stock = product.stock;
        let img: string | undefined;
        let group = product.variants_tree;
        let depth = 0;
        while (group && group.options.length > 0 && depth < 3) {
          const opt =
            group.options.find((o) => o.stock === undefined || o.stock > 0) ||
            group.options[0];
          parts.push(`${group.group_name || "Option"}: ${opt.label}`);
          ids.push(opt.id);
          if (opt.price !== undefined) price = opt.price;
          if (opt.stock !== undefined) stock = opt.stock;
          if (opt.image_url) img = opt.image_url;
          group = opt.sub_variants as typeof group;
          depth += 1;
        }
        chosenVariant = {
          id: ids.join("__"),
          label: parts.join(" • "),
          price,
          stock,
          image_url: img,
        };
      }
      const unitPrice = chosenVariant?.price ?? product.selling_price;
      const maxStock = chosenVariant?.stock ?? product.stock;
      const key = `${product.id}__${chosenVariant?.id || "default"}`;
      const safeQty = Math.min(maxStock || 99, Math.max(1, quantity));
      const item: CartItem = {
        key,
        product_id: product.id,
        store_id: product.store_id,
        name: product.name,
        category: product.category,
        image: chosenVariant?.image_url || getProductImageUrl(product),
        visualKey: product.visualKey,
        variant_id: chosenVariant?.id || null,
        variant_label: chosenVariant?.label || "",
        unit_price: unitPrice,
        final_agreed_price: unitPrice,
        quantity: safeQty,
        max_stock: maxStock || 99,
        specs: product.specs,
      };
      return { item, chosenVariant };
    },
    []
  );

  const addItemToCart = useCallback(
    (
      product: Product,
      variant: ProductVariant | null,
      quantity: number,
      openDrawer = false
    ) => {
      const { item: nextItem, chosenVariant } = buildCartItemFromProduct(
        product,
        variant,
        quantity
      );
      const maxStock = nextItem.max_stock;

      setCart((prev) => {
        const existing = prev.find((i) => i.key === nextItem.key);
        if (existing) {
          return prev.map((i) =>
            i.key === nextItem.key
              ? {
                  ...i,
                  quantity: Math.min(maxStock || 99, i.quantity + quantity),
                }
              : i
          );
        }
        return [...prev, nextItem];
      });

      trackAddToCart(
        {
          id: product.id,
          name: product.name,
          category: product.category,
          variant: chosenVariant?.label || undefined,
          price: nextItem.unit_price,
          quantity: nextItem.quantity,
        },
        nextItem.quantity
      );

      recordCategoryInterest(product.category, 2);

      if (openDrawer) {
        pushNavState({ cartOpen: true });
      } else {
        showToast(
          language === "bn" ? "কার্টে যোগ করা হয়েছে" : "Added to Cart"
        );
      }
    },
    [
      buildCartItemFromProduct,
      showToast,
      recordCategoryInterest,
      language,
      pushNavState,
    ]
  );

  const handleUpdateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...item, quantity: Math.min(item.max_stock, nextQty) };
        })
        .filter((i): i is CartItem => i !== null)
    );
  };

  const handleRemoveCartItem = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const handleRemoveCheckoutItems = useCallback(
    (itemKeys: string[]) => {
      if (!itemKeys.length) return;
      const keySet = new Set(itemKeys);
      if (directCheckoutItem) {
        if (keySet.has(directCheckoutItem.key)) {
          setDirectCheckoutItem(null);
          stepBack();
        }
        return;
      }
      setCart((prev) => {
        const next = prev.filter((item) => !keySet.has(item.key));
        if (next.length === 0) {
          window.setTimeout(() => stepBack(), 0);
        }
        return next;
      });
    },
    [directCheckoutItem, stepBack]
  );

  const goHome = useCallback(() => {
    clearStackToRoot({}, { scrollTop: true });
  }, [clearStackToRoot]);

  const handleOpenSearchPage = useCallback(() => {
    pushNavState({
      searchPageOpen: true,
      notificationsOpen: false,
      cartOpen: false,
      imageSearchOpen: false,
      similarSourceProductId: null,
    });
  }, [pushNavState]);

  const handleDeleteSearchHistoryItem = useCallback(
    (term: string) => {
      const target = term.trim().toLowerCase();
      updateStoreSearchHistory((prev) =>
        prev.filter((item) => item.toLowerCase() !== target)
      );
    },
    [updateStoreSearchHistory]
  );

  const handleClearSearchHistory = useCallback(() => {
    updateStoreSearchHistory(() => []);
  }, [updateStoreSearchHistory]);

  const handleSearchSubmit = useCallback(
    (query: string) => {
      const clean = query.trim();
      if (!clean) return;

      updateStoreSearchHistory((prev) => {
        const normalizedLower = clean.toLowerCase();
        return [
          clean,
          ...prev.filter((item) => item.toLowerCase() !== normalizedLower),
        ].slice(0, 15);
      });

      const { exactMatches } = searchProducts(products, clean, null);
      if (exactMatches.length > 0) {
        const topCategory = exactMatches[0].category;
        recordCategoryInterest(topCategory, 2);
      }

      pushNavState(
        {
          view: "search",
          searchPageOpen: false,
          searchQuery: clean,
          selectedCategory: null,
          collectionMode: null,
          searchInitialSort: "recommended",
          notificationsOpen: false,
          cartOpen: false,
        },
        { scrollTop: true }
      );
    },
    [products, recordCategoryInterest, updateStoreSearchHistory, pushNavState]
  );

  const handleSelectCategory = useCallback(
    (category: CategoryId) => {
      recordCategoryInterest(category, 2);
      pushNavState(
        {
          view: "search",
          searchPageOpen: false,
          selectedCategory: category,
          searchQuery: "",
          collectionMode: null,
          searchInitialSort: "recommended",
        },
        { scrollTop: true }
      );
    },
    [recordCategoryInterest, pushNavState]
  );

  const handleOpenFlashSaleMore = useCallback(() => {
    pushNavState(
      {
        view: "search",
        searchPageOpen: false,
        selectedCategory: null,
        searchQuery: "",
        collectionMode: "flash",
        searchInitialSort: "recommended",
      },
      { scrollTop: true }
    );
  }, [pushNavState]);

  const handleOpenTopRankingAll = useCallback(() => {
    pushNavState(
      {
        view: "search",
        searchPageOpen: false,
        selectedCategory: null,
        searchQuery: "",
        collectionMode: "ranking",
        searchInitialSort: "top_selling",
      },
      { scrollTop: true }
    );
  }, [pushNavState]);

  const handleBrowseAllProducts = useCallback(() => {
    pushNavState(
      {
        view: "search",
        searchPageOpen: false,
        imageSearchOpen: false,
        selectedCategory: null,
        searchQuery: "",
        collectionMode: "all",
        searchInitialSort: "recommended",
      },
      { scrollTop: true }
    );
  }, [pushNavState]);

  const handleOpenProduct = useCallback(
    (product: Product) => {
      productCacheRef.current.set(product.id, product);
      recordCategoryInterest(product.category, 1);
      const nowIso = new Date().toISOString();
      setRecentlyViewedEntries((prev) =>
        [
          { productId: product.id, viewedAt: nowIso },
          ...prev.filter((entry) => entry.productId !== product.id),
        ].slice(0, 60)
      );
      const curr = currentSnapshotRef.current;
      pushNavState(
        {
          view: "product",
          previousView: curr.view === "product" ? curr.previousView : curr.view,
          activeProductId: product.id,
          searchPageOpen: false,
          cartOpen: false,
          notificationsOpen: false,
          imageSearchOpen: false,
          similarSourceProductId: null,
        },
        { scrollTop: true }
      );
    },
    [recordCategoryInterest, pushNavState]
  );

  const handleOpenProductById = useCallback(
    (productId: string) => {
      const found =
        products.find((p) => p.id === productId) ||
        productCacheRef.current.get(productId);
      if (found) {
        handleOpenProduct(found);
      }
    },
    [products, handleOpenProduct]
  );

  // Deep-link support: open Product Details directly when ?product=<productId> is in the URL
  const handledProductDeepLinkRef = useRef<string | null>(null);
  useEffect(() => {
    if (lpSlug || isLoadingProducts || typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const productParam = (params.get("product") || "").trim();
    if (!productParam) {
      handledProductDeepLinkRef.current = null;
      return;
    }

    const handleKey = `${activeStore.id || "store"}:${productParam}`;
    const matched = products.find(
      (p) => p.id === productParam || p.id.trim() === productParam
    );

    if (!matched) {
      handledProductDeepLinkRef.current = handleKey;
      return;
    }

    productCacheRef.current.set(matched.id, matched);

    // If browser reload restored a product snapshot at depth > 0 before products loaded, hydrate activeProduct
    if (
      nav.getStackDepth() > 0 &&
      currentSnapshotRef.current.view === "product" &&
      currentSnapshotRef.current.activeProductId === matched.id
    ) {
      handledProductDeepLinkRef.current = handleKey;
      setActiveProduct(matched);
      return;
    }

    if (handledProductDeepLinkRef.current === handleKey) {
      return;
    }
    handledProductDeepLinkRef.current = handleKey;

    recordCategoryInterest(matched.category, 1);
    const nowIso = new Date().toISOString();
    setRecentlyViewedEntries((prev) =>
      [
        { productId: matched.id, viewedAt: nowIso },
        ...prev.filter((entry) => entry.productId !== matched.id),
      ].slice(0, 60)
    );

    const homeUrl = new URL(window.location.href);
    homeUrl.searchParams.delete("product");
    const productUrl = new URL(window.location.href);

    const homeSnap: NavSnapshot = { ...ROOT_BASE_SNAPSHOT };
    const productSnap: NavSnapshot = {
      ...ROOT_BASE_SNAPSHOT,
      view: "product",
      previousView: "home",
      activeProductId: matched.id,
    };

    nav.pushDeepLinkPair(
      homeSnap,
      productSnap,
      homeUrl.toString(),
      productUrl.toString()
    );
  }, [
    lpSlug,
    isLoadingProducts,
    products,
    activeStore.id,
    ROOT_BASE_SNAPSHOT,
    recordCategoryInterest,
    nav,
  ]);

  // Deep-link support: open Public Order Tracking directly when ?track=<orderCode> is in the URL
  const handledTrackDeepLinkRef = useRef<string | null>(null);
  useEffect(() => {
    if (lpSlug || isLoadingStore || typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const trackParam = (params.get("track") || "").trim();
    if (!trackParam) {
      handledTrackDeepLinkRef.current = null;
      return;
    }

    const phoneParam = (params.get("phone") || "").trim();
    const handleKey = `${activeStore.id || "store"}:${trackParam}:${phoneParam}`;
    if (handledTrackDeepLinkRef.current === handleKey) {
      return;
    }
    handledTrackDeepLinkRef.current = handleKey;

    const homeUrl = new URL(window.location.href);
    homeUrl.searchParams.delete("track");
    homeUrl.searchParams.delete("phone");
    const trackUrl = new URL(window.location.href);

    const homeSnap: NavSnapshot = { ...ROOT_BASE_SNAPSHOT };
    const trackSnap: NavSnapshot = {
      ...ROOT_BASE_SNAPSHOT,
      view: "track_order",
      previousView: "home",
      trackOrderCode: trackParam,
      trackOrderPhone: phoneParam,
    };

    nav.pushDeepLinkPair(
      homeSnap,
      trackSnap,
      homeUrl.toString(),
      trackUrl.toString()
    );
  }, [
    lpSlug,
    isLoadingStore,
    activeStore.id,
    ROOT_BASE_SNAPSHOT,
    nav,
  ]);

  const handleDeleteRecentlyViewed = useCallback(
    (productIds: string[]) => {
      const idSet = new Set(productIds);
      setRecentlyViewedEntries((prev) =>
        prev.filter((entry) => !idSet.has(entry.productId))
      );
      showToast(
        language === "bn"
          ? `${productIds.length}টি প্রোডাক্ট ডিলিট করা হয়েছে`
          : `Deleted ${productIds.length} product${
              productIds.length === 1 ? "" : "s"
            }`
      );
    },
    [showToast, language]
  );

  const handleDeleteNotifications = useCallback(
    async (
      ids: string[]
    ): Promise<{ ok: boolean; errorMessage?: string }> => {
      if (ids.length === 0) return { ok: true };
      const dbIds = ids.filter(
        (id) => id && !id.startsWith("local-") && !id.startsWith("notif-")
      );
      const localIds = ids.filter(
        (id) => id.startsWith("local-") || id.startsWith("notif-")
      );

      if (dbIds.length > 0 && activeStore.id) {
        const res = await deleteStoreNotificationsInSupabase(
          activeStore.id,
          dbIds
        );
        if (!res.ok) {
          const errMsg =
            res.errorMessage ||
            (language === "bn"
              ? "নোটিফিকেশন ডিলিট করা যায়নি।"
              : "Failed to delete notifications.");
          showToast(errMsg, "error");
          return { ok: false, errorMessage: errMsg };
        }
      }

      if (localIds.length > 0) {
        dismissDbMessages(localIds);
      }
      const idSet = new Set(ids);
      setStoreNotifications((prev) => prev.filter((n) => !idSet.has(n.id)));
      setNotifications((prev) => prev.filter((n) => !idSet.has(n.id)));
      showToast(
        language === "bn"
          ? `${ids.length}টি নোটিফিকেশন মুছে ফেলা হয়েছে`
          : `Deleted ${ids.length} notification${ids.length === 1 ? "" : "s"}`
      );
      return { ok: true };
    },
    [dismissDbMessages, activeStore.id, showToast, language]
  );

  const handleClearReadNotifications = useCallback(async () => {
    const dismissedSet = new Set(dismissedDbMessageIds);
    const readIds = storeNotifications
      .filter((n) => !dismissedSet.has(n.id) && n.read)
      .map((n) => n.id);
    if (readIds.length === 0) return { ok: true };
    return handleDeleteNotifications(readIds);
  }, [dismissedDbMessageIds, storeNotifications, handleDeleteNotifications]);

  const requireAuthOrProceedCheckout = () => {
    setDirectCheckoutItem(null);
    if (!currentUser) {
      setPendingCheckoutIntent(true);
      setCheckoutAuthNotice(true);
      setAuthInitialTab("login");
      pushNavState({ authModalOpen: true, cartOpen: false });
      return;
    }
    pushNavState({ view: "checkout", cartOpen: false }, { scrollTop: true });
  };

  const handleBuyNow = (
    product: Product,
    variant: ProductVariant | null,
    quantity: number
  ) => {
    const { item } = buildCartItemFromProduct(product, variant, quantity);
    setDirectCheckoutItem(item);
    recordCategoryInterest(product.category, 2);
    if (!currentUser) {
      setPendingCheckoutIntent(true);
      setCheckoutAuthNotice(true);
      setAuthInitialTab("register");
      pushNavState({ authModalOpen: true });
      return;
    }
    pushNavState({ view: "checkout", cartOpen: false }, { scrollTop: true });
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };

  const handleLoginSuccess = (user: CustomerUser) => {
    setActiveUserId(user.id);
    setCheckoutAuthNotice(false);
    showToast(
      language === "bn"
        ? `স্বাগতম, ${user.fullName.split(" ")[0]}`
        : `Welcome back, ${user.fullName.split(" ")[0]}`
    );
    if (pendingCheckoutIntent) {
      setPendingCheckoutIntent(false);
      replaceNavState(
        { authModalOpen: false, view: "checkout", cartOpen: false },
        { scrollTop: true }
      );
    } else if (currentSnapshotRef.current.authModalOpen) {
      stepBack();
    } else {
      setAuthModalOpen(false);
    }
  };

  const handleRegisterSuccess = (newUser: CustomerUser) => {
    const userWithAvatar: CustomerUser = guestAvatar
      ? { ...newUser, avatar: guestAvatar }
      : newUser;
    setUsers((prev) => [...prev, userWithAvatar]);
    setActiveUserId(userWithAvatar.id);
    setCheckoutAuthNotice(false);
    showToast(
      language === "bn"
        ? "অ্যাকাউন্ট তৈরি ও ঠিকানা সংরক্ষিত হয়েছে"
        : "Account created & address saved"
    );
    if (pendingCheckoutIntent) {
      setPendingCheckoutIntent(false);
      replaceNavState(
        { authModalOpen: false, view: "checkout", cartOpen: false },
        { scrollTop: true }
      );
    } else if (currentSnapshotRef.current.authModalOpen) {
      stepBack();
    } else {
      setAuthModalOpen(false);
    }
  };

  const handleUpdateAvatar = (nextUrl: string) => {
    const prevAvatar = activeAvatarUrl;
    setGuestAvatar(nextUrl);
    if (activeUserId) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === activeUserId ? { ...u, avatar: nextUrl } : u
        )
      );
    }
    if (prevAvatar && prevAvatar !== nextUrl) {
      void deleteStorageFilesByUrls([prevAvatar]).then((res) => {
        if (!res.ok && res.errorMessage) {
          showToast(res.errorMessage);
        }
      });
    }
    showToast(
      language === "bn"
        ? "প্রোফাইল ছবি আপডেট হয়েছে"
        : "Profile picture updated"
    );
  };

  const handleUpdateUserProfile = (updates: {
    fullName: string;
    mobile: string;
    email: string;
  }) => {
    if (!activeUserId) return;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === activeUserId
          ? {
              ...u,
              fullName: updates.fullName,
              mobile: updates.mobile,
              email: updates.email,
            }
          : u
      )
    );
    showToast(
      language === "bn" ? "প্রোফাইল আপডেট হয়েছে" : "Profile details updated"
    );
  };

  const handleUpdateUserAddress = (nextAddress: CustomerAddress) => {
    if (!activeUserId) return;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === activeUserId ? { ...u, address: nextAddress } : u
      )
    );
    setCartDistrict(nextAddress.district);
  };

  const handleChangePassword = (currentPw: string, nextPw: string): boolean => {
    if (!currentUser || currentUser.passwordHash !== currentPw) {
      return false;
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id ? { ...u, passwordHash: nextPw } : u
      )
    );
    showToast(
      language === "bn" ? "পাসওয়ার্ড আপডেট হয়েছে" : "Password updated"
    );
    return true;
  };

  const handlePlaceOrder = async (
    order: Order
  ): Promise<{ ok: boolean; errorMessage?: string }> => {
    const resolvedStoreId = (activeStore.id || order.store_id || "").trim();
    if (!resolvedStoreId) {
      return {
        ok: false,
        errorMessage:
          "Active store_id is missing. Please reload the storefront before placing an order.",
      };
    }

    const isolatedOrder: Order = {
      ...order,
      store_id: resolvedStoreId,
    };

    const result = await createOrderInSupabase(isolatedOrder);
    if (!result.ok) {
      return {
        ok: false,
        errorMessage:
          result.errorMessage || "Failed to insert order into Supabase.",
      };
    }

    const savedOrder = result.order || isolatedOrder;
    setOrders((prev) => [
      savedOrder,
      ...prev.filter((o) => o.order_id !== savedOrder.order_id),
    ]);
    if (directCheckoutItem) {
      setDirectCheckoutItem(null);
    } else {
      setCart([]);
    }
    setOrdersError(null);

    trackPurchase(
      savedOrder.order_code || savedOrder.order_id,
      savedOrder.items,
      savedOrder.grand_total
    );

    dispatchNotification("orderUpdates", {
      category: "order",
      title:
        language === "bn"
          ? `অর্ডার #${savedOrder.order_id} প্লেস হয়েছে · পেন্ডিং (১২ ঘণ্টা)`
          : `Order #${savedOrder.order_id} Placed · Pending (12h Window)`,
      body:
        language === "bn"
          ? `আপনার ৳${savedOrder.grand_total.toLocaleString()} টাকার অর্ডারটি ১২ ঘণ্টা পর অটো-কনফার্ম হবে। এর আগে যেকোনো সময় বাতিল করতে পারবেন।`
          : `Your order of ৳${savedOrder.grand_total.toLocaleString()} will auto-confirm in 12 hours. You can cancel anytime within this window from My Orders.`,
      orderId: savedOrder.order_id,
    });

    // Also trigger 12-Hour Pending Window Reminder if enabled
    window.setTimeout(() => {
      dispatchNotification("pendingReminders", {
        category: "order",
        title:
          language === "bn"
            ? `১২ ঘণ্টা পেন্ডিং রিমাইন্ডার · #${savedOrder.order_id}`
            : `12-Hour Pending Window Active · #${savedOrder.order_id}`,
        body:
          language === "bn"
            ? "কনফার্ম হওয়ার আগে ১২ ঘণ্টার মধ্যে আমার অর্ডার থেকে ফ্রি বাতিল করার সুযোগ রয়েছে।"
            : "Reminder: You have 12 hours to review or cancel this order before it auto-confirms for packing.",
        orderId: savedOrder.order_id,
      });
    }, 700);

    return { ok: true };
  };

  const handleCancelOrder = (orderId: string) => {
    const cancelledAt = new Date().toISOString();
    setOrders((prev) =>
      prev.map((o) =>
        o.order_id === orderId && o.status === "Pending (12h Window)"
          ? {
              ...o,
              status: "Cancelled",
              cancelled_at: cancelledAt,
            }
          : o
      )
    );
    void updateOrderStatusInSupabase(orderId, {
      status: "Cancelled",
      cancelled_at: cancelledAt,
    }).then((res) => {
      if (!res.ok && res.errorMessage) {
        showToast(res.errorMessage);
        void loadLiveOrders();
      }
    });
    dispatchNotification("orderUpdates", {
      category: "order",
      title:
        language === "bn"
          ? `অর্ডার #${orderId} বাতিল হয়েছে`
          : `Order #${orderId} Cancelled`,
      body:
        language === "bn"
          ? "১২ ঘণ্টার পেন্ডিং উইন্ডোর মধ্যে আপনার অর্ডারটি সফলভাবে বাতিল হয়েছে।"
          : "Your order was successfully cancelled during the 12-hour pending window.",
      orderId,
    });
    showToast(
      language === "bn"
        ? `অর্ডার ${orderId} বাতিল করা হয়েছে`
        : `Order ${orderId} has been cancelled`
    );
  };

  const handleDeleteEligibleOrders = useCallback(
    (orderIds: string[]) => {
      const idSet = new Set(orderIds);
      const ordersToDelete = ordersRef.current.filter((o) => {
        const deletable =
          o.status === "Delivered" ||
          o.status === "Cancelled" ||
          o.status === "Returned";
        return idSet.has(o.order_id) && deletable;
      });
      const actuallyDeletedIds = ordersToDelete.map((o) => o.order_id);
      const orderCodes = ordersToDelete.map(
        (o) => o.order_code || o.order_id
      );
      const dbIds = ordersToDelete
        .map((o) => o.db_id || "")
        .filter(Boolean);

      if (actuallyDeletedIds.length === 0) return;

      const deletedSet = new Set(actuallyDeletedIds);
      setOrders((prev) => prev.filter((o) => !deletedSet.has(o.order_id)));

      void deleteOrdersInSupabase(orderCodes, {
        storeId: activeStore.id,
        dbIds,
      }).then((res) => {
        if (!res.ok) {
          showToast(res.errorMessage || "Failed to delete orders.");
          void loadLiveOrders();
          void loadReturnRequests();
          return;
        }
        const deletedReqIds = new Set(res.deletedReturnRequestIds || []);
        const deletedCodeSet = new Set(orderCodes);
        setReturnRequests((prev) =>
          prev.filter(
            (r) =>
              !(r.id && deletedReqIds.has(r.id)) &&
              !deletedCodeSet.has(r.order_code) &&
              !(r.order_id && deletedCodeSet.has(r.order_id))
          )
        );
      });

      const count = actuallyDeletedIds.length;
      showToast(
        language === "bn"
          ? `${count}টি অর্ডার ডিলিট করা হয়েছে`
          : `Deleted ${count} order${count === 1 ? "" : "s"}`
      );
    },
    [activeStore.id, showToast, language, loadLiveOrders, loadReturnRequests]
  );

  const handleReorderOrder = useCallback(
    (order: Order) => {
      if (!order.items || order.items.length === 0) return;

      setCart((prev) => {
        const nextCart = [...prev];
        order.items.forEach((item) => {
          const matchedProduct =
            products.find((p) => p.id === item.product_id) ||
            products.find(
              (p) =>
                p.name.trim().toLowerCase() === item.name.trim().toLowerCase()
            );
          const resolvedProductId =
            item.product_id || matchedProduct?.id || item.name;
          const variantKey = item.variant_id || "default";
          const key = `${resolvedProductId}__${variantKey}`;
          const maxStock = matchedProduct?.stock || 99;
          const unitPrice = item.unit_price || matchedProduct?.selling_price || 0;
          const itemImage =
            (item.image && item.image.trim()) ||
            getProductImageUrl(matchedProduct);

          const existingIdx = nextCart.findIndex((c) => c.key === key);
          if (existingIdx >= 0) {
            nextCart[existingIdx] = {
              ...nextCart[existingIdx],
              quantity: Math.min(
                maxStock,
                nextCart[existingIdx].quantity + Math.max(1, item.quantity)
              ),
            };
          } else {
            nextCart.push({
              key,
              product_id: resolvedProductId,
              store_id:
                matchedProduct?.store_id || order.store_id || activeStore.id,
              name: matchedProduct?.name || item.name,
              category: matchedProduct?.category || "Featured",
              image: itemImage,
              visualKey: matchedProduct?.visualKey,
              variant_id: item.variant_id || null,
              variant_label: item.variant_label || "",
              unit_price: unitPrice,
              final_agreed_price:
                item.final_agreed_price || unitPrice,
              quantity: Math.min(maxStock, Math.max(1, item.quantity)),
              max_stock: maxStock,
              specs: item.specs || matchedProduct?.specs || [],
            });
          }
        });
        return nextCart;
      });

      if (!currentUser) {
        setPendingCheckoutIntent(true);
        setCheckoutAuthNotice(true);
        setAuthInitialTab("login");
        pushNavState({ authModalOpen: true });
        return;
      }

      pushNavState(
        {
          view: "checkout",
          accountInitialOrderFilter: null,
          expandedOrderId: null,
          cartOpen: false,
          notificationsOpen: false,
          searchPageOpen: false,
        },
        { scrollTop: true }
      );
    },
    [products, activeStore.id, currentUser, pushNavState]
  );

  const handleSubmitOrderReview = useCallback(
    async (
      payload: SubmitOrderReviewPayload
    ): Promise<{ ok: boolean; errorMessage?: string }> => {
      const resolvedStoreId = (activeStore.id || "").trim();
      if (!resolvedStoreId) {
        return {
          ok: false,
          errorMessage: "Store information is still loading.",
        };
      }

      const res = await createReviewInSupabase({
        store_id: resolvedStoreId,
        product_id: payload.productId,
        product_name: payload.productName,
        product_image: payload.productImage,
        order_id: payload.orderId,
        customer_name: currentUser?.fullName || "Customer",
        customer_phone: currentUser?.mobile || "",
        rating: payload.rating,
        comment: payload.comment,
        media_urls: payload.mediaUrls,
      });

      if (!res.ok) {
        return { ok: false, errorMessage: res.errorMessage };
      }

      if (res.review) {
        setStoreReviews((prev) => [res.review!, ...prev]);
      } else {
        await loadStoreReviews();
      }

      showToast(t.reviewSubmitted);
      return { ok: true };
    },
    [activeStore.id, currentUser, loadStoreReviews, showToast, t.reviewSubmitted]
  );

  const handleUpdateOrderReview = useCallback(
    async (
      payload: UpdateOrderReviewPayload
    ): Promise<{ ok: boolean; errorMessage?: string }> => {
      const res = await updateReviewInSupabase(payload.reviewId, {
        rating: payload.rating,
        comment: payload.comment,
        media_urls: payload.mediaUrls,
      });

      if (!res.ok) {
        return { ok: false, errorMessage: res.errorMessage };
      }

      if (res.review) {
        setStoreReviews((prev) =>
          prev.map((rev) => (rev.id === payload.reviewId ? res.review! : rev))
        );
      } else {
        await loadStoreReviews();
      }

      showToast(t.reviewUpdated);
      return { ok: true };
    },
    [loadStoreReviews, showToast, t.reviewUpdated]
  );

  const handleDeleteOrderReview = useCallback(
    async (
      review: CustomerReviewRecord
    ): Promise<{ ok: boolean; errorMessage?: string }> => {
      const res = await deleteReviewInSupabase(review, activeStore.id);
      if (!res.ok) {
        return {
          ok: false,
          errorMessage: res.errorMessage || "Failed to delete review.",
        };
      }
      setStoreReviews((prev) => prev.filter((r) => r.id !== review.id));
      showToast(
        language === "bn" ? "রিভিউ ডিলিট করা হয়েছে" : "Review deleted"
      );
      return { ok: true };
    },
    [activeStore.id, showToast, language]
  );

  const handleDeleteReturnRequest = useCallback(
    async (
      request: ReturnRequestRecord
    ): Promise<{ ok: boolean; errorMessage?: string }> => {
      const res = await deleteReturnRequestInSupabase(request);
      if (!res.ok) {
        return {
          ok: false,
          errorMessage:
            res.errorMessage || "Failed to cancel return request.",
        };
      }
      setReturnRequests((prev) =>
        prev.filter(
          (r) =>
            !(request.id && r.id && r.id === request.id) &&
            r.order_code !== request.order_code
        )
      );
      showToast(
        language === "bn"
          ? "রিটার্ন রিকোয়েস্ট বাতিল করা হয়েছে"
          : "Return request cancelled"
      );
      return { ok: true };
    },
    [showToast, language]
  );

  const handleToggleWishlist = useCallback(
    (product: Product) => {
      const exists = wishlistIds.includes(product.id);
      if (exists) {
        setWishlistIds((prev) => prev.filter((id) => id !== product.id));
        showToast(
          language === "bn"
            ? `${product.name} উইশলিস্ট থেকে সরানো হয়েছে`
            : `Removed ${product.name} from wishlist`
        );
      } else {
        setWishlistIds((prev) => [product.id, ...prev]);
        showToast(
          language === "bn"
            ? `${product.name} উইশলিস্টে যোগ হয়েছে`
            : `Added ${product.name} to wishlist`
        );
        // Trigger live Flash Sale / Price Drop & Restock Alert if toggle is ON
        dispatchNotification("flashSaleAlerts", {
          category: "promo",
          title:
            language === "bn"
              ? `দাম কমা ও রিস্টক অ্যালার্ট চালু · ${product.name}`
              : `Price Drop & Restock Alert · ${product.name}`,
          body:
            product.stock === 0
              ? language === "bn"
                ? "পণ্যটি পুনরায় স্টকে এলে বা ফ্ল্যাশ সেলে ছাড় পেলে সাথে সাথে আপনাকে জানানো হবে।"
                : "We will notify you immediately when this item is back in stock or drops in price."
              : language === "bn"
              ? "এই পণ্যে ফ্ল্যাশ সেল বা নতুন ডিসকাউন্ট এলেই তাৎক্ষণিক অ্যালার্ট পাবেন।"
              : "You will get instant alerts whenever this wishlisted item goes on Flash Sale.",
        });
      }
    },
    [wishlistIds, showToast, language, dispatchNotification]
  );

  const handleRemoveWishlist = useCallback(
    (productId: string) => {
      setWishlistIds((prev) => prev.filter((id) => id !== productId));
      showToast(
        language === "bn"
          ? "উইশলিস্ট থেকে মুছে ফেলা হয়েছে"
          : "Removed from wishlist"
      );
    },
    [showToast, language]
  );

  const handleTriggerTestNotification = useCallback(
    (prefKey: keyof NotificationPrefs) => {
      const payloads: Record<
        keyof NotificationPrefs,
        Omit<StoreNotification, "id" | "timeLabel" | "read" | "prefKey">
      > = {
        orderUpdates: {
          category: "order",
          title:
            language === "bn"
              ? "অর্ডার স্ট্যাটাস আপডেট · প্যাকিং সম্পন্ন"
              : "Order Status Update · Ready for Dispatch",
          body:
            language === "bn"
              ? "আপনার অর্ডারটি যাচাই করে প্যাক করা হয়েছে এবং কুরিয়ারের জন্য প্রস্তুত।"
              : "Your order has been quality-checked, packed, and queued for courier handoff.",
        },
        pendingReminders: {
          category: "order",
          title:
            language === "bn"
              ? "১২ ঘণ্টা পেন্ডিং উইন্ডো রিমাইন্ডার"
              : "12-Hour Pending Window Reminder",
          body:
            language === "bn"
              ? "আপনার পেন্ডিং অর্ডারটি শীঘ্রই অটো-কনফার্ম হবে। চাইলে এখনই আমার অর্ডার থেকে বাতিল করতে পারবেন।"
              : "Your pending order will auto-confirm soon. Review or cancel anytime before the 12-hour timer ends.",
        },
        flashSaleAlerts: {
          category: "promo",
          title:
            language === "bn"
              ? "ফ্ল্যাশ সেল অ্যালার্ট · ৩৪% পর্যন্ত ছাড়!"
              : "Flash Sale Price Drop · Up to 34% Off!",
          body:
            language === "bn"
              ? "রিচার্জেবল চার্জার ফ্যান ও কটন শার্টে সীমিত সময়ের ডিসকাউন্ট শুরু হয়েছে।"
              : "Limited-stock price drops just went live on Rechargeable Charger Fans and Cotton Shirts.",
        },
        smsAlerts: {
          category: "order",
          title:
            language === "bn"
              ? "এসএমএস রাইডার ডেলিভারি আপডেট"
              : "SMS Rider Delivery Update",
          body:
            language === "bn"
              ? "ডেলিভারি রাইডার আপনার এলাকায় পার্সেল নিয়ে বের হয়েছেন। পেমেন্টের জন্য প্রস্তুত থাকুন।"
              : "Your delivery rider is out for doorstep delivery today. SMS alert sent to your BD mobile number.",
        },
      };

      dispatchNotification(prefKey, payloads[prefKey]);
    },
    [dispatchNotification, language]
  );

  const handleLogout = () => {
    setActiveUserId(null);
    setPendingCheckoutIntent(false);
    clearStackToRoot({}, { scrollTop: true });
    showToast(
      language === "bn" ? "সফলভাবে লগ আউট হয়েছে" : "Logged out successfully"
    );
  };

  const handleDeleteAccountAndData = useCallback(async (): Promise<{
    ok: boolean;
    errorMessage?: string;
  }> => {
    const phone = currentUser?.mobile || guestChatPhone || "";
    const res = await deleteCustomerAccountAndDataInSupabase({
      storeId: activeStore.id,
      customerPhone: phone,
      avatarUrl: activeAvatarUrl,
    });

    if (!res.ok) {
      return {
        ok: false,
        errorMessage:
          res.errorMessage || "Failed to delete customer account data.",
      };
    }

    const deletedUserId = activeUserId;
    if (deletedUserId) {
      setUsers((prev) => prev.filter((u) => u.id !== deletedUserId));
    }
    setActiveUserId(null);
    setGuestAvatar(null);
    setGuestChatPhone("");
    setPendingCheckoutIntent(false);
    setCheckoutAuthNotice(false);
    setStoreMessages([]);
    setStoreNotifications((prev) =>
      prev.filter((n) => n.is_broadcast === true || !n.customer_phone)
    );
    setOrders([]);
    setReturnRequests([]);
    setWishlistIds([]);

    try {
      const slugKey = activeStore.slug || tenantSlugKey || "default";
      localStorage.removeItem(`vexiso_chat_guest_${slugKey}`);
      localStorage.removeItem(`vexiso_chat_guest_${tenantSlugKey || "default"}`);
      localStorage.removeItem(
        `vexiso_read_chat_msgs_${activeStore.id || "default"}`
      );
      localStorage.removeItem(
        `vexiso_read_notifs_${activeStore.id || "default"}`
      );
    } catch {
      // ignore storage cleanup issues
    }

    clearStackToRoot({}, { scrollTop: true });
    showToast(
      language === "bn"
        ? "অ্যাকাউন্ট ও ডেটা মুছে ফেলা হয়েছে"
        : "Account and personal data deleted"
    );
    return { ok: true };
  }, [
    currentUser?.mobile,
    guestChatPhone,
    activeStore.id,
    activeStore.slug,
    activeAvatarUrl,
    activeUserId,
    tenantSlugKey,
    clearStackToRoot,
    showToast,
    language,
  ]);

  const resolvedRecentlyViewed = useMemo<ResolvedRecentlyViewedItem[]>(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    return recentlyViewedEntries
      .map((entry) => {
        const product = productMap.get(entry.productId);
        return product ? { product, viewedAt: entry.viewedAt } : null;
      })
      .filter((item): item is ResolvedRecentlyViewedItem => item !== null);
  }, [recentlyViewedEntries, products]);

  const recentlyViewedProducts = useMemo(
    () => resolvedRecentlyViewed.map((item) => item.product),
    [resolvedRecentlyViewed]
  );

  const wishlistProducts = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    return wishlistIds
      .map((id) => productMap.get(id))
      .filter((p): p is Product => Boolean(p));
  }, [wishlistIds, products]);

  const collectionTitle =
    collectionMode === "flash"
      ? t.flashSale
      : collectionMode === "ranking"
      ? t.topRanking
      : collectionMode === "all"
      ? t.browseAllProducts
      : null;

  // Dynamic Categories: store.custom_categories (if non-empty) OR split store.category by comma,
  // plus unique category values from this store's products (ZERO hardcoded categories)
  const dynamicCategories = useMemo(() => {
    const base =
      activeStore.customCategories.length > 0
        ? activeStore.customCategories
        : activeStore.storeCategories;
    const seen = new Set<string>();
    const result: string[] = [];

    const addCat = (raw: string) => {
      const clean = raw.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(clean);
      }
    };

    base.forEach(addCat);
    products.forEach((p) => {
      if (p.category) addCat(p.category);
    });

    return result;
  }, [activeStore.customCategories, activeStore.storeCategories, products]);

  // Isolate visible orders to the active store tenant
  const storeScopedOrders = useMemo(() => {
    if (!activeStore.id) return orders;
    return orders.filter(
      (o) => !o.store_id || o.store_id === activeStore.id
    );
  }, [orders, activeStore.id]);

  const submittedReturnOrderCodes = useMemo(() => {
    const codes = new Set<string>();
    returnRequests.forEach((req) => {
      if (req.order_code) codes.add(req.order_code.trim());
      if (req.order_id) codes.add(req.order_id.trim());
    });
    return codes;
  }, [returnRequests]);

  const supportChannelButtons = useMemo(() => {
    const links = activeStore.supportLinks || {};
    const list: Array<{
      id: string;
      label: string;
      href?: string;
      external?: boolean;
      icon: "phone" | "whatsapp" | "facebook" | "messenger" | "email" | "telegram" | "chat";
      onClick?: () => void;
    }> = [];

    const careHref = normalizeTelSupportHref(links.customerCare);
    if (careHref) {
      list.push({
        id: "customer_care",
        label: t.customerCareBtn,
        href: careHref,
        icon: "phone",
      });
    }

    const waHref = normalizeWhatsAppSupportHref(links.whatsapp);
    if (waHref) {
      list.push({
        id: "whatsapp",
        label: t.whatsappBtn,
        href: waHref,
        external: true,
        icon: "whatsapp",
      });
    }

    const fbHref = normalizeExternalSupportUrl(links.facebook);
    if (fbHref) {
      list.push({
        id: "facebook",
        label: t.facebookPageBtn,
        href: fbHref,
        external: true,
        icon: "facebook",
      });
    }

    const messengerHref = normalizeExternalSupportUrl(links.messenger);
    if (messengerHref) {
      list.push({
        id: "messenger",
        label: t.messengerBtn,
        href: messengerHref,
        external: true,
        icon: "messenger",
      });
    }

    const emailHref = normalizeMailtoSupportHref(links.email);
    if (emailHref) {
      list.push({
        id: "email",
        label: t.emailSupportBtn,
        href: emailHref,
        icon: "email",
      });
    }

    const tgHref = normalizeTelegramSupportHref(links.telegram);
    if (tgHref) {
      list.push({
        id: "telegram",
        label: t.telegramBtn,
        href: tgHref,
        external: true,
        icon: "telegram",
      });
    }

    if (links.liveChat) {
      list.push({
        id: "live_chat",
        label: t.liveChatBtn,
        icon: "chat",
        onClick: () =>
          pushNavState(
            {
              view: "messages",
              messagesSurface: "chat",
              cartOpen: false,
              notificationsOpen: false,
              searchPageOpen: false,
              imageSearchOpen: false,
              similarSourceProductId: null,
              policyKey: null,
              authModalOpen: false,
            },
            { scrollTop: true }
          ),
      });
    }

    return list;
  }, [activeStore.supportLinks, t, pushNavState]);

  const hasFooterContactOrDelivery = supportChannelButtons.length > 0;

  const footerColCount =
    2 +
    (dynamicCategories.length > 0 ? 1 : 0) +
    (hasFooterContactOrDelivery ? 1 : 0);

  const footerGridClass =
    footerColCount >= 4
      ? "sm:grid-cols-2 lg:grid-cols-4"
      : footerColCount === 3
      ? "sm:grid-cols-2 lg:grid-cols-3"
      : "sm:grid-cols-2";

  const visibleStoreNotifications = useMemo(() => {
    const dismissedSet = new Set(dismissedDbMessageIds);
    return storeNotifications.filter((n) => !dismissedSet.has(n.id));
  }, [storeNotifications, dismissedDbMessageIds]);

  const alertsFeed = useMemo<StoreNotification[]>(() => {
    return visibleStoreNotifications.map((n) => {
      const createdDate = new Date(n.created_at);
      const timeLabel = Number.isNaN(createdDate.getTime())
        ? "Recent"
        : createdDate.toLocaleDateString(
            language === "bn" ? "bn-BD" : "en-GB",
            {
              day: "2-digit",
              month: "short",
            }
          );
      return {
        id: n.id,
        category: n.type === "promo" ? ("promo" as const) : ("order" as const),
        title: n.title,
        body: n.message,
        timeLabel,
        createdAt: n.created_at,
        read: n.read,
        orderId: n.order_id,
        productId: n.product_id,
      };
    });
  }, [visibleStoreNotifications, language]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const unreadChatCount = useMemo(
    () =>
      storeMessages.filter(
        (m) => m.sender_role === "seller" && m.is_read === false
      ).length,
    [storeMessages]
  );
  const unreadAlertsCount = useMemo(
    () => visibleStoreNotifications.filter((n) => !n.read).length,
    [visibleStoreNotifications]
  );
  const unreadBellCount = unreadAlertsCount;
  const unreadMessagesCount = unreadChatCount + unreadAlertsCount;

  const activeBottomTab: BottomNavTab = cartOpen
    ? "cart"
    : view === "messages"
    ? "messages"
    : view === "account" || view === "settings" || view === "recently_viewed"
    ? "account"
    : "home";

  // Hide sticky bottom nav on Product Detail Page (where Add to Cart / Buy Now bar sits)
  const showBottomNav = view !== "product";

  const linkedLandingProduct = useMemo(() => {
    if (!landingPage?.product_id) return null;
    return products.find((p) => p.id === landingPage.product_id) || null;
  }, [landingPage?.product_id, products]);

  const handleExitLandingPageToStore = useCallback(() => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("lp");
      window.history.replaceState(window.history.state, "", url.toString());
    } catch {
      // ignore
    }
    setLpSlug("");
    setLandingPage(null);
    setLandingPageError(null);
    commitRootAtDepthZero(ROOT_BASE_SNAPSHOT, true);
  }, [commitRootAtDepthZero, ROOT_BASE_SNAPSHOT]);

  const handleLandingPageOrderSuccess = useCallback(
    (savedOrder: Order, customer: { name: string; phone: string }) => {
      setOrders((prev) => [
        savedOrder,
        ...prev.filter((o) => o.order_id !== savedOrder.order_id),
      ]);
      const normalizedPhone = normalizeBDPhone(customer.phone);
      const matchedUser = users.find(
        (u) => normalizeBDPhone(u.mobile) === normalizedPhone
      );
      if (matchedUser) {
        setActiveUserId(matchedUser.id);
      } else if (normalizedPhone) {
        const guestOrderUser: CustomerUser = {
          id: `lp-${normalizedPhone}`,
          store_id: activeStore.id,
          fullName: customer.name || "Customer",
          mobile: normalizedPhone,
          email: "",
          passwordHash: "",
          address: savedOrder.delivery_address,
          created_at: new Date().toISOString(),
        };
        setUsers((prev) => [
          ...prev.filter((u) => u.id !== guestOrderUser.id),
          guestOrderUser,
        ]);
        setActiveUserId(guestOrderUser.id);
      }
    },
    [users, activeStore.id]
  );

  const handleTrackLandingPageOrder = useCallback(
    (phone: string, orderCode: string) => {
      const normalizedPhone = normalizeBDPhone(phone);
      if (normalizedPhone) {
        const matched = users.find(
          (u) => normalizeBDPhone(u.mobile) === normalizedPhone
        );
        if (matched) {
          setActiveUserId(matched.id);
        }
      }
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("lp");
        if (orderCode) {
          url.searchParams.set("track", orderCode);
        }
        window.history.replaceState(window.history.state, "", url.toString());
      } catch {
        // ignore
      }
      setLpSlug("");
      setLandingPage(null);
      commitRootAtDepthZero(
        {
          ...ROOT_BASE_SNAPSHOT,
          view: "track_order",
          trackOrderCode: orderCode || "",
          trackOrderPhone: normalizedPhone || phone || "",
        },
        true
      );
    },
    [users, commitRootAtDepthZero, ROOT_BASE_SNAPSHOT]
  );

  // Prevent any default cyan/accent flash on first visit when no cached store theme exists yet
  if (!hasCachedTheme && isLoadingStore) {
    return <StorefrontSkeleton />;
  }

  // Dedicated Distraction-Free Landing Page Route (?lp=<slug>)
  if (lpSlug) {
    if (isLoadingStore || isLoadingLandingPage) {
      return <StorefrontSkeleton />;
    }

    if (landingPage) {
      return (
        <LandingPageView
          store={activeStore}
          landingPage={landingPage}
          linkedProduct={linkedLandingProduct}
          storeReviews={storeReviews}
          language={language}
          onOrderSuccess={handleLandingPageOrderSuccess}
          onTrackOrder={handleTrackLandingPageOrder}
          onBackToStore={handleExitLandingPageToStore}
        />
      );
    }

    return (
      <div className="min-h-screen bg-[#FAF9F7] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full bg-white rounded-2xl border border-zinc-200 p-7 space-y-4 shadow-xs">
          <div className="w-12 h-12 rounded-xl bg-zinc-100 text-zinc-700 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-extrabold text-zinc-950">
              {t.lpNotFoundTitle}
            </h1>
            <p className="text-sm text-zinc-600">{t.lpNotFoundDesc}</p>
            {landingPageError && (
              <p className="text-xs font-mono text-rose-600 pt-1">
                {landingPageError}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleExitLandingPageToStore}
            className="w-full h-11 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-bold text-sm transition-colors cursor-pointer"
          >
            {t.lpBackToStore}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[#f5f5f5] text-zinc-900 ${
        showBottomNav ? "pb-18 sm:pb-20" : ""
      }`}
    >
      <Header
        store={activeStore}
        isLoadingStore={isLoadingStore}
        searchQuery={searchQuery}
        aiLogoUrl={aiLogoUrl}
        language={language}
        onOpenSearchPage={handleOpenSearchPage}
        onOpenAssistant={() => setAssistantOpen(true)}
        onGoHome={goHome}
        onOpenImageSearch={() => {
          setImageSearchSessionId((s) => s + 1);
          pushNavState({ imageSearchOpen: true, notificationsOpen: false });
        }}
      />

      <div className="flex-1 min-w-0 min-h-[65dvh]">
        {/* Small Supabase Connection Diagnostic Box (Visible ONLY when URL is missing, query errors, or 0 stores returned) */}
        {!isLoadingStore &&
          !diagnosticDismissed &&
          supabaseDiagnostics &&
          (!supabaseDiagnostics.hasUrl ||
            !supabaseDiagnostics.hasAnonKey ||
            Boolean(supabaseDiagnostics.errorMessage) ||
            supabaseDiagnostics.storeCount === 0) && (
            <div className="max-w-7xl mx-auto px-3 sm:px-5 pt-3">
              <div
                role="alert"
                className="rounded-lg border border-amber-300 bg-amber-50/95 px-3.5 py-2.5 text-xs text-amber-950 shadow-xs flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-bold text-amber-950">
                      Supabase Connection Diagnostic
                    </p>
                    <p className="font-mono text-[11px] text-amber-900 break-all">
                      VITE_SUPABASE_URL (25 chars):{" "}
                      <span className="font-semibold">
                        {supabaseDiagnostics.urlPreview}
                      </span>{" "}
                      | Stores: {supabaseDiagnostics.storeCount} | Products:{" "}
                      {supabaseDiagnostics.productCount}
                    </p>
                    <p className="font-mono text-[11px] text-rose-800 break-words">
                      Error:{" "}
                      {supabaseDiagnostics.errorMessage ||
                        (supabaseDiagnostics.storeCount === 0
                          ? "0 stores returned from stores table."
                          : "Connection issue.")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void loadLiveCatalog()}
                    aria-label="Retry Supabase connection"
                    className="p-1 rounded hover:bg-amber-200/70 text-amber-900 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiagnosticDismissed(true)}
                    aria-label="Dismiss diagnostic"
                    className="p-1 rounded hover:bg-amber-200/70 text-amber-900 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

        {view === "home" && (
          <Homepage
            store={activeStore}
            products={products}
            categories={dynamicCategories}
            banners={banners}
            isLoadingProducts={isLoadingProducts}
            wishlistIds={wishlistIds}
            language={language}
            searchHistory={searchHistory}
            categoryAffinity={categoryAffinity}
            onSelectCategory={handleSelectCategory}
            onSearchQuery={handleSearchSubmit}
            onOpenFlashSaleMore={handleOpenFlashSaleMore}
            onOpenTopRankingAll={handleOpenTopRankingAll}
            onOpenProduct={handleOpenProduct}
            onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
            onToggleWishlist={handleToggleWishlist}
            onFindSimilar={(p) =>
              pushNavState({ similarSourceProductId: p.id })
            }
            onRefreshProducts={loadLiveCatalog}
          />
        )}

        {view === "search" && (
          <SearchResultsPage
            products={products}
            wishlistIds={wishlistIds}
            searchQuery={searchQuery}
            selectedCategory={selectedCategory}
            initialSort={searchInitialSort}
            collectionMode={collectionMode}
            collectionTitle={collectionTitle}
            language={language}
            onBackHome={stepBack}
            onOpenProduct={handleOpenProduct}
            onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
            onToggleWishlist={handleToggleWishlist}
            onFindSimilar={(p) =>
              pushNavState({ similarSourceProductId: p.id })
            }
          />
        )}

        {view === "product" && activeProduct && (
          <ProductDetailPage
            product={activeProduct}
            allProducts={products}
            storeReviews={storeReviews}
            wishlistIds={wishlistIds}
            language={language}
            store={activeStore}
            returnPolicyEnabled={activeStore.returnPolicyEnabled}
            onBack={stepBack}
            onAddToCart={(product, variant, qty) =>
              addItemToCart(product, variant, qty, true)
            }
            onBuyNow={handleBuyNow}
            onToggleWishlist={handleToggleWishlist}
            onFindSimilar={(p) =>
              pushNavState({ similarSourceProductId: p.id })
            }
            onOpenProduct={handleOpenProduct}
            onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
          />
        )}

        {view === "checkout" && currentUser && (
          <CheckoutPage
            store={activeStore}
            currentUser={currentUser}
            items={directCheckoutItem ? [directCheckoutItem] : cart}
            initialAdvancePayment={false}
            language={language}
            onUpdateUserAddress={handleUpdateUserAddress}
            onRemoveItems={handleRemoveCheckoutItems}
            onPlaceOrder={handlePlaceOrder}
            onOpenProductById={handleOpenProductById}
            onBackHome={() => {
              setDirectCheckoutItem(null);
              stepBack();
            }}
            onOpenAccountOrders={() => {
              setDirectCheckoutItem(null);
              clearStackToRoot(
                {
                  view: "account",
                  accountInitialOrderFilter: "all",
                  expandedOrderId: null,
                },
                { scrollTop: true }
              );
            }}
          />
        )}

        {view === "messages" && (
          <MessagesPage
            store={activeStore}
            currentUser={currentUser}
            chatMessages={storeMessages}
            unreadChatCount={unreadChatCount}
            unreadAlertsCount={unreadAlertsCount}
            guestChatPhone={guestChatPhone}
            onUpdateGuestChatIdentity={({ phone }) => {
              setGuestChatPhone(phone);
            }}
            onSendChatMessage={handleSendChatMessage}
            onMarkChatRead={handleMarkUnreadChatMessagesRead}
            onMarkAlertsRead={handleMarkAllStoreNotificationsRead}
            notifications={alertsFeed}
            language={language}
            mode={messagesSurface === "chat" ? "chat_only" : "alerts_only"}
            activeSurface={messagesSurface}
            onChangeSurface={(surface) => {
              if (surface !== messagesSurface) {
                pushNavState({ messagesSurface: surface });
              }
            }}
            onBack={stepBack}
            onMarkRead={handleMarkStoreNotificationRead}
            onMarkAllRead={handleMarkAllStoreNotificationsRead}
            onDeleteNotifications={handleDeleteNotifications}
            onClearReadNotifications={handleClearReadNotifications}
            onDeleteChatMessage={handleDeleteChatMessage}
            onOpenOrders={(orderId) => {
              pushNavState(
                {
                  view: "account",
                  accountInitialOrderFilter: "all",
                  expandedOrderId: orderId || null,
                },
                { scrollTop: true }
              );
            }}
            onOpenFlashSale={handleOpenFlashSaleMore}
            onOpenProduct={handleOpenProductById}
          />
        )}

        {view === "account" && (
          <AccountPage
            storeId={activeStore.id}
            storeName={activeStore.name}
            primaryColor={activeStore.primaryColor}
            currentUser={currentUser}
            avatarUrl={activeAvatarUrl}
            language={language}
            orders={storeScopedOrders}
            isLoadingOrders={isLoadingOrders}
            ordersError={ordersError}
            onRefreshOrders={() => {
              void loadLiveOrders();
              void loadReturnRequests();
            }}
            allProducts={products}
            customerReviews={storeReviews}
            recentlyViewedProducts={recentlyViewedProducts}
            wishlistProducts={wishlistProducts}
            initialOrderFilter={accountInitialOrderFilter}
            expandedOrderId={expandedOrderId}
            returnPolicyEnabled={activeStore.returnPolicyEnabled}
            customReturnPolicy={activeStore.customReturnPolicy}
            customRefundPolicy={activeStore.customRefundPolicy}
            submittedReturnOrderCodes={submittedReturnOrderCodes}
            returnRequests={returnRequests}
            onReturnSubmitted={(req, isUpdate) => {
              setReturnRequests((prev) => {
                const idx = prev.findIndex(
                  (r) =>
                    (req.id && r.id && r.id === req.id) ||
                    (req.order_code &&
                      r.order_code &&
                      r.order_code === req.order_code)
                );
                if (idx !== -1) {
                  const next = [...prev];
                  next[idx] = req;
                  return next;
                }
                return [req, ...prev];
              });
              showToast(
                isUpdate
                  ? t.returnRequestUpdatedSuccess
                  : t.returnRequestSuccess
              );
            }}
            onToggleExpandOrder={(nextId) => {
              if (nextId) {
                pushNavState({ expandedOrderId: nextId });
              } else if (expandedOrderId) {
                stepBack();
              }
            }}
            onReorderOrder={handleReorderOrder}
            onSubmitReview={handleSubmitOrderReview}
            onUpdateReview={handleUpdateOrderReview}
            onDeleteReview={handleDeleteOrderReview}
            onDeleteReturnRequest={handleDeleteReturnRequest}
            onUpdateAvatar={handleUpdateAvatar}
            onCancelOrder={handleCancelOrder}
            onDeleteEligibleOrders={handleDeleteEligibleOrders}
            onOpenSettings={() => {
              pushNavState(
                { view: "settings", settingsSection: null },
                { scrollTop: true }
              );
            }}
            onOpenAuth={(tab = "login") => {
              setCheckoutAuthNotice(false);
              setPendingCheckoutIntent(false);
              setAuthInitialTab(tab);
              pushNavState({ authModalOpen: true });
            }}
            onOpenProduct={handleOpenProduct}
            onOpenRecentlyViewed={() => {
              pushNavState({ view: "recently_viewed" }, { scrollTop: true });
            }}
            onOrdersFilterChange={(nextFilter) => {
              if (nextFilter === null) {
                stepBack();
                return;
              }
              if (accountInitialOrderFilter === null) {
                pushNavState({
                  view: "account",
                  accountInitialOrderFilter: nextFilter,
                  expandedOrderId: null,
                });
              } else {
                replaceNavState({
                  view: "account",
                  accountInitialOrderFilter: nextFilter,
                  expandedOrderId: null,
                });
              }
            }}
            onBack={stepBack}
            onBackOrders={stepBack}
            onRemoveWishlist={handleRemoveWishlist}
            onFindSimilar={(p) =>
              pushNavState({ similarSourceProductId: p.id })
            }
            onBackHome={goHome}
          />
        )}

        {view === "recently_viewed" && (
          <RecentlyViewedPage
            items={resolvedRecentlyViewed}
            language={language}
            onBack={stepBack}
            onOpenProduct={handleOpenProduct}
            onDeleteItems={handleDeleteRecentlyViewed}
            onStartShopping={goHome}
          />
        )}

        {view === "settings" && (
          <SettingsPage
            store={activeStore}
            currentUser={currentUser}
            avatarUrl={activeAvatarUrl}
            language={language}
            themeMode={themeMode}
            activeSection={settingsSection}
            onSelectSection={(sec) => {
              if (sec === null) {
                stepBack();
              } else {
                pushNavState({ settingsSection: sec }, { scrollTop: true });
              }
            }}
            notificationPrefs={notificationPrefs}
            onUpdateAvatar={handleUpdateAvatar}
            onChangeLanguage={(lang) => {
              setLanguage(lang);
              showToast(
                lang === "bn"
                  ? "ভাষা বাংলায় পরিবর্তন হয়েছে"
                  : "Language set to English"
              );
            }}
            onChangeThemeMode={(mode) => {
              handleChangeThemeMode(mode);
              const label =
                mode === "dark"
                  ? language === "bn"
                    ? "ডার্ক মোড চালু হয়েছে"
                    : "Dark Mode enabled"
                  : mode === "light"
                  ? language === "bn"
                    ? "লাইট মোড চালু হয়েছে"
                    : "Light Mode enabled"
                  : language === "bn"
                  ? "সিস্টেম ডিফল্ট থিম চালু হয়েছে"
                  : "System Default theme enabled";
              showToast(label);
            }}
            onUpdateNotificationPrefs={(prefs) => {
              setNotificationPrefs(prefs);
            }}
            onTriggerTestNotification={handleTriggerTestNotification}
            onUpdateProfile={handleUpdateUserProfile}
            onUpdateAddress={handleUpdateUserAddress}
            onChangePassword={handleChangePassword}
            onLogout={handleLogout}
            onDeleteAccountAndData={handleDeleteAccountAndData}
            onOpenAuth={(tab = "login") => {
              setCheckoutAuthNotice(false);
              setPendingCheckoutIntent(false);
              setAuthInitialTab(tab);
              pushNavState({ authModalOpen: true });
            }}
            unreadChatCount={unreadChatCount}
            onOpenLiveChat={() => {
              if (unreadChatCount > 0) {
                handleMarkUnreadChatMessagesRead();
              }
              pushNavState(
                { view: "messages", messagesSurface: "chat" },
                { scrollTop: true }
              );
              window.scrollTo({
                top: 0,
                behavior: "instant" as ScrollBehavior,
              });
            }}
            onBack={stepBack}
          />
        )}

        {view === "track_order" && (
          <OrderTrackingPage
            store={activeStore}
            initialOrderCode={trackOrderCode}
            initialPhone={trackOrderPhone}
            language={language}
            onBack={stepBack}
            onOrderTracked={(code) => {
              try {
                const url = new URL(window.location.href);
                url.searchParams.set("track", code);
                window.history.replaceState(
                  window.history.state,
                  "",
                  url.toString()
                );
              } catch {
                // ignore
              }
            }}
          />
        )}
      </div>

      {/* Strictly Multi-Tenant Live Seller Footer (ZERO hardcoded categories, hotlines, or emails) */}
      <footer className="mt-10 bg-white border-t border-zinc-200/80">
        <div
          className={`max-w-7xl mx-auto px-4 sm:px-5 py-8 grid ${footerGridClass} gap-6 text-sm`}
        >
          <div className="space-y-2">
            {(activeStore.logoUrl || activeStore.name) && (
              <div className="flex items-center gap-2">
                {activeStore.logoUrl && !footerLogoFailed && (
                  <img
                    src={activeStore.logoUrl}
                    alt={activeStore.name || "Store logo"}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={() => setFooterLogoFailed(true)}
                    className="h-7 w-auto max-w-[38px] object-contain rounded shrink-0"
                  />
                )}
                {activeStore.name && (
                  <p className="font-display text-lg font-extrabold text-zinc-950 border-b-2 border-brand pb-0.5">
                    {activeStore.name}
                  </p>
                )}
              </div>
            )}
            {activeStore.tagline && (
              <p className="text-zinc-500 text-xs leading-relaxed max-w-xs">
                {activeStore.tagline}
              </p>
            )}
            {activeStore.address && (
              <p className="text-zinc-500 text-xs leading-relaxed max-w-xs">
                {activeStore.address}
              </p>
            )}
          </div>

          {dynamicCategories.length > 0 && (
            <div className="space-y-2">
              <p className="font-semibold text-zinc-900 text-xs">
                {t.categoriesHeading}
              </p>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-zinc-600">
                {dynamicCategories.map((cat) => (
                  <li key={cat}>
                    <button
                      type="button"
                      onClick={() => handleSelectCategory(cat)}
                      className="hover:text-brand transition-colors text-left"
                    >
                      {getCategoryLabel(cat, language)}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {hasFooterContactOrDelivery && (
            <div className="space-y-2.5">
              <p className="font-semibold text-zinc-900 text-xs">
                {t.customerSupportHeading}
              </p>

              {supportChannelButtons.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {supportChannelButtons.map((ch) => {
                    const iconNode =
                      ch.icon === "phone" ? (
                        <Phone className="w-3.5 h-3.5 text-brand shrink-0" />
                      ) : ch.icon === "whatsapp" ? (
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : ch.icon === "facebook" ? (
                        <Globe className="w-3.5 h-3.5 text-[#1877F2] shrink-0" />
                      ) : ch.icon === "messenger" ? (
                        <MessageSquare className="w-3.5 h-3.5 text-[#0084FF] shrink-0" />
                      ) : ch.icon === "email" ? (
                        <Mail className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      ) : ch.icon === "telegram" ? (
                        <Send className="w-3.5 h-3.5 text-[#229ED9] shrink-0" />
                      ) : (
                        <MessagesSquare className="w-3.5 h-3.5 text-brand shrink-0" />
                      );

                    const pillClass =
                      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-zinc-200 bg-[#fafafa] hover:border-brand hover:bg-brand/10 text-xs font-semibold text-zinc-800 hover:text-brand transition-colors whitespace-nowrap";

                    if (ch.onClick) {
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={ch.onClick}
                          className={pillClass}
                        >
                          {iconNode}
                          <span>{ch.label}</span>
                        </button>
                      );
                    }

                    return (
                      <a
                        key={ch.id}
                        href={ch.href}
                        target={ch.external ? "_blank" : undefined}
                        rel={ch.external ? "noopener noreferrer" : undefined}
                        className={pillClass}
                      >
                        {iconNode}
                        <span>{ch.label}</span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Legal & Store Policies Links (5 Dynamic Store Policies) */}
          <div className="space-y-2">
            <p className="font-semibold text-zinc-900 text-xs">
              {t.legalPoliciesHeading}
            </p>
            <ul className="space-y-1.5 text-xs text-zinc-600">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    pushNavState(
                      {
                        view: "track_order",
                        previousView:
                          view === "track_order" ? previousView : view,
                        trackOrderCode: "",
                        trackOrderPhone: "",
                        policyKey: null,
                        cartOpen: false,
                        notificationsOpen: false,
                        searchPageOpen: false,
                      },
                      { scrollTop: true }
                    );
                  }}
                  className="font-semibold text-brand hover:underline transition-colors text-left cursor-pointer"
                >
                  {t.trackOrderNav}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => pushNavState({ policyKey: "terms" })}
                  className="hover:text-brand transition-colors text-left"
                >
                  {t.termsAndConditions}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => pushNavState({ policyKey: "privacy" })}
                  className="hover:text-brand transition-colors text-left"
                >
                  {t.privacyPolicy}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => pushNavState({ policyKey: "shipping" })}
                  className="hover:text-brand transition-colors text-left"
                >
                  {t.shippingDeliveryPolicy}
                </button>
              </li>
              {activeStore.returnPolicyEnabled && (
                <>
                  <li>
                    <button
                      type="button"
                      onClick={() => pushNavState({ policyKey: "return" })}
                      className="hover:text-brand transition-colors text-left"
                    >
                      {t.returnPolicy}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => pushNavState({ policyKey: "refund" })}
                      className="hover:text-brand transition-colors text-left"
                    >
                      {t.refundPolicy}
                    </button>
                  </li>
                </>
              )}
            </ul>
          </div>
        </div>
        <div className="border-t border-zinc-100 py-3.5 px-4 sm:px-5 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()}
          {activeStore.name ? ` ${activeStore.name}.` : ""}{" "}
          {t.allRightsReserved}
        </div>
      </footer>

      {/* Sticky Bottom Navigation Bar (4 Clean Tabs) */}
      {showBottomNav && (
        <BottomNav
          activeTab={activeBottomTab}
          unreadMessagesCount={unreadAlertsCount}
          cartCount={cartCount}
          language={language}
          onSelectHome={goHome}
          onSelectMessages={() => {
            if (unreadAlertsCount > 0) {
              handleMarkAllStoreNotificationsRead();
            }
            const noOverlayOpen =
              !cartOpen &&
              !notificationsOpen &&
              !searchPageOpen &&
              !imageSearchOpen &&
              !similarSourceProduct &&
              !activePolicyKey &&
              !authModalOpen;
            if (view === "messages" && noOverlayOpen) {
              if (messagesSurface !== "alerts") {
                pushNavState({ messagesSurface: "alerts" }, { scrollTop: true });
              }
              window.scrollTo({
                top: 0,
                behavior: "instant" as ScrollBehavior,
              });
              return;
            }
            pushNavState(
              {
                view: "messages",
                messagesSurface: "alerts",
                cartOpen: false,
                notificationsOpen: false,
                searchPageOpen: false,
                imageSearchOpen: false,
                similarSourceProductId: null,
                policyKey: null,
                authModalOpen: false,
              },
              { scrollTop: true }
            );
            window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
          }}
          onSelectCart={() => {
            if (!cartOpen) {
              pushNavState({
                cartOpen: true,
                notificationsOpen: false,
                searchPageOpen: false,
                imageSearchOpen: false,
                similarSourceProductId: null,
                policyKey: null,
                authModalOpen: false,
              });
            }
          }}
          onSelectAccount={() => {
            const noOverlayOpen =
              !cartOpen &&
              !notificationsOpen &&
              !searchPageOpen &&
              !imageSearchOpen &&
              !similarSourceProduct &&
              !activePolicyKey &&
              !authModalOpen;
            if (view === "account" && noOverlayOpen) {
              if (accountInitialOrderFilter !== null || expandedOrderId !== null) {
                pushNavState(
                  { accountInitialOrderFilter: null, expandedOrderId: null },
                  { scrollTop: true }
                );
              } else {
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
              return;
            }
            pushNavState(
              {
                view: "account",
                accountInitialOrderFilter: null,
                expandedOrderId: null,
                cartOpen: false,
                notificationsOpen: false,
                searchPageOpen: false,
                imageSearchOpen: false,
                similarSourceProductId: null,
                policyKey: null,
                authModalOpen: false,
              },
              { scrollTop: true }
            );
          }}
        />
      )}

      {/* Dedicated Full-Screen Search Page */}
      {searchPageOpen && (
        <SearchPage
          products={products}
          initialQuery={searchQuery}
          searchHistory={searchHistory}
          language={language}
          onBack={stepBack}
          onSubmitSearch={handleSearchSubmit}
          onDeleteHistoryItem={handleDeleteSearchHistoryItem}
          onClearHistory={handleClearSearchHistory}
          onOpenImageSearch={() => {
            setImageSearchSessionId((s) => s + 1);
            pushNavState({ imageSearchOpen: true });
          }}
        />
      )}

      {/* Isolated Session-Only Store AI Shopping Assistant Drawer */}
      <StoreAssistantDrawer
        isOpen={assistantOpen}
        store={activeStore}
        aiLogoUrl={aiLogoUrl}
        language={language}
        onClose={() => setAssistantOpen(false)}
        onOpenLiveChat={() => {
          if (unreadChatCount > 0) {
            handleMarkUnreadChatMessagesRead();
          }
          pushNavState(
            { view: "messages", messagesSurface: "chat" },
            { scrollTop: true }
          );
          window.scrollTo({
            top: 0,
            behavior: "instant" as ScrollBehavior,
          });
        }}
        onConfirmOrderAction={handlePlaceOrder}
      />

      {/* Customer In-App Notification Drawer (Supabase store_notifications) */}
      <NotificationsDrawer
        isOpen={notificationsOpen}
        notifications={visibleStoreNotifications}
        isLoading={isLoadingStoreNotifications}
        language={language}
        onClose={stepBack}
        onRefresh={() => void loadStoreNotifications()}
        onMarkRead={handleMarkStoreNotificationRead}
        onMarkAllRead={handleMarkAllStoreNotificationsRead}
        onDeleteNotifications={handleDeleteNotifications}
        onClearReadNotifications={handleClearReadNotifications}
        onOpenOrderNotification={(orderId) => {
          replaceNavState(
            {
              notificationsOpen: false,
              searchPageOpen: false,
              cartOpen: false,
              view: "account",
              accountInitialOrderFilter: "all",
              expandedOrderId: orderId || null,
            },
            { scrollTop: true }
          );
        }}
        onOpenProductNotification={(productId) => {
          if (productId) {
            const found =
              products.find((p) => p.id === productId) ||
              productCacheRef.current.get(productId);
            if (found) {
              productCacheRef.current.set(found.id, found);
              replaceNavState(
                {
                  view: "product",
                  previousView: view === "product" ? previousView : view,
                  activeProductId: found.id,
                  notificationsOpen: false,
                  searchPageOpen: false,
                  cartOpen: false,
                  imageSearchOpen: false,
                  similarSourceProductId: null,
                },
                { scrollTop: true }
              );
              return;
            }
          }
          stepBack();
        }}
      />

      {/* Forgiving AI-Style Image Search Modal (Opened via Header Camera Icon) */}
      <ImageSearchModal
        isOpen={imageSearchOpen}
        sessionId={imageSearchSessionId}
        products={products}
        wishlistIds={wishlistIds}
        language={language}
        onClose={stepBack}
        onOpenProduct={handleOpenProduct}
        onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
        onToggleWishlist={handleToggleWishlist}
        onBrowseAll={handleBrowseAllProducts}
      />

      {/* Global "Similar Products" Sheet (Triggered via PDP Find Similar Pill OR Long-Press Anywhere) */}
      <SimilarProductsSheet
        sourceProduct={similarSourceProduct}
        allProducts={products}
        wishlistIds={wishlistIds}
        language={language}
        onClose={stepBack}
        onOpenProduct={handleOpenProduct}
        onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
        onToggleWishlist={handleToggleWishlist}
      />

      {/* Slide-Over Cart Drawer */}
      <CartDrawer
        store={activeStore}
        isOpen={cartOpen}
        items={cart}
        language={language}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onOpenProductById={handleOpenProductById}
        onClose={stepBack}
        onProceedCheckout={requireAuthOrProceedCheckout}
      />

      {/* Storefront Footer Legal Policy Modal */}
      <PolicyModal
        isOpen={activePolicyKey !== null}
        policyKey={activePolicyKey}
        store={activeStore}
        language={language}
        onClose={stepBack}
      />

      {/* Mandatory Login / Registration Modal */}
      <AuthModal
        store={activeStore}
        isOpen={authModalOpen}
        initialTab={authInitialTab}
        checkoutRequiredNotice={checkoutAuthNotice}
        existingUsers={users}
        onClose={() => {
          setPendingCheckoutIntent(false);
          setCheckoutAuthNotice(false);
          stepBack();
        }}
        onLoginSuccess={handleLoginSuccess}
        onRegisterSuccess={handleRegisterSuccess}
      />

      {/* Sleek Top In-App Notification Toast Banner (Strictly respects Settings toggles) */}
      {activeTopBanner && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-3 left-3 right-3 sm:left-auto sm:right-5 sm:w-[380px] z-[75] bg-white border border-brand/30 rounded-xl shadow-2xl p-3 flex items-start gap-2.5 transition-all"
        >
          <button
            type="button"
            onClick={() => {
              setNotifications((prev) =>
                prev.map((n) =>
                  n.id === activeTopBanner.id ? { ...n, read: true } : n
                )
              );
              setActiveTopBanner(null);
              pushNavState(
                {
                  view: "messages",
                  messagesSurface: "alerts",
                  cartOpen: false,
                  notificationsOpen: false,
                  searchPageOpen: false,
                  imageSearchOpen: false,
                  similarSourceProductId: null,
                  policyKey: null,
                  authModalOpen: false,
                },
                { scrollTop: true }
              );
            }}
            className="flex-1 min-w-0 flex items-start gap-2.5 text-left"
          >
            <span className="w-9 h-9 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0 mt-0.5">
              {activeTopBanner.prefKey === "pendingReminders" ? (
                <Clock className="w-4 h-4" />
              ) : activeTopBanner.prefKey === "smsAlerts" ? (
                <Truck className="w-4 h-4" />
              ) : activeTopBanner.prefKey === "flashSaleAlerts" ? (
                <Sparkles className="w-4 h-4" />
              ) : activeTopBanner.category === "order" ? (
                <Package className="w-4 h-4" />
              ) : (
                <Bell className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-zinc-950 line-clamp-1">
                {activeTopBanner.title}
              </p>
              <p className="text-[11px] text-zinc-600 line-clamp-2 leading-snug mt-0.5">
                {activeTopBanner.body}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTopBanner(null)}
            aria-label="Dismiss notification"
            className="w-7 h-7 rounded-md hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Non-intrusive Action Toast (positioned cleanly above BottomNav & Drawers) */}
      {toastState && (
        <div
          role={toastState.variant === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`fixed bottom-20 left-3 right-3 sm:left-auto sm:right-5 z-[95] px-4 py-3 rounded-lg shadow-xl flex items-center gap-2.5 text-sm font-medium max-w-md sm:w-auto ${
            toastState.variant === "error"
              ? "bg-rose-600 text-white border border-rose-700"
              : "bg-zinc-950 text-white"
          }`}
        >
          {toastState.variant === "error" ? (
            <AlertTriangle className="w-4 h-4 text-white shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
          )}
          <span className="truncate">{toastState.message}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <NavigationStackProvider>
      <StorefrontApp />
    </NavigationStackProvider>
  );
}
