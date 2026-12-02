import React, { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  AlertCircle,
  Edit3,
} from "lucide-react";
import { STORE_CONFIG } from "../config/storeConfig";
import { BD_DIVISIONS, BD_LOCATIONS } from "../data/bdLocations";
import {
  CartItem,
  CustomerAddress,
  CustomerUser,
  Order,
  PaymentMethod,
} from "../types/store";
import {
  calculateDeliveryFee,
  formatTaka,
  isInsideDhaka,
  normalizeBDPhone,
  validateBDPhone,
} from "../utils/formatters";
import ProductVisual from "./ProductVisual";

interface CheckoutPageProps {
  currentUser: CustomerUser;
  items: CartItem[];
  initialAdvancePayment: boolean;
  onUpdateUserAddress: (address: CustomerAddress) => void;
  onPlaceOrder: (order: Order) => void;
  onBackHome: () => void;
  onOpenAccountOrders: () => void;
}

export default function CheckoutPage({
  currentUser,
  items,
  initialAdvancePayment,
  onUpdateUserAddress,
  onPlaceOrder,
  onBackHome,
  onOpenAccountOrders,
}: CheckoutPageProps) {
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
  const deliveryCharge = calculateDeliveryFee(address.district);
  const isAdvance = paymentMethod !== "COD";
  const advanceDiscount = isAdvance ? STORE_CONFIG.advancePaymentDiscount : 0;
  const grandTotal = Math.max(0, subtotal + deliveryCharge - advanceDiscount);

  const handleConfirmOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (items.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    if (!address.exactAddress.trim()) {
      setError("Please enter your exact delivery address.");
      return;
    }

    if (isAdvance) {
      if (!validateBDPhone(senderPhone)) {
        setError("Enter a valid 11-digit bKash/Nagad sender mobile number starting with 01.");
        return;
      }
      if (trxId.trim().length < 5) {
        setError("Enter the payment Transaction ID (TrxID) to verify your ৳30 advance discount.");
        return;
      }
    }

    if (editingAddress && saveAsDefault) {
      onUpdateUserAddress(address);
    }

    const order: Order = {
      order_id: `DB-${Math.floor(100000 + Math.random() * 900000)}`,
      store_id: STORE_CONFIG.store_id,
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
      status: "Confirmed",
      created_at: new Date().toISOString(),
    };

    onPlaceOrder(order);
    setConfirmedOrder(order);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (confirmedOrder) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-emerald-700 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              <span>Order Confirmed · Preparing Shipment</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950">
              Thank you, {confirmedOrder.customer_name.split(" ")[0]}
            </h1>
            <p className="text-sm text-zinc-600">
              Order <span className="font-mono font-semibold text-zinc-900">{confirmedOrder.order_id}</span> has been recorded. We will confirm dispatch via SMS to{" "}
              <span className="font-mono font-semibold text-zinc-900">{confirmedOrder.customer_mobile}</span>.
            </p>
          </div>

          <div className="border-t border-b border-zinc-200 py-4 space-y-2 text-sm">
            <p className="font-semibold text-zinc-900">Delivery Destination</p>
            <p className="text-zinc-600">
              {confirmedOrder.delivery_address.exactAddress},{" "}
              {confirmedOrder.delivery_address.upazila},{" "}
              {confirmedOrder.delivery_address.district},{" "}
              {confirmedOrder.delivery_address.division}
            </p>
            <p className="text-xs text-zinc-500 pt-1">
              Payment Method:{" "}
              <span className="font-semibold text-zinc-800">
                {confirmedOrder.payment_method === "COD"
                  ? "Cash on Delivery"
                  : confirmedOrder.payment_method === "ADVANCE_BKASH"
                  ? `Advance Payment via bKash (TrxID: ${confirmedOrder.advance_trx_id})`
                  : `Advance Payment via Nagad (TrxID: ${confirmedOrder.advance_trx_id})`}
              </span>
            </p>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600">
              <span>Items Subtotal</span>
              <span className="tabular-nums font-medium text-zinc-900">
                {formatTaka(confirmedOrder.subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>Delivery Charge</span>
              <span className="tabular-nums font-medium text-zinc-900">
                {formatTaka(confirmedOrder.delivery_charge)}
              </span>
            </div>
            {confirmedOrder.advance_discount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Advance Payment Discount</span>
                <span className="tabular-nums">
                  -{formatTaka(confirmedOrder.advance_discount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-zinc-950 pt-2 border-t border-zinc-200">
              <span>Total Amount</span>
              <span className="tabular-nums">{formatTaka(confirmedOrder.grand_total)}</span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenAccountOrders}
              className="h-11 rounded-lg border border-zinc-300 hover:border-zinc-900 text-zinc-900 font-semibold text-sm transition-colors"
            >
              View Order History
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="h-11 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm transition-colors"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-600 hover:text-zinc-950 mb-5"
      >
        <ArrowLeft className="w-4 h-4" />
        Continue Shopping
      </button>

      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-950 mb-6">
        Checkout
      </h1>

      <form onSubmit={handleConfirmOrder} className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: 1-Click Saved Address + Payment Selection */}
        <div className="lg:col-span-7 space-y-6">
          {error && (
            <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-sm text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Saved Delivery Address (1-Click Ready) */}
          <section className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-700" />
                <h2 className="text-base font-bold text-zinc-950">
                  Delivery Address
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingAddress((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{editingAddress ? "Use Saved View" : "Change Address"}</span>
              </button>
            </div>

            {!editingAddress ? (
              <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200/80 space-y-1 text-sm">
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
                      ? "Inside Dhaka (৳60)"
                      : "Outside Dhaka (৳120)"}
                  </span>
                </p>
              </div>
            ) : (
              <div className="space-y-3.5 pt-1">
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-700 block">
                      Division (বিভাগ)
                    </label>
                    <select
                      value={address.division}
                      onChange={(e) => handleDivisionChange(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-lg border border-zinc-300 bg-white text-sm text-zinc-900 focus:border-emerald-700 outline-none"
                    >
                      {BD_DIVISIONS.map((div) => (
                        <option key={div} value={div}>
                          {div}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-700 block">
                      District (জেলা)
                    </label>
                    <select
                      value={address.district}
                      onChange={(e) => handleDistrictChange(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-lg border border-zinc-300 bg-white text-sm text-zinc-900 focus:border-emerald-700 outline-none"
                    >
                      {districtsForDivision.map((dist) => (
                        <option key={dist} value={dist}>
                          {dist}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-700 block">
                      Upazila (উপজেলা)
                    </label>
                    <select
                      value={address.upazila}
                      onChange={(e) =>
                        setAddress((prev) => ({ ...prev, upazila: e.target.value }))
                      }
                      className="w-full h-10 px-2.5 rounded-lg border border-zinc-300 bg-white text-sm text-zinc-900 focus:border-emerald-700 outline-none"
                    >
                      {upazilasForDistrict.map((upz) => (
                        <option key={upz} value={upz}>
                          {upz}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700 block">
                    Exact Delivery Address (House, Road, Area / Landmark)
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
                    className="w-full p-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-emerald-700 outline-none resize-none"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveAsDefault}
                    onChange={(e) => setSaveAsDefault(e.target.checked)}
                    className="w-4 h-4 rounded border-zinc-300 text-emerald-700 focus:ring-emerald-700"
                  />
                  <span>Update saved default address in my profile for future 1-click orders</span>
                </label>
              </div>
            )}
          </section>

          {/* 2. Payment Method & Advance Payment Discount */}
          <section className="bg-white rounded-xl border border-zinc-200 p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-950">Payment Method</h2>

            <div className="space-y-3">
              <label
                className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === "COD"
                    ? "border-emerald-700 bg-emerald-50/40"
                    : "border-zinc-200 hover:border-zinc-300"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "COD"}
                  onChange={() => setPaymentMethod("COD")}
                  className="mt-1 w-4 h-4 text-emerald-700 focus:ring-emerald-700"
                />
                <div>
                  <p className="text-sm font-bold text-zinc-950">
                    Cash on Delivery (COD)
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Pay full amount in cash when the rider delivers to your doorstep.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === "ADVANCE_BKASH"
                    ? "border-emerald-700 bg-emerald-50/40"
                    : "border-zinc-200 hover:border-zinc-300"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "ADVANCE_BKASH"}
                  onChange={() => setPaymentMethod("ADVANCE_BKASH")}
                  className="mt-1 w-4 h-4 text-emerald-700 focus:ring-emerald-700"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-zinc-950">
                      Advance Payment via bKash
                    </p>
                    <span className="text-xs font-bold text-emerald-700 tabular-nums">
                      -৳{STORE_CONFIG.advancePaymentDiscount} Discount
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Send payment to Merchant bKash{" "}
                    <span className="font-mono font-semibold text-zinc-800">
                      {STORE_CONFIG.bkashMerchant}
                    </span>{" "}
                    and enjoy an instant ৳30 discount.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === "ADVANCE_NAGAD"
                    ? "border-emerald-700 bg-emerald-50/40"
                    : "border-zinc-200 hover:border-zinc-300"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "ADVANCE_NAGAD"}
                  onChange={() => setPaymentMethod("ADVANCE_NAGAD")}
                  className="mt-1 w-4 h-4 text-emerald-700 focus:ring-emerald-700"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-zinc-950">
                      Advance Payment via Nagad
                    </p>
                    <span className="text-xs font-bold text-emerald-700 tabular-nums">
                      -৳{STORE_CONFIG.advancePaymentDiscount} Discount
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Send payment to Merchant Nagad{" "}
                    <span className="font-mono font-semibold text-zinc-800">
                      {STORE_CONFIG.nagadMerchant}
                    </span>{" "}
                    and enjoy an instant ৳30 discount.
                  </p>
                </div>
              </label>
            </div>

            {isAdvance && (
              <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 grid sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-800 block">
                    Sender Mobile Number *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value.replace(/[^\d]/g, ""))}
                    placeholder="017XXXXXXXX"
                    className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm font-mono text-zinc-900 focus:border-emerald-700 outline-none"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-800 block">
                    Transaction ID (TrxID) *
                  </label>
                  <input
                    type="text"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="e.g. BKS8492A1X"
                    className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm font-mono uppercase text-zinc-900 focus:border-emerald-700 outline-none"
                    required
                  />
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Order Summary */}
        <aside className="lg:col-span-5 bg-white rounded-xl border border-zinc-200 p-5 sm:p-6 space-y-5 lg:sticky lg:top-20">
          <h2 className="text-base font-bold text-zinc-950">Order Summary</h2>

          <ul className="divide-y divide-zinc-100 max-h-72 overflow-y-auto">
            {items.map((item) => (
              <li key={item.key} className="py-3 flex items-center gap-3">
                <div className="w-14 h-12 rounded-md overflow-hidden bg-zinc-100 border border-zinc-200/60 shrink-0">
                  <ProductVisual src={item.image} alt={item.name} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-zinc-900 truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {item.variant_label ? `${item.variant_label} · ` : ""}Qty {item.quantity}
                  </p>
                </div>
                <p className="text-sm font-bold text-zinc-950 tabular-nums shrink-0">
                  {formatTaka(item.final_agreed_price * item.quantity)}
                </p>
              </li>
            ))}
          </ul>

          <div className="space-y-2 text-sm pt-3 border-t border-zinc-200">
            <div className="flex justify-between text-zinc-600">
              <span>Subtotal</span>
              <span className="font-semibold text-zinc-900 tabular-nums">
                {formatTaka(subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>
                Delivery ({isInsideDhaka(address.district) ? "Inside Dhaka" : address.district})
              </span>
              <span className="font-semibold text-zinc-900 tabular-nums">
                {formatTaka(deliveryCharge)}
              </span>
            </div>
            {advanceDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Advance Payment Discount</span>
                <span className="tabular-nums">-{formatTaka(advanceDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-extrabold text-zinc-950 pt-3 border-t border-zinc-200">
              <span>Grand Total</span>
              <span className="tabular-nums">{formatTaka(grandTotal)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={items.length === 0}
            className="w-full h-12 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm transition-colors disabled:opacity-40"
          >
            Place Order · {formatTaka(grandTotal)}
          </button>
        </aside>
      </form>
    </main>
  );
}
