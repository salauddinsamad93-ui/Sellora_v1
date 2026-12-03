/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { CheckCircle2, Bell, X, Clock, Truck, Sparkles, Package } from "lucide-react";
import { CATEGORIES, STORE_CONFIG } from "./config/storeConfig";
import { MOCK_PRODUCTS } from "./data/mockProducts";
import {
  CartItem,
  CategoryId,
  CustomerAddress,
  CustomerUser,
  Order,
  Product,
  ProductVariant,
  SortOption,
} from "./types/store";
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
  cart: `${STORE_CONFIG.store_id}_cart`,
  users: `${STORE_CONFIG.store_id}_users`,
  activeUser: `${STORE_CONFIG.store_id}_active_user_id`,
  orders: `${STORE_CONFIG.store_id}_orders`,
  recentlyViewed: `${STORE_CONFIG.store_id}_recently_viewed`,
  notifications: `${STORE_CONFIG.store_id}_notifications`,
  language: `${STORE_CONFIG.store_id}_language`,
  notifPrefs: `${STORE_CONFIG.store_id}_notif_prefs`,
  searchHistory: `${STORE_CONFIG.store_id}_search_history`,
  categoryAffinity: `${STORE_CONFIG.store_id}_category_affinity`,
  guestAvatar: `${STORE_CONFIG.store_id}_guest_avatar`,
  wishlist: `${STORE_CONFIG.store_id}_wishlist`,
  demoOrdersSeeded: `${STORE_CONFIG.store_id}_demo_orders_seeded_v2`,
};

const DEFAULT_WISHLIST_IDS = ["prod-fan-01", "prod-kit-01"];

function buildDefaultRecentlyViewed(): RecentlyViewedEntry[] {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  return [
    { productId: "prod-fan-01", viewedAt: new Date(now - 15 * 60 * 1000).toISOString() },
    { productId: "prod-shirt-01", viewedAt: new Date(now - 90 * 60 * 1000).toISOString() },
    { productId: "prod-kit-01", viewedAt: new Date(now - day - 2 * 60 * 60 * 1000).toISOString() },
    { productId: "prod-kid-01", viewedAt: new Date(now - day - 5 * 60 * 60 * 1000).toISOString() },
    { productId: "prod-std-01", viewedAt: new Date(now - 3 * day).toISOString() },
    { productId: "prod-hlt-01", viewedAt: new Date(now - 5 * day).toISOString() },
  ];
}

function loadAndPurgeRecentlyViewed(): RecentlyViewedEntry[] {
  const cutoff = Date.now() - THIRTY_DAYS_MS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.recentlyViewed);
    if (!raw) return buildDefaultRecentlyViewed();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return buildDefaultRecentlyViewed();

    const now = Date.now();
    const normalized: RecentlyViewedEntry[] = parsed
      .map((item, idx): RecentlyViewedEntry | null => {
        if (typeof item === "string") {
          // Seamless migration from legacy string[] format
          const offsetDays = idx < 2 ? 0 : idx < 4 ? 1 : 3;
          return {
            productId: item,
            viewedAt: new Date(
              now - offsetDays * 24 * 60 * 60 * 1000 - idx * 10 * 60 * 1000
            ).toISOString(),
          };
        }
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

    return normalized;
  } catch {
    return buildDefaultRecentlyViewed();
  }
}

function buildDefaultNotifications(): StoreNotification[] {
  const now = Date.now();
  return [
    {
      id: "notif-flash-1",
      category: "promo",
      prefKey: "flashSaleAlerts",
      title: "Flash Sale Live · Up to 34% Off Today",
      body: "Limited-stock discounts on Rechargeable Charger Fans, Combed Cotton Shirts & Kitchen Grinders. Grab before stock runs out!",
      timeLabel: "Just now",
      createdAt: new Date(now - 5 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: "notif-adv-2",
      category: "promo",
      prefKey: "flashSaleAlerts",
      title: "Save ৳30 Instantly on bKash / Nagad Advance",
      body: "Select Advance Payment in Cart or Checkout to unlock an automatic ৳30 discount on your grand total across all 64 districts.",
      timeLabel: "2h ago",
      createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: "notif-policy-3",
      category: "order",
      prefKey: "pendingReminders",
      title: "12-Hour Free Self-Cancellation Window Active",
      body: "All new orders start in Pending (12h Window) so you can review or cancel anytime within 12 hours before auto-confirmation.",
      timeLabel: "Yesterday",
      createdAt: new Date(now - 26 * 60 * 60 * 1000).toISOString(),
      read: true,
    },
  ];
}

function loadAndPurgeNotifications(): StoreNotification[] {
  const cutoff = Date.now() - THIRTY_DAYS_MS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.notifications);
    if (!raw) return buildDefaultNotifications();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return buildDefaultNotifications();

    const fallbackIso = new Date().toISOString();
    return (parsed as StoreNotification[])
      .map((n) => ({
        ...n,
        createdAt: n.createdAt || fallbackIso,
      }))
      .filter((n) => {
        const ts = new Date(n.createdAt!).getTime();
        return !Number.isNaN(ts) && ts >= cutoff;
      });
  } catch {
    return buildDefaultNotifications();
  }
}

