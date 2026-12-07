import React, { useState } from "react";
import {
  ArrowLeft,
  Clock,
  MapPin,
  AlertCircle,
  Edit3,
} from "lucide-react";
import { BD_DIVISIONS, BD_LOCATIONS } from "../data/bdLocations";
import {
  CartItem,
  CustomerAddress,
  CustomerUser,
  Order,
  PaymentMethod,
  StoreInfo,
} from "../types/store";
import {
  calculateDeliveryFee,
  formatTaka,
  isInsideDhaka,
  normalizeBDPhone,
  validateBDPhone,
} from "../utils/formatters";
import { AppLanguage, getTranslations } from "../utils/i18n";
import ProductVisual from "./ProductVisual";
import SearchableSelect from "./SearchableSelect";

interface CheckoutPageProps {
  store: StoreInfo;
  currentUser: CustomerUser;
  items: CartItem[];
  initialAdvancePayment: boolean;
  language: AppLanguage;
  onUpdateUserAddress: (address: CustomerAddress) => void;
  onPlaceOrder: (order: Order) => void;
  onOpenProductById: (productId: string) => void;
  onBackHome: () => void;
  onOpenAccountOrders: () => void;
}

export default function CheckoutPage({
  store,
  currentUser,
  items,
  initialAdvancePayment,
  language,
  onUpdateUserAddress,
  onPlaceOrder,
  onOpenProductById,
  onBackHome,
  onOpenAccountOrders,
}: CheckoutPageProps) {
  const t = getTranslations(language);
  const [address, setAddress] = useState<CustomerAddress>(currentUser.address);
  const [editingAddress, setEditingAddress] = useState(false);
  const [saveAsDefault, setSaveAsDefault] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialAdvancePayment ? "ADVANCE_BKASH" : "COD"
  );
  const [senderPhone, setSenderPhone] = useState(currentUser.mobile);
  const [trxId, setTrxId] = useState("");
  const [error, setError] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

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

  const subtotal = items.reduce(
    (sum, item) => sum + item.final_agreed_price * item.quantity,
    0
  );
  const deliveryCharge = calculateDeliveryFee(
    address.district,
    store.deliveryFees
  );
  const isAdvance = paymentMethod !== "COD";
  const advanceDiscount = isAdvance ? store.advancePaymentDiscount : 0;
  const grandTotal = Math.max(0, subtotal + deliveryCharge - advanceDiscount);

  const handleConfirmOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (items.length === 0) {
      setError(t.emptyCartTitle);
      return;
    }

    if (!address.exactAddress.trim()) {
      setError(
        language === "bn"
          ? "অনুগ্রহ করে আপনার সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।"
          : "Please enter your exact delivery address."
      );
      return;
    }

    if (isAdvance) {
      if (!validateBDPhone(senderPhone)) {
        setError(
          language === "bn"
            ? "০১ দিয়ে শুরু হওয়া সঠিক ১১ সংখ্যার বিকাশ/নগদ নম্বর দিন।"
            : "Enter a valid 11-digit bKash/Nagad sender mobile number starting with 01."
        );
        return;
      }
      if (trxId.trim().length < 5) {
        setError(
          language === "bn"
            ? "৳৩০ অগ্রিম ছাড় যাচাই করতে সঠিক Transaction ID (TrxID) লিখুন।"
            : "Enter the payment Transaction ID (TrxID) to verify your ৳30 advance discount."
        );
        return;
      }
    }

    if (editingAddress && saveAsDefault) {
      onUpdateUserAddress(address);
    }

    const now = new Date();
    const pendingUntil = new Date(now.getTime() + 12 * 60 * 60 * 1000);

    const order: Order = {
      order_id: `ORD-${Math.floor(100000 + Math.random() * 900000)}`,
      store_id: store.id,
      customer_id: currentUser.id,
      customer_name: currentUser.fullName,
      customer_mobile: currentUser.mobile,
      customer_email: currentUser.email,
      delivery_address: address,
      items: items.map((item) => ({
        product_id: item.product_id,
        name: item.name,
        variant_id: item.variant_id,
        variant_label: item.variant_label,
        quantity: item.quantity,
        unit_price: item.unit_price,
        final_agreed_price: item.final_agreed_price,
        specs: item.specs,
        image: item.image,
        visualKey: item.visualKey,
      })),
      subtotal,
      delivery_charge: deliveryCharge,
      advance_discount: advanceDiscount,
      grand_total: grandTotal,
      payment_method: paymentMethod,
      advance_sender_phone: isAdvance ? normalizeBDPhone(senderPhone) : undefined,
      advance_trx_id: isAdvance ? trxId.trim().toUpperCase() : undefined,
      status: "Pending (12h Window)",
      created_at: now.toISOString(),
      pending_until: pendingUntil.toISOString(),
    };

    onPlaceOrder(order);
    setConfirmedOrder(order);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (confirmedOrder) {
    return (
      <main className="w-full max-w-2xl mx-auto px-3 sm:px-6 py-6 sm:py-12 overflow-x-hidden">
        <div className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md font-semibold text-xs sm:text-sm">
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                {language === "bn"
                  ? "অর্ডার সম্পন্ন · পেন্ডিং (১২ ঘণ্টা উইন্ডো)"
                  : "Order Placed · Pending (12h Window)"}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950 break-words">
              {language === "bn"
                ? `ধন্যবাদ, ${confirmedOrder.customer_name.split(" ")[0]}`
                : `Thank you, ${confirmedOrder.customer_name.split(" ")[0]}`}
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed">
              {language === "bn" ? (
                <>
                  অর্ডার{" "}
                  <span className="font-mono font-semibold text-zinc-900">
                    {confirmedOrder.order_id}
                  </span>{" "}
                  সফলভাবে গ্রহণ করা হয়েছে এবং ১২ ঘণ্টা পর অটো-কনফার্ম হবে। এর মধ্যে আপনি{" "}
                  <span className="font-semibold text-zinc-900">{t.myOrders}</span>{" "}
                  থেকে অর্ডার বাতিল করতে পারবেন।
                </>
              ) : (
                <>
                  Order{" "}
                  <span className="font-mono font-semibold text-zinc-900">
                    {confirmedOrder.order_id}
                  </span>{" "}
                  has been recorded and will auto-confirm in 12 hours. You can cancel
                  this order anytime during the 12-hour window from{" "}
                  <span className="font-semibold text-zinc-900">My Orders</span>.
                </>
              )}
            </p>
          </div>

          <div className="border-t border-b border-zinc-200 py-4 space-y-1.5 text-sm">
            <p className="font-semibold text-zinc-900">{t.deliveryAddress}</p>
            <p className="text-zinc-600 break-words">
              {confirmedOrder.delivery_address.exactAddress},{" "}
              {confirmedOrder.delivery_address.upazila},{" "}
              {confirmedOrder.delivery_address.district},{" "}
              {confirmedOrder.delivery_address.division}
            </p>
            <p className="text-xs text-zinc-500 pt-1">
              {t.paymentMethod}:{" "}
              <span className="font-semibold text-zinc-800">
                {confirmedOrder.payment_method === "COD"
                  ? t.cashOnDelivery
                  : confirmedOrder.payment_method === "ADVANCE_BKASH"
                  ? `${t.advanceBkash} (TrxID: ${confirmedOrder.advance_trx_id})`
                  : `${t.advanceNagad} (TrxID: ${confirmedOrder.advance_trx_id})`}
              </span>
            </p>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600">
              <span>{t.subtotal}</span>
              <span className="tabular-nums font-medium text-zinc-900">
                {formatTaka(confirmedOrder.subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>{t.deliveryCharge}</span>
              <span className="tabular-nums font-medium text-zinc-900">
                {formatTaka(confirmedOrder.delivery_charge)}
              </span>
            </div>
            {confirmedOrder.advance_discount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>{t.advanceDiscount}</span>
                <span className="tabular-nums">
                  -{formatTaka(confirmedOrder.advance_discount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-zinc-950 pt-2 border-t border-zinc-200">
              <span>{t.grandTotal}</span>
              <span className="tabular-nums text-[#F85606]">
                {formatTaka(confirmedOrder.grand_total)}
              </span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenAccountOrders}
              className="h-11 rounded-lg border border-zinc-300 hover:border-zinc-900 text-zinc-900 font-semibold text-sm transition-colors"
            >
              {t.viewAllOrders}
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="h-11 rounded-lg bg-[#F85606] hover:bg-[#e04a02] text-white font-semibold text-sm transition-colors"
            >
              {t.continueShopping}
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="w-full max-w-6xl mx-auto px-3 sm:px-5 pt-5 sm:pt-7 pb-20 sm:pb-14 overflow-x-clip">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-600 hover:text-[#F85606] mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        {t.continueShopping}
      </button>

      <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-950 mb-5">
        {t.checkout}
      </h1>

      <form
        onSubmit={handleConfirmOrder}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Left Column: 1-Click Saved Address + Payment Selection */}
        <div className="lg:col-span-7 min-w-0 space-y-4">
          {error && (
            <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-sm text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Saved Delivery Address (1-Click Ready) */}
          <section className="bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-4 overflow-visible">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#F85606]" />
                <h2 className="text-base font-bold text-zinc-950">
                  {t.deliveryAddress}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingAddress((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#F85606] hover:underline"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{editingAddress ? t.doneEditing : t.changeAddress}</span>
              </button>
            </div>

            {!editingAddress ? (
              <div className="p-3.5 rounded-lg bg-[#fafafa] border border-zinc-200/80 space-y-1 text-sm">
                <p className="font-bold text-zinc-950">
                  {currentUser.fullName}{" "}
                  <span className="font-mono font-normal text-zinc-600 ml-2">
                    {currentUser.mobile}
                  </span>
                </p>
                <p className="text-zinc-700">{address.exactAddress}</p>
                <p className="text-zinc-500 text-xs">
                  {address.upazila}, {address.district}, {address.division} ·{" "}
                  <span className="font-semibold text-zinc-800 tabular-nums">
                    {isInsideDhaka(address.district)
                      ? `Inside Dhaka (${formatTaka(store.deliveryFees.insideDhaka)})`
                      : `Outside Dhaka (${formatTaka(store.deliveryFees.outsideDhaka)})`}
                  </span>
                </p>
              </div>
            ) : (
              <div className="space-y-3.5 pt-1 min-w-0">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <SearchableSelect
                    label="Division (বিভাগ)"
                    value={address.division}
                    options={BD_DIVISIONS}
                    searchPlaceholder="Search division..."
                    onChange={handleDivisionChange}
                  />

                  <SearchableSelect
                    label="District (জেলা)"
                    value={address.district}
                    options={districtsForDivision}
                    searchPlaceholder="Search district..."
                    onChange={handleDistrictChange}
                  />

                  <SearchableSelect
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
                  <label className="text-xs font-medium text-zinc-700 block">
                    {language === "bn"
                      ? "সম্পূর্ণ ডেলিভারি ঠিকানা (বাসা, রোড, এলাকা)"
                      : "Exact Delivery Address (House, Road, Area / Landmark)"}
                  </label>
                  <textarea
                    rows={2}
                    value={address.exactAddress}
                    onChange={(e) =>
                      setAddress((prev) => ({
                        ...prev,
                        exactAddress: e.target.value,
                      }))
                    }
                    className="w-full p-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-[#F85606] outline-none resize-none"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveAsDefault}
                    onChange={(e) => setSaveAsDefault(e.target.checked)}
                    className="w-4 h-4 rounded border-zinc-300 accent-[#F85606]"
                  />
                  <span>
                    {language === "bn"
                      ? "ভবিষ্যতের অর্ডারের জন্য ডিফল্ট ঠিকানা হিসেবে সংরক্ষণ করুন"
                      : "Save as default address for future 1-click orders"}
                  </span>
                </label>
              </div>
            )}
          </section>

          {/* 2. Payment Method & Advance Payment Discount */}
          <section className="bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-3.5">
            <h2 className="text-base font-bold text-zinc-950">
              {t.paymentMethod}
            </h2>

            <div className="space-y-2.5">
              <label
                className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                  paymentMethod === "COD"
                    ? "border-[#F85606] bg-orange-50/40"
                    : "border-zinc-200 hover:border-zinc-300"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "COD"}
                  onChange={() => setPaymentMethod("COD")}
                  className="mt-0.5 w-4 h-4 accent-[#F85606]"
                />
                <div>
                  <p className="text-sm font-bold text-zinc-950">
                    {t.cashOnDelivery}
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {language === "bn"
                      ? "পণ্য হাতে পেয়ে ডেলিভারি ম্যানের কাছে নগদ পরিশোধ করুন।"
                      : "Pay in cash when the rider delivers to your doorstep."}
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                  paymentMethod === "ADVANCE_BKASH"
                    ? "border-[#F85606] bg-orange-50/40"
                    : "border-zinc-200 hover:border-zinc-300"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "ADVANCE_BKASH"}
                  onChange={() => setPaymentMethod("ADVANCE_BKASH")}
                  className="mt-0.5 w-4 h-4 accent-[#F85606]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-zinc-950">
                      {t.advanceBkash}
                    </p>
                    <span className="text-xs font-bold text-emerald-700 tabular-nums">
                      -৳{store.advancePaymentDiscount} Off
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {store.bkashMerchant ? (
                      <>
                        Merchant bKash{" "}
                        <span className="font-mono font-semibold text-zinc-800">
                          {store.bkashMerchant}
                        </span>{" "}
                        ·{" "}
                      </>
                    ) : null}
                    {t.advancePaymentSub}
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                  paymentMethod === "ADVANCE_NAGAD"
                    ? "border-[#F85606] bg-orange-50/40"
                    : "border-zinc-200 hover:border-zinc-300"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "ADVANCE_NAGAD"}
                  onChange={() => setPaymentMethod("ADVANCE_NAGAD")}
                  className="mt-0.5 w-4 h-4 accent-[#F85606]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-zinc-950">
                      {t.advanceNagad}
                    </p>
                    <span className="text-xs font-bold text-emerald-700 tabular-nums">
                      -৳{store.advancePaymentDiscount} Off
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {store.nagadMerchant ? (
                      <>
                        Merchant Nagad{" "}
                        <span className="font-mono font-semibold text-zinc-800">
                          {store.nagadMerchant}
                        </span>{" "}
                        ·{" "}
                      </>
                    ) : null}
                    {t.advancePaymentSub}
                  </p>
                </div>
              </label>
            </div>

            {isAdvance && (
              <div className="p-3.5 rounded-lg bg-[#fafafa] border border-zinc-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 min-w-0">
                  <label className="text-xs font-semibold text-zinc-800 block">
                    {language === "bn"
                      ? "সেন্ডার মোবাইল নম্বর *"
                      : "Sender Mobile Number *"}
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    value={senderPhone}
                    onChange={(e) =>
                      setSenderPhone(e.target.value.replace(/[^\d]/g, ""))
                    }
                    placeholder="017XXXXXXXX"
                    className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm font-mono text-zinc-900 focus:border-[#F85606] outline-none"
                    required
                  />
                </div>

                <div className="space-y-1 min-w-0">
                  <label className="text-xs font-semibold text-zinc-800 block">
                    Transaction ID (TrxID) *
                  </label>
                  <input
                    type="text"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="e.g. BKS8492A1X"
                    className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm font-mono uppercase text-zinc-900 focus:border-[#F85606] outline-none"
                    required
                  />
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Order Summary */}
        <aside className="lg:col-span-5 min-w-0 bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-4 lg:sticky lg:top-20">
          <h2 className="text-base font-bold text-zinc-950">{t.orderSummary}</h2>

          <ul className="divide-y divide-zinc-100 max-h-72 overflow-y-auto">
            {items.map((item) => (
              <li key={item.key} className="py-2.5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenProductById(item.product_id)}
                  aria-label={item.name}
                  className="w-13 h-11 rounded-md overflow-hidden bg-zinc-100 border border-zinc-200/60 hover:border-[#F85606] shrink-0 group cursor-pointer transition-colors"
                >
                  <ProductVisual
                    src={item.image}
                    alt={item.name}
                    className="group-hover:scale-105 transition-transform duration-150"
                  />
                </button>
                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenProductById(item.product_id)}
                    className="text-left text-sm font-medium text-zinc-900 hover:text-[#F85606] truncate block w-full cursor-pointer transition-colors"
                  >
                    {item.name}
                  </button>
                  <p className="text-xs text-zinc-500">
                    {item.variant_label ? `${item.variant_label} · ` : ""}
                    {t.quantity} {item.quantity}
                  </p>
                </div>
                <p className="text-sm font-bold text-zinc-950 tabular-nums shrink-0">
                  {formatTaka(item.final_agreed_price * item.quantity)}
                </p>
              </li>
            ))}
          </ul>

          <div className="space-y-1.5 text-sm pt-3 border-t border-zinc-200">
            <div className="flex justify-between text-zinc-600">
              <span>{t.subtotal}</span>
              <span className="font-semibold text-zinc-900 tabular-nums">
                {formatTaka(subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>
                {t.deliveryCharge} (
                {isInsideDhaka(address.district)
                  ? "Inside Dhaka"
                  : address.district}
                )
              </span>
              <span className="font-semibold text-zinc-900 tabular-nums">
                {formatTaka(deliveryCharge)}
              </span>
            </div>
            {advanceDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>{t.advanceDiscount}</span>
                <span className="tabular-nums">
                  -{formatTaka(advanceDiscount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-lg font-extrabold text-zinc-950 pt-2.5 border-t border-zinc-200">
              <span>{t.grandTotal}</span>
              <span className="tabular-nums text-[#F85606]">
                {formatTaka(grandTotal)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={items.length === 0}
            className="w-full h-12 rounded-lg bg-[#F85606] hover:bg-[#e04a02] text-white font-semibold text-sm transition-colors disabled:opacity-40"
          >
            {t.placeOrder} · {formatTaka(grandTotal)}
          </button>
        </aside>
      </form>
    </main>
  );
}
