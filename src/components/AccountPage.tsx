import React, { useState, useEffect } from "react";
import {
  ArrowLeft,
  LogOut,
  MapPin,
  Package,
  CheckCircle2,
  User,
  Clock,
  XCircle,
  AlertTriangle,
  Settings,
  AlertCircle,
} from "lucide-react";
import { BD_DIVISIONS, BD_LOCATIONS } from "../data/bdLocations";
import {
  CustomerAddress,
  CustomerUser,
  Order,
  OrderStatus,
} from "../types/store";
import {
  formatTaka,
  normalizeBDPhone,
  validateBDPhone,
  validateEmail,
} from "../utils/formatters";
import SearchableSelect from "./SearchableSelect";
import ProductVisual from "./ProductVisual";

interface AccountPageProps {
  currentUser: CustomerUser;
  orders: Order[];
  onUpdateProfile: (updates: {
    fullName: string;
    mobile: string;
    email: string;
  }) => void;
  onUpdateAddress: (address: CustomerAddress) => void;
  onCancelOrder: (orderId: string) => void;
  onAutoConfirmOrder: (orderId: string) => void;
  onLogout: () => void;
  onBackHome: () => void;
}

const TRACKING_STEPS: { status: OrderStatus; shortLabel: string }[] = [
  { status: "Pending (12h Window)", shortLabel: "Pending (12h)" },
  { status: "Confirmed", shortLabel: "Confirmed" },
  { status: "Packed", shortLabel: "Packed" },
  { status: "Shipped", shortLabel: "Shipped" },
  { status: "Delivered", shortLabel: "Delivered" },
];

function getStepIndex(status: OrderStatus): number {
  const idx = TRACKING_STEPS.findIndex((s) => s.status === status);
  return idx === -1 ? 0 : idx;
}