function buildSampleDemoOrders(): Order[] {
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;
  const fan = MOCK_PRODUCTS.find((p) => p.id === "prod-fan-01") || MOCK_PRODUCTS[0];
  const shirt = MOCK_PRODUCTS.find((p) => p.id === "prod-shirt-01") || MOCK_PRODUCTS[1];
  const mixer = MOCK_PRODUCTS.find((p) => p.id === "prod-kit-01") || MOCK_PRODUCTS[2];
  const lamp = MOCK_PRODUCTS.find((p) => p.id === "prod-std-01") || MOCK_PRODUCTS[3] || MOCK_PRODUCTS[0];
  const trimmer = MOCK_PRODUCTS.find((p) => p.id === "prod-hlt-01") || MOCK_PRODUCTS[4] || MOCK_PRODUCTS[1];
  const lcdPad = MOCK_PRODUCTS.find((p) => p.id === "prod-kid-01") || MOCK_PRODUCTS[5] || MOCK_PRODUCTS[2];

  const order1Subtotal = fan.selling_price + shirt.selling_price;
  const order2Subtotal = mixer.selling_price;
  const order3Subtotal = lamp.selling_price;
  const order4Subtotal = trimmer.selling_price;
  const order5Subtotal = lcdPad.selling_price;

  return [
    {
      order_id: "DB-852301",
      store_id: STORE_CONFIG.store_id,
      customer_id: "store_customer_demo",
      customer_name: "Demo Customer",
      customer_mobile: "01712345678",
      customer_email: "customer@example.com",
      delivery_address: {
        division: "Dhaka",
        district: "Dhaka",
        upazila: "Mirpur",
        exactAddress: "House 22, Section 10, Mirpur",
      },
      items: [
        {
          product_id: lcdPad.id,
          name: lcdPad.name,
          variant_id: lcdPad.variants[0]?.id || null,
          variant_label: lcdPad.variants[0]?.label || "",
          quantity: 1,
          unit_price: lcdPad.selling_price,
          final_agreed_price: lcdPad.selling_price,
          specs: lcdPad.specs,
          image: lcdPad.images[0] || "",
          visualKey: lcdPad.visualKey,
        },
      ],
      subtotal: order5Subtotal,
      delivery_charge: 60,
      advance_discount: 0,
      grand_total: order5Subtotal + 60,
      payment_method: "COD",
      status: "Pending (12h Window)",
      created_at: new Date(now - 1 * hour).toISOString(),
      pending_until: new Date(now + 11 * hour).toISOString(),
    },
    {
      order_id: "DB-849210",
      store_id: STORE_CONFIG.store_id,
      customer_id: "store_customer_demo",
      customer_name: "Demo Customer",
      customer_mobile: "01712345678",
      customer_email: "customer@example.com",
      delivery_address: {
        division: "Dhaka",
        district: "Dhaka",
        upazila: "Dhanmondi",
        exactAddress: "House 14, Road 7, Dhanmondi",
      },
      items: [
        {
          product_id: fan.id,
          name: fan.name,
          variant_id: fan.variants[0]?.id || null,
          variant_label: fan.variants[0]?.label || "",
          quantity: 1,
          unit_price: fan.selling_price,
          final_agreed_price: fan.selling_price,
          specs: fan.specs,
          image: fan.images[0] || "",
          visualKey: fan.visualKey,
        },
        {
          product_id: shirt.id,
          name: shirt.name,
          variant_id: shirt.variants[0]?.id || null,
          variant_label: shirt.variants[0]?.label || "",
          quantity: 1,
          unit_price: shirt.selling_price,
          final_agreed_price: shirt.selling_price,
          specs: shirt.specs,
          image: shirt.images[0] || "",
          visualKey: shirt.visualKey,
        },
      ],
      subtotal: order1Subtotal,
      delivery_charge: 60,
      advance_discount: 30,
      grand_total: order1Subtotal + 60 - 30,
      payment_method: "ADVANCE_BKASH",
      advance_sender_phone: "01712345678",
      advance_trx_id: "BKS9421K8M",
      status: "Delivered",
      created_at: new Date(now - 4 * day).toISOString(),
    },
    {
      order_id: "DB-831045",
      store_id: STORE_CONFIG.store_id,
      customer_id: "store_customer_demo",
      customer_name: "Demo Customer",
      customer_mobile: "01712345678",
      customer_email: "customer@example.com",
      delivery_address: {
        division: "Chattogram",
        district: "Feni",
        upazila: "Parshuram",
        exactAddress: "College Road, Parshuram Bazar",
      },
      items: [
        {
          product_id: mixer.id,
          name: mixer.name,
          variant_id: mixer.variants[0]?.id || null,
          variant_label: mixer.variants[0]?.label || "",
          quantity: 1,
          unit_price: mixer.selling_price,
          final_agreed_price: mixer.selling_price,
          specs: mixer.specs,
          image: mixer.images[0] || "",
          visualKey: mixer.visualKey,
        },
      ],
      subtotal: order2Subtotal,
      delivery_charge: 120,
      advance_discount: 0,
      grand_total: order2Subtotal + 120,
      payment_method: "COD",
      status: "Delivered",
      created_at: new Date(now - 9 * day).toISOString(),
    },
    {
      order_id: "DB-824903",
      store_id: STORE_CONFIG.store_id,
      customer_id: "store_customer_demo",
      customer_name: "Demo Customer",
      customer_mobile: "01712345678",
      customer_email: "customer@example.com",
      delivery_address: {
        division: "Dhaka",
        district: "Dhaka",
        upazila: "Uttara",
        exactAddress: "Sector 7, Road 12, Uttara",
      },
      items: [
        {
          product_id: lamp.id,
          name: lamp.name,
          variant_id: lamp.variants[0]?.id || null,
          variant_label: lamp.variants[0]?.label || "",
          quantity: 1,
          unit_price: lamp.selling_price,
          final_agreed_price: lamp.selling_price,
          specs: lamp.specs,
          image: lamp.images[0] || "",
          visualKey: lamp.visualKey,
        },
      ],
      subtotal: order3Subtotal,
      delivery_charge: 60,
      advance_discount: 0,
      grand_total: order3Subtotal + 60,
      payment_method: "COD",
      status: "Cancelled",
      created_at: new Date(now - 2 * day).toISOString(),
      cancelled_at: new Date(now - 2 * day + 2 * hour).toISOString(),
    },
    {
      order_id: "DB-819450",
      store_id: STORE_CONFIG.store_id,
      customer_id: "store_customer_demo",
      customer_name: "Demo Customer",
      customer_mobile: "01712345678",
      customer_email: "customer@example.com",
      delivery_address: {
        division: "Sylhet",
        district: "Sylhet",
        upazila: "Sylhet Sadar",
        exactAddress: "Zindabazar Main Road, Sylhet",
      },
      items: [
        {
          product_id: trimmer.id,
          name: trimmer.name,
          variant_id: trimmer.variants[0]?.id || null,
          variant_label: trimmer.variants[0]?.label || "",
          quantity: 1,
          unit_price: trimmer.selling_price,
          final_agreed_price: trimmer.selling_price,
          specs: trimmer.specs,
          image: trimmer.images[0] || "",
          visualKey: trimmer.visualKey,
        },
      ],
      subtotal: order4Subtotal,
      delivery_charge: 120,
      advance_discount: 30,
      grand_total: order4Subtotal + 120 - 30,
      payment_method: "ADVANCE_NAGAD",
      advance_sender_phone: "01712345678",
      advance_trx_id: "NGD7182M4P",
      status: "Returned",
      created_at: new Date(now - 6 * day).toISOString(),
    },
  ];
}

