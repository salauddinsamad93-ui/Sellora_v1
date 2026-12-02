/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from "react";
import { CheckCircle2 } from "lucide-react";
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
} from "./types/store";
import Header from "./components/Header";
import Homepage from "./components/Homepage";
import SearchResultsPage from "./components/SearchResultsPage";
import ProductDetailPage from "./components/ProductDetailPage";
import CartDrawer from "./components/CartDrawer";
import AuthModal from "./components/AuthModal";
import CheckoutPage from "./components/CheckoutPage";
import AccountPage from "./components/AccountPage";

type ViewState = "home" | "search" | "product" | "checkout" | "account";

const STORAGE_KEYS = {
  cart: `${STORE_CONFIG.store_id}_cart`,
  users: `${STORE_CONFIG.store_id}_users`,
  activeUser: `${STORE_CONFIG.store_id}_active_user_id`,
  orders: `${STORE_CONFIG.store_id}_orders`,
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
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | null>(null);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>(STORAGE_KEYS.cart, [])
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [cartDistrict, setCartDistrict] = useState("Dhaka");
  const [advancePaymentEnabled, setAdvancePaymentEnabled] = useState(false);

  const [users, setUsers] = useState<CustomerUser[]>(() =>
    readStorage<CustomerUser[]>(STORAGE_KEYS.users, [])
  );
  const [activeUserId, setActiveUserId] = useState<string | null>(() =>
    readStorage<string | null>(STORAGE_KEYS.activeUser, null)
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    readStorage<Order[]>(STORAGE_KEYS.orders, [])
  );

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<"login" | "register">("login");
  const [checkoutAuthNotice, setCheckoutAuthNotice] = useState(false);
  const [pendingCheckoutIntent, setPendingCheckoutIntent] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const currentUser = users.find((u) => u.id === activeUserId) || null;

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
      localStorage.setItem(STORAGE_KEYS.activeUser, JSON.stringify(activeUserId));
    } catch {
      // ignore
    }
  }, [activeUserId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  useEffect(() => {
    if (currentUser?.address?.district) {
      setCartDistrict(currentUser.address.district);
    }
  }, [currentUser?.address?.district]);

  // Auto-confirm any pending order whose 12-hour window has elapsed
  useEffect(() => {
    const checkAutoConfirm = () => {
      const nowMs = Date.now();
      setOrders((prev) => {
        let changed = false;
        const next = prev.map((order) => {
          if (order.status !== "Pending (12h Window)") return order;
          const deadlineMs = order.pending_until
            ? new Date(order.pending_until).getTime()
            : new Date(order.created_at).getTime() + 12 * 60 * 60 * 1000;
          if (nowMs >= deadlineMs) {
            changed = true;
            return { ...order, status: "Confirmed" as const };
          }
          return order;
        });
        return changed ? next : prev;
      });
    };

    checkAutoConfirm();
    const timer = window.setInterval(checkAutoConfirm, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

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

      if (openDrawer) {
        setCartOpen(true);
      } else {
        showToast(`Added ${product.name} to cart`);
      }
    },
    [showToast]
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
    setActiveProduct(null);
    setView("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSearchSubmit = (query: string) => {
    setSearchQuery(query);
    setSelectedCategory(null);
    setView("search");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectCategory = (category: CategoryId) => {
    setSelectedCategory(category);
    setSearchQuery("");
    setView("search");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenProduct = (product: Product) => {
    setPreviousView(view === "product" ? previousView : view);
    setActiveProduct(product);
    setView("product");
  };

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
    showToast(`Welcome back, ${user.fullName.split(" ")[0]}`);
    if (pendingCheckoutIntent) {
      setPendingCheckoutIntent(false);
      setView("checkout");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleRegisterSuccess = (newUser: CustomerUser) => {
    setUsers((prev) => [...prev, newUser]);
    setActiveUserId(newUser.id);
    setAuthModalOpen(false);
    setCheckoutAuthNotice(false);
    showToast("Account created & address saved");
    if (pendingCheckoutIntent) {
      setPendingCheckoutIntent(false);
      setView("checkout");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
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
    showToast("Profile details updated");
  };

  const handleUpdateUserAddress = (nextAddress: CustomerAddress) => {
    if (!activeUserId) return;
    setUsers((prev) =>
      prev.map((u) => (u.id === activeUserId ? { ...u, address: nextAddress } : u))
    );
    setCartDistrict(nextAddress.district);
  };

  const handlePlaceOrder = (order: Order) => {
    setOrders((prev) => [order, ...prev]);
    setCart([]);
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
    showToast(`Order ${orderId} has been cancelled`);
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
    showToast(`Order ${orderId} is now Confirmed`);
  };

  const handleLogout = () => {
    setActiveUserId(null);
    setPendingCheckoutIntent(false);
    setView("home");
    showToast("Signed out successfully");
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col bg-[#f5f5f5] text-zinc-900">
      <Header
        products={MOCK_PRODUCTS}
        cartCount={cartCount}
        currentUser={currentUser}
        searchQuery={searchQuery}
        onSearchSubmit={handleSearchSubmit}
        onSelectProduct={handleOpenProduct}
        onGoHome={goHome}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={(tab = "login") => {
          setCheckoutAuthNotice(false);
          setPendingCheckoutIntent(false);
          setAuthInitialTab(tab);
          setAuthModalOpen(true);
        }}
        onOpenAccount={() => {
          setView("account");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

      <div className="flex-1 min-w-0">
        {view === "home" && (
          <Homepage
            products={MOCK_PRODUCTS}
            onSelectCategory={handleSelectCategory}
            onSearchQuery={handleSearchSubmit}
            onOpenProduct={handleOpenProduct}
            onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
          />
        )}

        {view === "search" && (
          <SearchResultsPage
            products={MOCK_PRODUCTS}
            searchQuery={searchQuery}
            selectedCategory={selectedCategory}
            onBackHome={goHome}
            onOpenProduct={handleOpenProduct}
            onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
          />
        )}

        {view === "product" && activeProduct && (
          <ProductDetailPage
            product={activeProduct}
            allProducts={MOCK_PRODUCTS}
            onBack={() => {
              if (previousView === "search") {
                setView("search");
              } else {
                goHome();
              }
            }}
            onAddToCart={(product, variant, qty) =>
              addItemToCart(product, variant, qty, true)
            }
            onBuyNow={handleBuyNow}
            onOpenProduct={handleOpenProduct}
            onQuickAdd={(product) => addItemToCart(product, null, 1, false)}
          />
        )}

        {view === "checkout" && currentUser && (
          <CheckoutPage
            currentUser={currentUser}
            items={cart}
            initialAdvancePayment={advancePaymentEnabled}
            onUpdateUserAddress={handleUpdateUserAddress}
            onPlaceOrder={handlePlaceOrder}
            onBackHome={goHome}
            onOpenAccountOrders={() => {
              setView("account");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {view === "account" && currentUser && (
          <AccountPage
            currentUser={currentUser}
            orders={orders}
            onUpdateProfile={handleUpdateUserProfile}
            onUpdateAddress={handleUpdateUserAddress}
            onCancelOrder={handleCancelOrder}
            onAutoConfirmOrder={handleAutoConfirmOrder}
            onLogout={handleLogout}
            onBackHome={goHome}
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
              {STORE_CONFIG.tagline}. Authentic everyday products delivered across all 8 divisions & 64 districts of Bangladesh.
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-zinc-900 text-xs">Categories</p>
            <ul className="space-y-1.5 text-xs text-zinc-600">
              {CATEGORIES.slice(0, 3).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className="hover:text-[#F85606] transition-colors"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-zinc-900 text-xs">More Departments</p>
            <ul className="space-y-1.5 text-xs text-zinc-600">
              {CATEGORIES.slice(3).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className="hover:text-[#F85606] transition-colors"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-zinc-900 text-xs">Customer Care</p>
            <p className="text-xs text-zinc-600 font-mono">
              Hotline: {STORE_CONFIG.supportPhone}
            </p>
            <p className="text-xs text-zinc-600">{STORE_CONFIG.supportEmail}</p>
            <p className="text-xs text-zinc-500">
              Inside Dhaka ৳60 · Outside Dhaka ৳120 · ৳30 Off on bKash/Nagad Advance
            </p>
          </div>
        </div>
        <div className="border-t border-zinc-100 py-3.5 px-4 sm:px-5 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()} {STORE_CONFIG.storeName}. All rights reserved.
        </div>
      </footer>

      {/* Slide-Over Cart Drawer */}
      <CartDrawer
        isOpen={cartOpen}
        items={cart}
        selectedDistrict={cartDistrict}
        advancePaymentEnabled={advancePaymentEnabled}
        onChangeDistrict={setCartDistrict}
        onToggleAdvancePayment={setAdvancePaymentEnabled}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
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

      {/* Non-intrusive Add-to-Cart Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 z-50 bg-zinc-950 text-white px-4 py-3 rounded-lg shadow-xl flex items-center gap-2.5 text-sm font-medium max-w-md sm:w-auto"
        >
          <CheckCircle2 className="w-4 h-4 text-[#F85606] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
