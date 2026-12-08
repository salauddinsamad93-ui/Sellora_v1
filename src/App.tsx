/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { CheckCircle2, Bell, X, Clock, Truck, Sparkles, Package, AlertTriangle, RefreshCw } from "lucide-react";
import { DEFAULT_STORE_SETTINGS } from "./config/storeConfig";
import {
  CartItem,
  CategoryId,
  CustomerAddress,
  CustomerUser,
  Order,
  Product,
  ProductVariant,
  SortOption,
  StoreBanner,
  StoreInfo,
} from "./types/store";
import {
  createOrderInSupabase,
  deleteOrdersInSupabase,
  fetchOrdersFromSupabase,
  fetchStorefrontDataFromSupabase,
  getContrastTextColor,
  SupabaseDiagnostics,
  updateOrderStatusInSupabase,
} from "./lib/supabase";
import { formatTaka } from "./utils/formatters";
import { searchProducts } from "./utils/searchEngine";
import {
  AppLanguage,
  getCategoryLabel,
  getTranslations,
} from "./utils/i18n";
import Header from "./components/Header";
import Homepage from "./components/Homepage";
import SearchResultsPage from "./components/SearchResultsPage";
import ProductDetailPage from "./components/ProductDetailPage";
import CartDrawer from "./components/CartDrawer";
import AuthModal from "./components/AuthModal";
import CheckoutPage from "./components/CheckoutPage";
import AccountPage, { OrderBucketFilter } from "./components/AccountPage";
import RecentlyViewedPage, {
  ResolvedRecentlyViewedItem,
} from "./components/RecentlyViewedPage";
import SettingsPage, { NotificationPrefs } from "./components/SettingsPage";
import MessagesPage, { StoreNotification } from "./components/MessagesPage";
import BottomNav, { BottomNavTab } from "./components/BottomNav";
import ImageSearchModal from "./components/ImageSearchModal";
import SimilarProductsSheet from "./components/SimilarProductsSheet";

type ViewState =
  | "home"
  | "search"
  | "product"
  | "checkout"
  | "account"
  | "recently_viewed"
  | "settings"
  | "messages";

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