function loadAndSeedOrders(): Order[] {
  const existing = readStorage<Order[]>(STORAGE_KEYS.orders, []);
  try {
    const alreadySeeded = localStorage.getItem(STORAGE_KEYS.demoOrdersSeeded);
    if (!alreadySeeded) {
      localStorage.setItem(STORAGE_KEYS.demoOrdersSeeded, "1");
      const existingIds = new Set(existing.map((o) => o.order_id));
      const demos = buildSampleDemoOrders().filter(
        (d) => !existingIds.has(d.order_id)
      );
      return [...existing, ...demos];
    }
  } catch {
    // ignore storage errors
  }
  return existing;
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
  const [orders, setOrders] = useState<Order[]>(() => loadAndSeedOrders());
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
    readStorage<string[]>(STORAGE_KEYS.wishlist, DEFAULT_WISHLIST_IDS)
  );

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

  const currentUser = users.find((u) => u.id === activeUserId) || null;
  const activeAvatarUrl = currentUser?.avatar || guestAvatar || null;
  const t = getTranslations(language);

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
      localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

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

    const { exactMatches } = searchProducts(MOCK_PRODUCTS, clean, null);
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
    const found = MOCK_PRODUCTS.find((p) => p.id === productId);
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

  const handlePlaceOrder = (order: Order) => {
    setOrders((prev) => [order, ...prev]);
    setCart([]);

    dispatchNotification("orderUpdates", {
      category: "order",
      title:
        language === "bn"
          ? `অর্ডার #${order.order_id} প্লেস হয়েছে · পেন্ডিং (১২ ঘণ্টা)`
          : `Order #${order.order_id} Placed · Pending (12h Window)`,
      body:
        language === "bn"
          ? `আপনার ৳${order.grand_total.toLocaleString()} টাকার অর্ডারটি ১২ ঘণ্টা পর অটো-কনফার্ম হবে। এর আগে যেকোনো সময় বাতিল করতে পারবেন।`
          : `Your order of ৳${order.grand_total.toLocaleString()} will auto-confirm in 12 hours. You can cancel anytime within this window from My Orders.`,
      orderId: order.order_id,
    });

    // Also trigger 12-Hour Pending Window Reminder if enabled
    window.setTimeout(() => {
      dispatchNotification("pendingReminders", {
        category: "order",
        title:
          language === "bn"
            ? `১২ ঘণ্টা পেন্ডিং রিমাইন্ডার · #${order.order_id}`
            : `12-Hour Pending Window Active · #${order.order_id}`,
        body:
          language === "bn"
            ? "কনফার্ম হওয়ার আগে ১২ ঘণ্টার মধ্যে আমার অর্ডার থেকে ফ্রি বাতিল করার সুযোগ রয়েছে।"
            : "Reminder: You have 12 hours to review or cancel this order before it auto-confirms for packing.",
        orderId: order.order_id,
      });
    }, 700);
  };

  const handleCancelOrder = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.order_id === orderId && o.status === "Pending (12h Window)"
          ? {
              ...o,
              status: "Cancelled",
              cancelled_at: new Date().toISOString(),
            }
          : o
      )
    );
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
      showToast(
        language === "bn"
          ? `অর্ডার #${orderId} ডেলিভারড হিসেবে চিহ্নিত হয়েছে`
          : `Order #${orderId} marked as Delivered`
      );
    },
    [showToast, language]
  );

  const handleDeleteEligibleOrders = useCallback(
    (orderIds: string[]) => {
      const idSet = new Set(orderIds);
      let deletedCount = 0;
      setOrders((prev) =>
        prev.filter((o) => {
          const deletable =
            o.status === "Delivered" ||
            o.status === "Cancelled" ||
            o.status === "Returned";
          if (idSet.has(o.order_id) && deletable) {
            deletedCount++;
            return false;
          }
          return true;
        })
      );
      const count = deletedCount || orderIds.length;
      showToast(
        language === "bn"
          ? `${count}টি অর্ডার ডিলিট করা হয়েছে`
          : `Deleted ${count} order${count === 1 ? "" : "s"}`
      );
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
    setAccountInitialOrderFilter(null);
    setView("home");
    showToast(
      language === "bn" ? "সফলভাবে লগ আউট হয়েছে" : "Logged out successfully"
    );
  };

  const resolvedRecentlyViewed = useMemo<ResolvedRecentlyViewedItem[]>(() => {
    const productMap = new Map(MOCK_PRODUCTS.map((p) => [p.id, p]));
    return recentlyViewedEntries
      .map((entry) => {
        const product = productMap.get(entry.productId);
        return product ? { product, viewedAt: entry.viewedAt } : null;
      })
      .filter((item): item is ResolvedRecentlyViewedItem => item !== null);
  }, [recentlyViewedEntries]);

  const recentlyViewedProducts = useMemo(
    () => resolvedRecentlyViewed.map((item) => item.product),
    [resolvedRecentlyViewed]
  );

  const wishlistProducts = useMemo(() => {
    const productMap = new Map(MOCK_PRODUCTS.map((p) => [p.id, p]));
    return wishlistIds
      .map((id) => productMap.get(id))
      .filter((p): p is Product => Boolean(p));
  }, [wishlistIds]);

  const collectionTitle =
    collectionMode === "flash"
      ? t.flashSale
      : collectionMode === "ranking"
      ? t.topRanking
      : collectionMode === "all"
      ? t.browseAllProducts
      : null;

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
        products={MOCK_PRODUCTS}
        searchQuery={searchQuery}
        searchHistory={searchHistory}
        language={language}
        onSearchSubmit={handleSearchSubmit}
        onGoHome={goHome}
        onOpenImageSearch={() => setImageSearchOpen(true)}
      />

      <div className="flex-1 min-w-0">
        {view === "home" && (
          <Homepage
            products={MOCK_PRODUCTS}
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
          />
        )}

        {view === "search" && (
          <SearchResultsPage
            products={MOCK_PRODUCTS}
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
            allProducts={MOCK_PRODUCTS}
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
            currentUser={currentUser}
            avatarUrl={activeAvatarUrl}
            language={language}
            orders={orders}
            allProducts={MOCK_PRODUCTS}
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

      {/* Strictly White-Label Customer Footer */}
      <footer className="mt-10 bg-white border-t border-zinc-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-5 py-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div className="space-y-2">
            <p className="font-display text-lg font-extrabold text-[#F85606]">
              {STORE_CONFIG.storeName}
            </p>
            <p className="text-zinc-500 text-xs leading-relaxed max-w-xs">
              {language === "bn"
                ? "বাংলাদেশের ৮ বিভাগ ও ৬৪ জেলায় নির্ভরযোগ্য হোম ডেলিভারি ও সেরা মানের দৈনন্দিন পণ্য।"
                : `${STORE_CONFIG.tagline}. Authentic everyday products delivered across all 8 divisions & 64 districts of Bangladesh.`}
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-zinc-900 text-xs">
              {t.categoriesHeading}
            </p>
            <ul className="space-y-1.5 text-xs text-zinc-600">
              {CATEGORIES.slice(0, 3).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className="hover:text-[#F85606] transition-colors"
                  >
                    {getCategoryLabel(cat.id, language)}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-zinc-900 text-xs">
              {t.moreDepartments}
            </p>
            <ul className="space-y-1.5 text-xs text-zinc-600">
              {CATEGORIES.slice(3).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className="hover:text-[#F85606] transition-colors"
                  >
                    {getCategoryLabel(cat.id, language)}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-zinc-900 text-xs">
              {t.customerCare}
            </p>
            <p className="text-xs text-zinc-600 font-mono">
              Hotline: {STORE_CONFIG.supportPhone}
            </p>
            <p className="text-xs text-zinc-600">{STORE_CONFIG.supportEmail}</p>
            <p className="text-xs text-zinc-500">
              {t.insideDhakaFee} · {t.outsideDhakaFee} · {t.advanceDiscountTitle}
            </p>
          </div>
        </div>
        <div className="border-t border-zinc-100 py-3.5 px-4 sm:px-5 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()} {STORE_CONFIG.storeName}.{" "}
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
        products={MOCK_PRODUCTS}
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
        allProducts={MOCK_PRODUCTS}
        wishlistIds={wishlistIds}
        language={language}
        onClose={() => setSimilarSourceProduct(null)}
        onOpenProduct={handleOpenProduct}
        onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
        onToggleWishlist={handleToggleWishlist}
      />

      {/* Slide-Over Cart Drawer */}
      <CartDrawer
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
          className="fixed top-3 left-3 right-3 sm:left-auto sm:right-5 sm:w-[380px] z-[75] bg-white border border-orange-200 rounded-xl shadow-2xl p-3 flex items-start gap-2.5 transition-all"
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
            <span className="w-9 h-9 rounded-lg bg-orange-50 text-[#F85606] flex items-center justify-center shrink-0 mt-0.5">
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
          <CheckCircle2 className="w-4 h-4 text-[#F85606] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