function formatRemainingCountdown(ms: number): string {
  if (ms <= 0) return "0h 00m";
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${mins.toString().padStart(2, "0")}m`;
  }
  return `${mins}m ${secs.toString().padStart(2, "0")}s`;
}

export default function AccountPage({
  currentUser,
  orders,
  onUpdateProfile,
  onUpdateAddress,
  onCancelOrder,
  onAutoConfirmOrder,
  onLogout,
  onBackHome,
}: AccountPageProps) {
  const [activeTab, setActiveTab] = useState<"orders" | "profile">("orders");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [cancelTargetOrder, setCancelTargetOrder] = useState<Order | null>(null);

  // Profile & Settings Form State
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [mobile, setMobile] = useState(currentUser.mobile);
  const [email, setEmail] = useState(currentUser.email);
  const [profileError, setProfileError] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);

  // Saved Delivery Address Form State
  const [address, setAddress] = useState<CustomerAddress>(currentUser.address);
  const [addressSaved, setAddressSaved] = useState(false);

  useEffect(() => {
    setFullName(currentUser.fullName);
    setMobile(currentUser.mobile);
    setEmail(currentUser.email);
    setAddress(currentUser.address);
  }, [currentUser]);

  const userOrders = orders.filter((o) => o.customer_id === currentUser.id);

  // Live 1-second tick for 12-hour pending countdowns & automatic confirmation
  useEffect(() => {
    const hasPending = userOrders.some(
      (o) => o.status === "Pending (12h Window)"
    );
    if (!hasPending) return;

    const timer = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      userOrders.forEach((order) => {
        if (order.status === "Pending (12h Window)" && order.pending_until) {
          if (current >= new Date(order.pending_until).getTime()) {
            onAutoConfirmOrder(order.order_id);
          }
        }
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [userOrders, onAutoConfirmOrder]);

  const districtsForDivision = Object.keys(BD_LOCATIONS[address.division] || {});
  const upazilasForDistrict =
    (BD_LOCATIONS[address.division] &&
      BD_LOCATIONS[address.division][address.district]) ||
    [];

  const handleDivisionChange = (nextDiv: string) => {
    const nextDistricts = Object.keys(BD_LOCATIONS[nextDiv] || {});
    const firstDist = nextDistricts[0] || "";
    const nextUpazilas =
      (BD_LOCATIONS[nextDiv] && BD_LOCATIONS[nextDiv][firstDist]) || [];
    setAddress((prev) => ({
      ...prev,
      division: nextDiv,
      district: firstDist,
      upazila: nextUpazilas[0] || "",
    }));
  };

  const handleDistrictChange = (nextDist: string) => {
    const nextUpazilas =
      (BD_LOCATIONS[address.division] &&
        BD_LOCATIONS[address.division][nextDist]) ||
      [];
    setAddress((prev) => ({
      ...prev,
      district: nextDist,
      upazila: nextUpazilas[0] || "",
    }));
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError("");
    if (fullName.trim().length < 2) {
      setProfileError("Please enter your full name.");
      return;
    }
    const cleanPhone = normalizeBDPhone(mobile);
    if (!validateBDPhone(cleanPhone)) {
      setProfileError("Enter a valid 11-digit BD mobile number starting with 01.");
      return;
    }
    if (!validateEmail(email)) {
      setProfileError("Enter a valid email address.");
      return;
    }
    onUpdateProfile({
      fullName: fullName.trim(),
      mobile: cleanPhone,
      email: email.trim().toLowerCase(),
    });
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2800);
  };

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateAddress(address);
    setAddressSaved(true);
    setTimeout(() => setAddressSaved(false), 2800);
  };

  return (
    <main className="w-full max-w-5xl mx-auto px-3 sm:px-5 py-4 sm:py-6 space-y-4 overflow-x-hidden">
      {/* Compact Privacy-First Account Header (No phone/email/address exposed here) */}
      <div className="bg-white rounded-xl border border-zinc-200/80 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full bg-orange-50 border border-orange-200 text-[#F85606] flex items-center justify-center shrink-0">
            <User className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 hover:text-[#F85606] mb-0.5"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Storefront</span>
            </button>
            <h1 className="text-base sm:text-lg font-bold text-zinc-950 truncate">
              {currentUser.fullName}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="h-9 px-3 sm:px-4 rounded-lg border border-zinc-300 hover:border-zinc-900 text-zinc-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Clean Easy-to-Tap Account Tabs */}
      <div
        role="tablist"
        aria-label="Account sections"
        className="bg-white rounded-xl border border-zinc-200/80 p-1.5 grid grid-cols-2 gap-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "orders"}
          onClick={() => setActiveTab("orders")}
          className={`h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === "orders"
              ? "bg-[#F85606] text-white shadow-xs"
              : "text-zinc-600 hover:bg-[#f5f5f5] hover:text-zinc-900"
          }`}
        >
          <Package className="w-4 h-4 shrink-0" />
          <span>My Orders ({userOrders.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "profile"}
          onClick={() => setActiveTab("profile")}
          className={`h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === "profile"
              ? "bg-[#F85606] text-white shadow-xs"
              : "text-zinc-600 hover:bg-[#f5f5f5] hover:text-zinc-900"
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Profile & Settings</span>
        </button>
      </div>

      {/* TAB 1 (DEFAULT): MY ORDERS */}
      {activeTab === "orders" && (
        <section aria-label="My Orders" className="space-y-3.5">
          {userOrders.length === 0 ? (
            <div className="bg-white rounded-xl border border-zinc-200/80 p-8 sm:p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#f5f5f5] text-zinc-400 flex items-center justify-center mx-auto">
                <Package className="w-6 h-6" />
              </div>
              <p className="text-base font-bold text-zinc-900">
                No orders placed yet
              </p>
              <p className="text-xs sm:text-sm text-zinc-500 max-w-sm mx-auto">
                When you place an order, you can track its live status and manage cancellations here.
              </p>
              <button
                type="button"
                onClick={onBackHome}
                className="px-5 py-2.5 rounded-lg bg-[#F85606] hover:bg-[#e04a02] text-white text-sm font-semibold transition-colors"
              >
                Start Shopping
              </button>
            </div>
          ) : (
            userOrders.map((order) => {
              const isPending = order.status === "Pending (12h Window)";
              const isCancelled = order.status === "Cancelled";
              const pendingEndMs = order.pending_until
                ? new Date(order.pending_until).getTime()
                : new Date(order.created_at).getTime() + 12 * 60 * 60 * 1000;
              const remainingMs = Math.max(0, pendingEndMs - nowMs);
              const activeStepIdx = getStepIndex(order.status);

              return (
                <article
                  key={order.order_id}
                  className="bg-white rounded-xl border border-zinc-200/80 overflow-hidden"
                >
                  {/* Order Top Header */}
                  <div className="px-4 py-3 bg-[#fafafa] border-b border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-bold text-zinc-950">
                        Order #{order.order_id}
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5 break-words">
                        Placed{" "}
                        {new Date(order.created_at).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}{" "}
                        · {order.delivery_address.upazila},{" "}
                        {order.delivery_address.district}
                      </p>
                    </div>

                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-md whitespace-nowrap ${
                        isPending
                          ? "bg-amber-50 text-amber-800 border border-amber-200"
                          : isCancelled
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  {/* 12-Hour Pending Window Countdown & Self-Cancel Panel */}
                  {isPending && (
                    <div className="px-4 py-3 bg-amber-50/70 border-b border-amber-200/70 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-1.5 text-amber-900 text-xs sm:text-sm font-bold tabular-nums">
                            <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                            <span>
                              Auto-confirms in {formatRemainingCountdown(remainingMs)}
                            </span>
                          </div>
                          <p className="text-xs text-amber-800/90 leading-snug">
                            You can cancel this order within 12 hours before it auto-confirms.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setCancelTargetOrder(order)}
                            className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Cancel Order</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => onAutoConfirmOrder(order.order_id)}
                          className="text-[11px] font-medium text-amber-800/80 hover:text-amber-950 underline underline-offset-2"
                        >
                          Simulate 12h Passed
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Visual Order Tracking Stepper */}
                  <div className="px-4 py-3.5 border-b border-zinc-100">
                    {isCancelled ? (
                      <div className="flex items-center gap-2 text-xs font-semibold text-rose-700">
                        <XCircle className="w-4 h-4 shrink-0" />
                        <span>
                          This order was cancelled during the 12-hour pending window.
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-5 gap-1">
                        {TRACKING_STEPS.map((step, idx) => {
                          const completed = idx <= activeStepIdx;
                          const isCurrent = idx === activeStepIdx;
                          return (
                            <div
                              key={step.status}
                              className="flex flex-col items-center text-center min-w-0 relative"
                            >
                              {idx > 0 && (
                                <div
                                  className={`absolute top-2.5 right-1/2 w-full h-0.5 -z-0 ${
                                    idx <= activeStepIdx
                                      ? "bg-[#F85606]"
                                      : "bg-zinc-200"
                                  }`}
                                />
                              )}
                              <div
                                className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors ${
                                  completed
                                    ? "bg-[#F85606] text-white"
                                    : "bg-zinc-200 text-zinc-500"
                                } ${
                                  isCurrent
                                    ? "ring-2 ring-orange-200"
                                    : ""
                                }`}
                              >
                                {idx + 1}
                              </div>
                              <span
                                className={`mt-1.5 text-[10px] sm:text-[11px] leading-tight break-words w-full ${
                                  completed
                                    ? "font-semibold text-zinc-900"
                                    : "text-zinc-400"
                                }`}
                              >
                                {step.shortLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Rich Ordered Items List with Product Thumbnails */}
                  <ul className="divide-y divide-zinc-100 px-4">
                    {order.items.map((item, idx) => (
                      <li
                        key={`${order.order_id}-${idx}`}
                        className="py-3 flex items-center gap-3 min-w-0"
                      >
                        <div className="w-16 h-14 rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200/70 shrink-0">
                          <ProductVisual src={item.image} alt={item.name} />
                        </div>

                        <div className="flex-1 min-w-0 space-y-0.5">
                          <p className="text-sm font-semibold text-zinc-900 line-clamp-2 leading-snug">
                            {item.name}
                          </p>
                          <p className="text-xs text-zinc-500 truncate">
                            {item.variant_label ? `${item.variant_label} · ` : ""}
                            Qty: {item.quantity} × {formatTaka(item.final_agreed_price)}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold text-zinc-950 tabular-nums">
                            {formatTaka(item.final_agreed_price * item.quantity)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Order Financial Summary Footer */}
                  <div className="px-4 py-3 bg-[#fafafa] border-t border-zinc-100 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-600">
                      <span>
                        Payment:{" "}
                        <strong className="text-zinc-800">
                          {order.payment_method === "COD"
                            ? "Cash on Delivery"
                            : order.payment_method === "ADVANCE_BKASH"
                            ? "Advance bKash"
                            : "Advance Nagad"}
                        </strong>
                      </span>
                      <span className="tabular-nums">
                        Subtotal {formatTaka(order.subtotal)} · Delivery{" "}
                        {formatTaka(order.delivery_charge)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-zinc-200/70">
                      {order.advance_discount > 0 ? (
                        <span className="text-emerald-700 font-semibold tabular-nums">
                          Advance Discount: -{formatTaka(order.advance_discount)}
                        </span>
                      ) : (
                        <span className="text-zinc-500">
                          Standard doorstep delivery
                        </span>
                      )}
                      <span className="text-sm sm:text-base font-extrabold text-[#F85606] tabular-nums">
                        Grand Total: {formatTaka(order.grand_total)}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* TAB 2: PROFILE & SETTINGS */}
      {activeTab === "profile" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Personal Information Card */}
          <section className="lg:col-span-5 bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-4 min-w-0">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-[#F85606]" />
              <h2 className="text-base font-bold text-zinc-950">
                Personal Information
              </h2>
            </div>

            {profileError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{profileError}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="profile-name"
                  className="text-xs font-medium text-zinc-700 block"
                >
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-[#F85606] outline-none"
                  required
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="profile-mobile"
                  className="text-xs font-medium text-zinc-700 block"
                >
                  Mobile Number (11-Digit BD)
                </label>
                <input
                  id="profile-mobile"
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  value={mobile}
                  onChange={(e) =>
                    setMobile(e.target.value.replace(/[^\d]/g, ""))
                  }
                  className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm font-mono text-zinc-900 focus:border-[#F85606] outline-none"
                  required
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="profile-email"
                  className="text-xs font-medium text-zinc-700 block"
                >
                  Email Address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-[#F85606] outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors"
              >
                Save Personal Info
              </button>

              {profileSaved && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  Personal details updated
                </p>
              )}
            </form>
          </section>

          {/* Saved Delivery Address Card (Vertically stacked dropdowns on mobile) */}
          <section className="lg:col-span-7 bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-4 min-w-0">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#F85606]" />
              <h2 className="text-base font-bold text-zinc-950">
                Saved Delivery Address
              </h2>
            </div>

            <form onSubmit={handleSaveAddress} className="space-y-3.5">
              {/* Vertically stacked on mobile -> 3 cols on sm+ so zero horizontal overflow */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <SearchableSelect
                  id="acc-division"
                  label="Division (বিভাগ)"
                  value={address.division}
                  options={BD_DIVISIONS}
                  searchPlaceholder="Search division..."
                  onChange={handleDivisionChange}
                />

                <SearchableSelect
                  id="acc-district"
                  label="District (জেলা)"
                  value={address.district}
                  options={districtsForDivision}
                  searchPlaceholder="Search district..."
                  onChange={handleDistrictChange}
                />

                <SearchableSelect
                  id="acc-upazila"
                  label="Upazila (উপজেলা)"
                  value={address.upazila}
                  options={upazilasForDistrict}
                  searchPlaceholder="Search upazila..."
                  onChange={(nextUpz) =>
                    setAddress((prev) => ({ ...prev, upazila: nextUpz }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="acc-exact-address"
                  className="text-xs font-medium text-zinc-700 block"
                >
                  Exact Delivery Address (House, Road, Area / Landmark)
                </label>
                <textarea
                  id="acc-exact-address"
                  rows={2}
                  value={address.exactAddress}
                  onChange={(e) =>
                    setAddress((prev) => ({
                      ...prev,
                      exactAddress: e.target.value,
                    }))
                  }
                  className="w-full p-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-[#F85606] outline-none resize-none"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto sm:px-6 h-10 rounded-lg bg-[#F85606] hover:bg-[#e04a02] text-white text-sm font-semibold transition-colors"
              >
                Save Delivery Address
              </button>

              {addressSaved && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 ml-0 sm:ml-3">
                  <CheckCircle2 className="w-4 h-4" />
                  Saved for 1-click checkouts
                </p>
              )}
            </form>
          </section>
        </div>
      )}

      {/* Cancel Order Confirmation Popup */}
      {cancelTargetOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm order cancellation"
        >
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
            onClick={() => setCancelTargetOrder(null)}
          />
          <div className="relative w-full max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3 className="text-base font-bold text-zinc-950">
                  Cancel Order #{cancelTargetOrder.order_id}?
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Are you sure you want to cancel this order? This action cannot be undone once cancelled.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setCancelTargetOrder(null)}
                className="h-10 rounded-lg border border-zinc-300 hover:bg-zinc-50 text-zinc-800 text-xs sm:text-sm font-semibold transition-colors"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={() => {
                  onCancelOrder(cancelTargetOrder.order_id);
                  setCancelTargetOrder(null);
                }}
                className="h-10 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                Yes, Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