export default function App() {
  const [view, setView] = useState<ViewState>("home");
  const [previousView, setPreviousView] = useState<ViewState>("home");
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

  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>(STORAGE_KEYS.cart, [])
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [imageSearchOpen, setImageSearchOpen] = useState(false);
  const [cartDistrict, setCartDistrict] = useState("Dhaka");
  const [advancePaymentEnabled, setAdvancePaymentEnabled] = useState(false);

  const [users, setUsers] = useState<CustomerUser[]>(() =>
    readStorage<CustomerUser[]>(STORAGE_KEYS.users, [])
  );
  const [activeUserId, setActiveUserId] = useState<string | null>(() =>
    readStorage<string | null>(STORAGE_KEYS.activeUser, null)
  );
  const [guestAvatar, setGuestAvatar] = useState<string | null>(() =>
    readStorage<string | null>(STORAGE_KEYS.guestAvatar, null)
  );
  // Live Supabase Active Store, Catalog & Banners (Never cached in localStorage; ZERO mock/fallback arrays)
  const [activeStore, setActiveStore] = useState<StoreInfo>(
    DEFAULT_STORE_SETTINGS
  );
  const [isLoadingStore, setIsLoadingStore] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [banners, setBanners] = useState<StoreBanner[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [supabaseDiagnostics, setSupabaseDiagnostics] =
    useState<SupabaseDiagnostics | null>(null);
  const [diagnosticDismissed, setDiagnosticDismissed] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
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

  // Silent Background Personalization State (Hidden from UI — powers Homepage "Just For You")
  const [searchHistory, setSearchHistory] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.searchHistory, [])
  );
  const [categoryAffinity, setCategoryAffinity] = useState<
    Record<string, number>
  >(() => readStorage<Record<string, number>>(STORAGE_KEYS.categoryAffinity, {}));

  // Real Persisted Wishlist State
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.wishlist, [])
  );

  // Dynamically apply the loaded store's theme_color / primary_color and contrast text color across the storefront
  useEffect(() => {
    const root = document.documentElement;
    const themeColor = activeStore.primaryColor || "#00E5FF";
    const fgColor = getContrastTextColor(themeColor);
    root.style.setProperty("--store-primary", themeColor);
    root.style.setProperty(
      "--store-primary-hover",
      `color-mix(in srgb, ${themeColor} 86%, black)`
    );
    root.style.setProperty("--store-primary-fg", fgColor);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", themeColor);
    }

    const displayTitle = activeStore.name.trim();
    if (displayTitle) {
      document.title = displayTitle;
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) {
        ogTitle.setAttribute("content", displayTitle);
      }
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

      setActiveStore(resolvedStore);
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
        hasUrl: false,
        hasAnonKey: false,
        urlPreview: ((import.meta.env.VITE_SUPABASE_URL || "").trim() || "(missing)").slice(0, 25),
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
  }, []);

  useEffect(() => {
    void loadLiveCatalog();
  }, [loadLiveCatalog]);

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

  useEffect(() => {
    if (view === "account") {
      void loadLiveOrders();
    }
  }, [view, loadLiveOrders]);

  // Global "Find Similar" Sheet Source Product (triggered from PDP pill OR long-press anywhere)
  const [similarSourceProduct, setSimilarSourceProduct] =
    useState<Product | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<"login" | "register">(
    "login"
  );
  const [checkoutAuthNotice, setCheckoutAuthNotice] = useState(false);
  const [pendingCheckoutIntent, setPendingCheckoutIntent] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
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
    try {
      localStorage.setItem(
        STORAGE_KEYS.searchHistory,
        JSON.stringify(searchHistory)
      );
    } catch {
      // ignore
    }
  }, [searchHistory]);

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

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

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

  // Auto-confirm any pending order whose 12-hour window has elapsed (and fire live notifications)
  useEffect(() => {
    const checkAutoConfirm = () => {
      const nowMs = Date.now();
      const newlyConfirmedIds: string[] = [];
      setOrders((prev) => {
        let changed = false;
        const next = prev.map((order) => {
          if (order.status !== "Pending (12h Window)") return order;
          const deadlineMs = order.pending_until
            ? new Date(order.pending_until).getTime()
            : new Date(order.created_at).getTime() + 12 * 60 * 60 * 1000;
          if (nowMs >= deadlineMs) {
            changed = true;
            newlyConfirmedIds.push(order.order_id);
            return { ...order, status: "Confirmed" as const };
          }
          return order;
        });
        return changed ? next : prev;
      });

      newlyConfirmedIds.forEach((orderId) => {
        dispatchNotification("orderUpdates", {
          category: "order",
          title: `Order #${orderId} Auto-Confirmed`,
          body: "Your 12-hour review window ended and your order is now Confirmed for packing and dispatch.",
          orderId,
        });
        dispatchNotification("smsAlerts", {
          category: "order",
          title: `SMS Rider Dispatch Queued · #${orderId}`,
          body: "Courier pickup SMS alert has been queued for your registered BD mobile number.",
          orderId,
        });
      });
    };

    checkAutoConfirm();
    const timer = window.setInterval(checkAutoConfirm, 30000);
    return () => window.clearInterval(timer);
  }, [dispatchNotification]);

  const recordCategoryInterest = useCallback(
    (category: CategoryId, weight = 1) => {
      setCategoryAffinity((prev) => ({
        ...prev,
        [category]: (prev[category] || 0) + weight,
      }));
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
      const chosenVariant = variant || product.variants[0] || null;
      const unitPrice = chosenVariant?.price ?? product.selling_price;
      const maxStock = chosenVariant?.stock ?? product.stock;
      const key = `${product.id}__${chosenVariant?.id || "default"}`;

      setCart((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          return prev.map((i) =>
            i.key === key
              ? {
                  ...i,
                  quantity: Math.min(maxStock || 99, i.quantity + quantity),
                }
              : i
          );
        }
        const nextItem: CartItem = {
          key,
          product_id: product.id,
          store_id: product.store_id,
          name: product.name,
          category: product.category,
          image: product.images[0] || "",
          visualKey: product.visualKey,
          variant_id: chosenVariant?.id || null,
          variant_label: chosenVariant?.label || "",
          unit_price: unitPrice,
          final_agreed_price: unitPrice,
          quantity: Math.min(maxStock || 99, Math.max(1, quantity)),
          max_stock: maxStock || 99,
          specs: product.specs,
        };
        return [...prev, nextItem];
      });

      recordCategoryInterest(product.category, 2);

      if (openDrawer) {
        setCartOpen(true);
      } else {
        showToast(
          language === "bn"
            ? `${product.name} কার্টে যোগ হয়েছে`
            : `Added ${product.name} to cart`
        );
      }
    },
    [showToast, recordCategoryInterest, language]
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

  const goHome = () => {
    setSearchQuery("");
    setSelectedCategory(null);
    setCollectionMode(null);
    setSearchInitialSort("recommended");
    setActiveProduct(null);
    setAccountInitialOrderFilter(null);
    setView("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSearchSubmit = (query: string) => {
    const clean = query.trim();
    if (!clean) return;

    // Silently record search keyword & matching categories in background for Homepage personalization
    setSearchHistory((prev) => {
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

    setSearchQuery(clean);
    setSelectedCategory(null);
    setCollectionMode(null);
    setSearchInitialSort("recommended");
    setView("search");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectCategory = (category: CategoryId) => {
    recordCategoryInterest(category, 2);
    setSelectedCategory(category);
    setSearchQuery("");
    setCollectionMode(null);
    setSearchInitialSort("recommended");
    setView("search");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenFlashSaleMore = () => {
    setSelectedCategory(null);
    setSearchQuery("");
    setCollectionMode("flash");
    setSearchInitialSort("recommended");
    setView("search");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenTopRankingAll = () => {
    setSelectedCategory(null);
    setSearchQuery("");
    setCollectionMode("ranking");
    setSearchInitialSort("top_selling");
    setView("search");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBrowseAllProducts = () => {
    setSelectedCategory(null);
    setSearchQuery("");
    setCollectionMode("all");
    setSearchInitialSort("recommended");
    setView("search");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenProduct = (product: Product) => {
    setPreviousView(view === "product" ? previousView : view);
    setActiveProduct(product);
    recordCategoryInterest(product.category, 1);
    // Automatically track Recently Viewed products with ISO viewedAt timestamp
    const nowIso = new Date().toISOString();
    setRecentlyViewedEntries((prev) =>
      [
        { productId: product.id, viewedAt: nowIso },
        ...prev.filter((entry) => entry.productId !== product.id),
      ].slice(0, 60)
    );
    setView("product");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenProductById = (productId: string) => {
    const found = products.find((p) => p.id === productId);
    if (found) {
      handleOpenProduct(found);
    }
  };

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
    (ids: string[]) => {
      const idSet = new Set(ids);
      setNotifications((prev) => prev.filter((n) => !idSet.has(n.id)));
      showToast(
        language === "bn"
          ? `${ids.length}টি নোটিফিকেশন মুছে ফেলা হয়েছে`
          : `Deleted ${ids.length} notification${ids.length === 1 ? "" : "s"}`
      );
    },
    [showToast, language]
  );

  const requireAuthOrProceedCheckout = () => {
    setCartOpen(false);
    if (!currentUser) {
      setPendingCheckoutIntent(true);
      setCheckoutAuthNotice(true);
      setAuthInitialTab("login");
      setAuthModalOpen(true);
      return;
    }
    setView("checkout");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBuyNow = (
    product: Product,
    variant: ProductVariant | null,
    quantity: number
  ) => {
    addItemToCart(product, variant, quantity, false);
    if (!currentUser) {
      setPendingCheckoutIntent(true);
      setCheckoutAuthNotice(true);
      setAuthInitialTab("register");
      setAuthModalOpen(true);
      return;
    }
    setView("checkout");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLoginSuccess = (user: CustomerUser) => {
    setActiveUserId(user.id);
    setAuthModalOpen(false);
    setCheckoutAuthNotice(false);
    showToast(
      language === "bn"
        ? `স্বাগতম, ${user.fullName.split(" ")[0]}`
        : `Welcome back, ${user.fullName.split(" ")[0]}`
    );
    if (pendingCheckoutIntent) {
      setPendingCheckoutIntent(false);
      setView("checkout");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleRegisterSuccess = (newUser: CustomerUser) => {
    const userWithAvatar: CustomerUser = guestAvatar
      ? { ...newUser, avatar: guestAvatar }
      : newUser;
    setUsers((prev) => [...prev, userWithAvatar]);
    setActiveUserId(userWithAvatar.id);
    setAuthModalOpen(false);
    setCheckoutAuthNotice(false);
    showToast(
      language === "bn"
        ? "অ্যাকাউন্ট তৈরি ও ঠিকানা সংরক্ষিত হয়েছে"
        : "Account created & address saved"
    );
    if (pendingCheckoutIntent) {
      setPendingCheckoutIntent(false);
      setView("checkout");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleUpdateAvatar = (dataUrl: string) => {
    setGuestAvatar(dataUrl);
    if (activeUserId) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === activeUserId ? { ...u, avatar: dataUrl } : u
        )
      );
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
    setCart([]);
    setOrdersError(null);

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

  const handleAutoConfirmOrder = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.order_id === orderId && o.status === "Pending (12h Window)"
          ? {
              ...o,
              status: "Confirmed",
            }
          : o
      )
    );
    void updateOrderStatusInSupabase(orderId, { status: "Confirmed" });
    dispatchNotification("orderUpdates", {
      category: "order",
      title:
        language === "bn"
          ? `অর্ডার #${orderId} অটো-কনফার্ম হয়েছে`
          : `Order #${orderId} Auto-Confirmed`,
      body:
        language === "bn"
          ? "১২ ঘণ্টার উইন্ডো শেষ হওয়ায় অর্ডারটি প্যাকিং ও ডিসপ্যাচের জন্য কনফার্ম হয়েছে।"
          : "Your 12-hour review window ended and your order is now Confirmed for packing and dispatch.",
      orderId,
    });
    window.setTimeout(() => {
      dispatchNotification("smsAlerts", {
        category: "order",
        title:
          language === "bn"
            ? `এসএমএস রাইডার অ্যালার্ট · #${orderId}`
            : `SMS Rider Delivery Update · #${orderId}`,
        body:
          language === "bn"
            ? "আপনার মোবাইল নম্বরে কুরিয়ার পিকআপ ও ডেলিভারি এসএমএস নোটিফিকেশন সক্রিয় হয়েছে।"
            : "Courier dispatch SMS alert has been queued for your registered BD mobile number.",
        orderId,
      });
    }, 650);
    showToast(
      language === "bn"
        ? `অর্ডার ${orderId} কনফার্ম হয়েছে`
        : `Order ${orderId} is now Confirmed`
    );
  };

  const handleMarkOrderDelivered = useCallback(
    (orderId: string) => {
      setOrders((prev) =>
        prev.map((o) =>
          o.order_id === orderId ? { ...o, status: "Delivered" } : o
        )
      );
      void updateOrderStatusInSupabase(orderId, { status: "Delivered" }).then(
        (res) => {
          if (!res.ok && res.errorMessage) {
            showToast(res.errorMessage);
            void loadLiveOrders();
          }
        }
      );
      showToast(
        language === "bn"
          ? `অর্ডার #${orderId} ডেলিভারড হিসেবে চিহ্নিত হয়েছে`
          : `Order #${orderId} marked as Delivered`
      );
    },
    [showToast, language, loadLiveOrders]
  );

  const handleDeleteEligibleOrders = useCallback(
    (orderIds: string[]) => {
      const idSet = new Set(orderIds);
      const actuallyDeletedIds: string[] = [];
      setOrders((prev) =>
        prev.filter((o) => {
          const deletable =
            o.status === "Delivered" ||
            o.status === "Cancelled" ||
            o.status === "Returned";
          if (idSet.has(o.order_id) && deletable) {
            actuallyDeletedIds.push(o.order_id);
            return false;
          }
          return true;
        })
      );
      void deleteOrdersInSupabase(
        actuallyDeletedIds.length > 0 ? actuallyDeletedIds : orderIds
      ).then((res) => {
        if (!res.ok && res.errorMessage) {
          showToast(res.errorMessage);
          void loadLiveOrders();
        }
      });
      const count = actuallyDeletedIds.length || orderIds.length;
      showToast(
        language === "bn"
          ? `${count}টি অর্ডার ডিলিট করা হয়েছে`
          : `Deleted ${count} order${count === 1 ? "" : "s"}`
      );
    },
    [showToast, language, loadLiveOrders]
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
    setAccountInitialOrderFilter(null);
    setView("home");
    showToast(
      language === "bn" ? "সফলভাবে লগ আউট হয়েছে" : "Logged out successfully"
    );
  };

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

  const hasFooterContactOrDelivery =
    Boolean(activeStore.whatsappNumber) ||
    Boolean(activeStore.supportEmail) ||
    activeStore.deliveryInsideDhaka !== null ||
    activeStore.deliveryOutsideDhaka !== null;

  const footerColCount =
    1 +
    (dynamicCategories.length > 0 ? 1 : 0) +
    (hasFooterContactOrDelivery ? 1 : 0);

  const footerGridClass =
    footerColCount >= 3
      ? "sm:grid-cols-2 lg:grid-cols-3"
      : footerColCount === 2
      ? "sm:grid-cols-2"
      : "grid-cols-1";

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const unreadMessagesCount = notifications.filter((n) => !n.read).length;

  const activeBottomTab: BottomNavTab = cartOpen
    ? "cart"
    : view === "messages"
    ? "messages"
    : view === "account" || view === "settings" || view === "recently_viewed"
    ? "account"
    : "home";

  // Hide sticky bottom nav on Product Detail Page (where Add to Cart / Buy Now bar sits)
  const showBottomNav = view !== "product";

  return (
    <div
      className={`min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[#f5f5f5] text-zinc-900 ${
        showBottomNav ? "pb-18 sm:pb-20" : ""
      }`}
    >
      <Header
        store={activeStore}
        isLoadingStore={isLoadingStore}
        products={products}
        searchQuery={searchQuery}
        searchHistory={searchHistory}
        language={language}
        onSearchSubmit={handleSearchSubmit}
        onGoHome={goHome}
        onOpenImageSearch={() => setImageSearchOpen(true)}
      />

      <div className="flex-1 min-w-0">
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
            onFindSimilar={setSimilarSourceProduct}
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
            collectionTitle={collectionTitle}
            language={language}
            onBackHome={goHome}
            onOpenProduct={handleOpenProduct}
            onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
            onToggleWishlist={handleToggleWishlist}
            onFindSimilar={setSimilarSourceProduct}
          />
        )}

        {view === "product" && activeProduct && (
          <ProductDetailPage
            product={activeProduct}
            allProducts={products}
            wishlistIds={wishlistIds}
            language={language}
            onBack={() => {
              if (previousView === "search") {
                setView("search");
              } else if (previousView === "recently_viewed") {
                setView("recently_viewed");
              } else if (previousView === "account") {
                setView("account");
              } else if (previousView === "checkout" && currentUser) {
                setView("checkout");
              } else if (previousView === "messages") {
                setView("messages");
              } else {
                goHome();
              }
            }}
            onAddToCart={(product, variant, qty) =>
              addItemToCart(product, variant, qty, true)
            }
            onBuyNow={handleBuyNow}
            onToggleWishlist={handleToggleWishlist}
            onFindSimilar={setSimilarSourceProduct}
            onOpenProduct={handleOpenProduct}
            onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
          />
        )}

        {view === "checkout" && currentUser && (
          <CheckoutPage
            store={activeStore}
            currentUser={currentUser}
            items={cart}
            initialAdvancePayment={advancePaymentEnabled}
            language={language}
            onUpdateUserAddress={handleUpdateUserAddress}
            onPlaceOrder={handlePlaceOrder}
            onOpenProductById={handleOpenProductById}
            onBackHome={goHome}
            onOpenAccountOrders={() => {
              setAccountInitialOrderFilter("all");
              setView("account");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {view === "messages" && (
          <MessagesPage
            notifications={notifications}
            language={language}
            onMarkRead={(id) =>
              setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, read: true } : n))
              )
            }
            onMarkAllRead={() =>
              setNotifications((prev) =>
                prev.map((n) => ({ ...n, read: true }))
              )
            }
            onDeleteNotifications={handleDeleteNotifications}
            onOpenOrders={() => {
              setAccountInitialOrderFilter("all");
              setView("account");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenFlashSale={handleOpenFlashSaleMore}
          />
        )}

        {view === "account" && (
          <AccountPage
            storeName={activeStore.name}
            currentUser={currentUser}
            avatarUrl={activeAvatarUrl}
            language={language}
            orders={storeScopedOrders}
            isLoadingOrders={isLoadingOrders}
            ordersError={ordersError}
            onRefreshOrders={() => void loadLiveOrders()}
            allProducts={products}
            recentlyViewedProducts={recentlyViewedProducts}
            wishlistProducts={wishlistProducts}
            initialOrderFilter={accountInitialOrderFilter}
            onUpdateAvatar={handleUpdateAvatar}
            onCancelOrder={handleCancelOrder}
            onAutoConfirmOrder={handleAutoConfirmOrder}
            onMarkOrderDelivered={handleMarkOrderDelivered}
            onDeleteEligibleOrders={handleDeleteEligibleOrders}
            onOpenSettings={() => {
              setView("settings");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenAuth={(tab = "login") => {
              setCheckoutAuthNotice(false);
              setPendingCheckoutIntent(false);
              setAuthInitialTab(tab);
              setAuthModalOpen(true);
            }}
            onOpenProduct={handleOpenProduct}
            onOpenRecentlyViewed={() => {
              setView("recently_viewed");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOrdersFilterChange={setAccountInitialOrderFilter}
            onRemoveWishlist={handleRemoveWishlist}
            onFindSimilar={setSimilarSourceProduct}
            onBackHome={goHome}
          />
        )}

        {view === "recently_viewed" && (
          <RecentlyViewedPage
            items={resolvedRecentlyViewed}
            language={language}
            onBack={() => {
              setAccountInitialOrderFilter(null);
              setView("account");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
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
            onUpdateNotificationPrefs={(prefs) => {
              setNotificationPrefs(prefs);
            }}
            onTriggerTestNotification={handleTriggerTestNotification}
            onUpdateProfile={handleUpdateUserProfile}
            onUpdateAddress={handleUpdateUserAddress}
            onChangePassword={handleChangePassword}
            onLogout={handleLogout}
            onOpenAuth={(tab = "login") => {
              setCheckoutAuthNotice(false);
              setPendingCheckoutIntent(false);
              setAuthInitialTab(tab);
              setAuthModalOpen(true);
            }}
            onBack={() => {
              setAccountInitialOrderFilter(null);
              setView("account");
              window.scrollTo({ top: 0, behavior: "smooth" });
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
                {activeStore.logoUrl && (
                  <img
                    src={activeStore.logoUrl}
                    alt={activeStore.name || "Store logo"}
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
            <div className="space-y-2">
              <p className="font-semibold text-zinc-900 text-xs">
                {t.customerCare}
              </p>
              {activeStore.whatsappNumber && (
                <p className="text-xs text-zinc-600 font-mono">
                  WhatsApp: {activeStore.whatsappNumber}
                </p>
              )}
              {activeStore.supportEmail && (
                <p className="text-xs text-zinc-600">
                  {activeStore.supportEmail}
                </p>
              )}
              {(activeStore.deliveryInsideDhaka !== null ||
                activeStore.deliveryOutsideDhaka !== null) && (
                <p className="text-xs text-zinc-500">
                  {[
                    activeStore.deliveryInsideDhaka !== null
                      ? language === "bn"
                        ? `ঢাকার ভেতরে ${formatTaka(activeStore.deliveryInsideDhaka)}`
                        : `Inside Dhaka ${formatTaka(activeStore.deliveryInsideDhaka)}`
                      : null,
                    activeStore.deliveryOutsideDhaka !== null
                      ? language === "bn"
                        ? `ঢাকার বাইরে ${formatTaka(activeStore.deliveryOutsideDhaka)}`
                        : `Outside Dhaka ${formatTaka(activeStore.deliveryOutsideDhaka)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>
          )}
        </div>
        <div className="border-t border-zinc-100 py-3.5 px-4 sm:px-5 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()}
          {activeStore.name ? ` ${activeStore.name}.` : ""}{" "}
          {t.allRightsReserved}
        </div>
      </footer>

      {/* Daraz-Style Sticky Bottom Navigation Bar (4 Clean Tabs) */}
      {showBottomNav && (
        <BottomNav
          activeTab={activeBottomTab}
          unreadMessagesCount={unreadMessagesCount}
          cartCount={cartCount}
          language={language}
          onSelectHome={goHome}
          onSelectMessages={() => {
            setView("messages");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onSelectCart={() => setCartOpen(true)}
          onSelectAccount={() => {
            setAccountInitialOrderFilter(null);
            setView("account");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}

      {/* Forgiving AI-Style Image Search Modal (Opened via Header Camera Icon) */}
      <ImageSearchModal
        isOpen={imageSearchOpen}
        products={products}
        wishlistIds={wishlistIds}
        language={language}
        onClose={() => setImageSearchOpen(false)}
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
        onClose={() => setSimilarSourceProduct(null)}
        onOpenProduct={handleOpenProduct}
        onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
        onToggleWishlist={handleToggleWishlist}
      />

      {/* Slide-Over Cart Drawer */}
      <CartDrawer
        store={activeStore}
        isOpen={cartOpen}
        items={cart}
        selectedDistrict={cartDistrict}
        advancePaymentEnabled={advancePaymentEnabled}
        language={language}
        onChangeDistrict={setCartDistrict}
        onToggleAdvancePayment={setAdvancePaymentEnabled}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onOpenProductById={handleOpenProductById}
        onClose={() => setCartOpen(false)}
        onProceedCheckout={requireAuthOrProceedCheckout}
      />

      {/* Mandatory Login / Registration Modal */}
      <AuthModal
        store={activeStore}
        isOpen={authModalOpen}
        initialTab={authInitialTab}
        checkoutRequiredNotice={checkoutAuthNotice}
        existingUsers={users}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingCheckoutIntent(false);
          setCheckoutAuthNotice(false);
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
              setView("messages");
              window.scrollTo({ top: 0, behavior: "smooth" });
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

      {/* Non-intrusive Action Toast (positioned cleanly above BottomNav) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-3 right-3 sm:left-auto sm:right-5 z-50 bg-zinc-950 text-white px-4 py-3 rounded-lg shadow-xl flex items-center gap-2.5 text-sm font-medium max-w-md sm:w-auto"
        >
          <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
