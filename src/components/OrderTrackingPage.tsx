import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  Search,
  Truck,
  XCircle,
} from "lucide-react";
import { Order, OrderStatus, StoreInfo } from "../types/store";
import { fetchPublicTrackedOrderFromSupabase } from "../lib/supabase";
import { formatTaka } from "../utils/formatters";
import { AppLanguage, getTranslations } from "../utils/i18n";
import ProductVisual from "./ProductVisual";

interface OrderTrackingPageProps {
  store: StoreInfo;
  initialOrderCode?: string;
  initialPhone?: string;
  language: AppLanguage;
  onBack: () => void;
  onOrderTracked?: (orderCode: string) => void;
}

const PROGRESS_STEPS: {
  key: OrderStatus;
  icon: "pending" | "confirmed" | "packed" | "shipped" | "delivered";
}[] = [
  { key: "Pending (12h Window)", icon: "pending" },
  { key: "Confirmed", icon: "confirmed" },
  { key: "Packed", icon: "packed" },
  { key: "Shipped", icon: "shipped" },
  { key: "Delivered", icon: "delivered" },
];

function getStepIndex(status: OrderStatus): number {
  const idx = PROGRESS_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

export default function OrderTrackingPage({
  store,
  initialOrderCode = "",
  initialPhone = "",
  language,
  onBack,
  onOrderTracked,
}: OrderTrackingPageProps) {
  const t = getTranslations(language);

  const [orderCodeInput, setOrderCodeInput] = useState(initialOrderCode);
  const [phoneInput, setPhoneInput] = useState(initialPhone);
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(initialOrderCode.trim()));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setOrderCodeInput(initialOrderCode);
    if (initialPhone) {
      setPhoneInput(initialPhone);
    }
  }, [initialOrderCode, initialPhone]);

  // Auto-load when opened via ?track=<orderCode> or Landing Page confirmation
  useEffect(() => {
    const cleanCode = initialOrderCode.trim();
    if (!cleanCode) return;

    let cancelled = false;
    setIsLoading(true);
    setErrorMessage(null);

    void (async () => {
      const res = await fetchPublicTrackedOrderFromSupabase({
        orderCode: cleanCode,
        phone: initialPhone.trim() || undefined,
        storeId: store.id || undefined,
        requirePhoneMatch: false,
      });
      if (cancelled) return;
      setIsLoading(false);

      if (!res.ok && res.errorMessage) {
        setTrackedOrder(null);
        setErrorMessage(res.errorMessage);
        return;
      }

      if (!res.order) {
        setTrackedOrder(null);
        setErrorMessage(t.trackOrderNotFound);
        return;
      }

      setTrackedOrder(res.order);
      onOrderTracked?.(res.order.order_code || res.order.order_id);
    })();

    return () => {
      cancelled = true;
    };
  }, [initialOrderCode, initialPhone, store.id, t.trackOrderNotFound]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = orderCodeInput.trim();
    const cleanPhone = phoneInput.trim();

    if (!cleanCode || !cleanPhone) {
      setErrorMessage(t.trackOrderRequiredFields);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetchPublicTrackedOrderFromSupabase({
        orderCode: cleanCode,
        phone: cleanPhone,
        storeId: store.id || undefined,
        requirePhoneMatch: true,
      });

      if (!res.ok && res.errorMessage) {
        setTrackedOrder(null);
        setErrorMessage(res.errorMessage);
        return;
      }

      if (!res.order) {
        setTrackedOrder(null);
        setErrorMessage(t.trackOrderNotFound);
        return;
      }

      setTrackedOrder(res.order);
      onOrderTracked?.(res.order.order_code || res.order.order_id);
    } finally {
      setIsLoading(false);
    }
  };

  const getStepLabel = (key: OrderStatus): string => {
    switch (key) {
      case "Pending (12h Window)":
        return t.trackOrderStepPending;
      case "Confirmed":
        return t.trackOrderStepConfirmed;
      case "Packed":
        return t.trackOrderStepPacked;
      case "Shipped":
        return t.trackOrderStepShipped;
      case "Delivered":
        return t.trackOrderStepDelivered;
      default:
        return key;
    }
  };

  const isCancelled = trackedOrder?.status === "Cancelled";
  const isReturned = trackedOrder?.status === "Returned";
  const activeStepIndex = trackedOrder ? getStepIndex(trackedOrder.status) : 0;

  return (
    <main className="max-w-3xl mx-auto px-3 sm:px-5 py-4 sm:py-7 space-y-4">
      <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 sm:p-6 shadow-xs space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-brand mb-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.home}</span>
            </button>
            <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-zinc-950">
              {t.trackOrderTitle}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 mt-1">
              {t.trackOrderSubtitle}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5 space-y-1">
            <label
              htmlFor="track-order-code"
              className="text-xs font-semibold text-zinc-700 block"
            >
              {t.trackOrderCodeLabel}
            </label>
            <input
              id="track-order-code"
              type="text"
              value={orderCodeInput}
              onChange={(e) => setOrderCodeInput(e.target.value)}
              placeholder={t.trackOrderCodePlaceholder}
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-300 bg-white focus:border-brand focus:ring-2 focus:ring-brand/15 outline-none text-sm font-mono text-zinc-950 placeholder:text-zinc-400"
            />
          </div>

          <div className="sm:col-span-4 space-y-1">
            <label
              htmlFor="track-order-phone"
              className="text-xs font-semibold text-zinc-700 block"
            >
              {t.trackOrderPhoneLabel}
            </label>
            <input
              id="track-order-phone"
              type="tel"
              inputMode="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder={t.trackOrderPhonePlaceholder}
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-300 bg-white focus:border-brand focus:ring-2 focus:ring-brand/15 outline-none text-sm font-mono text-zinc-950 placeholder:text-zinc-400"
            />
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 px-4 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>{t.trackOrderSubmitBtn}</span>
            </button>
          </div>
        </form>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-800 font-medium"
          >
            {errorMessage}
          </div>
        )}
      </div>

      {isLoading && !trackedOrder && (
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-10 flex flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-brand" />
          <p className="text-sm font-medium text-zinc-600">
            {t.trackOrderSearching}
          </p>
        </div>
      )}

      {trackedOrder && (
        <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 sm:p-6 shadow-xs space-y-6">
          {/* Header Meta */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-100">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                {t.lpOrderCodeLabel}
              </p>
              <p className="text-lg sm:text-xl font-extrabold font-mono text-zinc-950">
                #{trackedOrder.order_code || trackedOrder.order_id}
              </p>
              <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                {new Date(trackedOrder.created_at).toLocaleString(
                  language === "bn" ? "bn-BD" : "en-GB",
                  {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  }
                )}
              </p>
            </div>

            <span
              className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                isCancelled
                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                  : isReturned
                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                  : trackedOrder.status === "Delivered"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-brand/10 text-brand border border-brand/25"
              }`}
            >
              {trackedOrder.status}
            </span>
          </div>

          {/* Step-by-Step Progress Tracker */}
          {isCancelled ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-center gap-3">
              <XCircle className="w-6 h-6 text-rose-600 shrink-0" />
              <div>
                <p className="text-sm font-bold text-rose-900">
                  {t.trackOrderCancelledTitle}
                </p>
                {trackedOrder.cancelled_at && (
                  <p className="text-xs text-rose-700 mt-0.5 tabular-nums">
                    {new Date(trackedOrder.cancelled_at).toLocaleString(
                      language === "bn" ? "bn-BD" : "en-GB"
                    )}
                  </p>
                )}
              </div>
            </div>
          ) : isReturned ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-center gap-3">
              <RotateCcw className="w-6 h-6 text-amber-700 shrink-0" />
              <p className="text-sm font-bold text-amber-950">
                {t.trackOrderReturnedTitle}
              </p>
            </div>
          ) : (
            <div className="py-2">
              <div className="grid grid-cols-5 gap-1.5 sm:gap-3 relative">
                {PROGRESS_STEPS.map((step, idx) => {
                  const completed = idx <= activeStepIndex;
                  const isCurrent = idx === activeStepIndex;
                  return (
                    <div
                      key={step.key}
                      className="flex flex-col items-center text-center relative z-10"
                    >
                      <div
                        className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center border-2 transition-colors ${
                          completed
                            ? "bg-brand border-brand text-brand-fg shadow-xs"
                            : "bg-white border-zinc-200 text-zinc-400"
                        } ${isCurrent ? "ring-4 ring-brand/15" : ""}`}
                      >
                        {step.icon === "pending" ? (
                          <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
                        ) : step.icon === "confirmed" ? (
                          <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
                        ) : step.icon === "packed" ? (
                          <Package className="w-4 h-4 sm:w-5 sm:h-5" />
                        ) : step.icon === "shipped" ? (
                          <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
                        ) : (
                          <Check className="w-4 h-4 sm:w-5 sm:h-5" />
                        )}
                      </div>
                      <span
                        className={`mt-2 text-[10px] sm:text-xs leading-tight ${
                          completed
                            ? "font-bold text-zinc-950"
                            : "font-medium text-zinc-400"
                        }`}
                      >
                        {getStepLabel(step.key)}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand transition-all duration-300"
                  style={{
                    width: `${Math.max(
                      12,
                      Math.round(
                        ((activeStepIndex + 1) / PROGRESS_STEPS.length) * 100
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Ordered Items */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-500">
              {t.trackOrderItemsHeading} ({trackedOrder.items.length})
            </h2>
            <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/80 overflow-hidden bg-white">
              {trackedOrder.items.map((item, idx) => (
                <div
                  key={`${item.product_id}-${idx}`}
                  className="p-3 flex items-center gap-3"
                >
                  <div className="w-14 h-14 rounded-lg bg-zinc-100 overflow-hidden shrink-0">
                    <ProductVisual src={item.image} alt={item.name} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-zinc-950 line-clamp-2">
                      {item.name}
                    </p>
                    {item.variant_label && (
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        {item.variant_label}
                      </p>
                    )}
                    <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                      {formatTaka(item.final_agreed_price || item.unit_price)} ×{" "}
                      {item.quantity}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-extrabold text-[#F85606] tabular-nums">
                      {formatTaka(
                        (item.final_agreed_price || item.unit_price) *
                          item.quantity
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Delivery Info & Totals */}
          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-100">
            <div className="rounded-xl bg-[#fafafa] border border-zinc-200/80 p-3.5 space-y-2 text-xs">
              <h3 className="font-bold text-zinc-900">
                {t.trackOrderDeliveryHeading}
              </h3>
              <p className="font-semibold text-zinc-800">
                {trackedOrder.customer_name}
              </p>
              {trackedOrder.customer_mobile && (
                <p className="text-zinc-600 flex items-center gap-1.5 font-mono">
                  <Phone className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>{trackedOrder.customer_mobile}</span>
                </p>
              )}
              {(trackedOrder.delivery_address?.exactAddress ||
                trackedOrder.delivery_address?.district) && (
                <p className="text-zinc-600 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                  <span>
                    {[
                      trackedOrder.delivery_address?.exactAddress,
                      trackedOrder.delivery_address?.upazila,
                      trackedOrder.delivery_address?.district,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </p>
              )}
              <p className="text-zinc-600">
                {t.paymentMethod}:{" "}
                <span className="font-semibold text-zinc-900">
                  {trackedOrder.payment_method}
                </span>
              </p>
            </div>

            <div className="rounded-xl bg-[#fafafa] border border-zinc-200/80 p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-600 tabular-nums">
                <span>{t.subtotal}</span>
                <span>{formatTaka(trackedOrder.subtotal)}</span>
              </div>
              <div className="flex justify-between text-zinc-600 tabular-nums">
                <span>{t.deliveryCharge}</span>
                <span>{formatTaka(trackedOrder.delivery_charge)}</span>
              </div>
              {trackedOrder.promo_discount !== undefined &&
                trackedOrder.promo_discount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium tabular-nums">
                    <span>
                      {t.promoCouponDiscount(trackedOrder.promo_code || "PROMO")}
                    </span>
                    <span>-{formatTaka(trackedOrder.promo_discount)}</span>
                  </div>
                )}
              {trackedOrder.advance_discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium tabular-nums">
                  <span>{t.advanceDiscount}</span>
                  <span>-{formatTaka(trackedOrder.advance_discount)}</span>
                </div>
              )}
              <div className="pt-2 mt-1 border-t border-zinc-200 flex justify-between items-center text-sm font-extrabold text-zinc-950 tabular-nums">
                <span>{t.grandTotal}</span>
                <span className="text-[#F85606] text-base">
                  {formatTaka(trackedOrder.grand_total)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
