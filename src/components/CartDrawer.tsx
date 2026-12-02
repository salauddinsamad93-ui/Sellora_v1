import React from "react";
import { X, Minus, Plus, Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { STORE_CONFIG } from "../config/storeConfig";
import { ALL_DISTRICTS } from "../data/bdLocations";
import { CartItem } from "../types/store";
import {
  calculateDeliveryFee,
  formatTaka,
  isInsideDhaka,
} from "../utils/formatters";
import ProductVisual from "./ProductVisual";

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  selectedDistrict: string;
  advancePaymentEnabled: boolean;
  onChangeDistrict: (district: string) => void;
  onToggleAdvancePayment: (enabled: boolean) => void;
  onUpdateQty: (itemKey: string, delta: number) => void;
  onRemoveItem: (itemKey: string) => void;
  onClose: () => void;
  onProceedCheckout: () => void;
}

export default function CartDrawer({
  isOpen,
  items,
  selectedDistrict,
  advancePaymentEnabled,
  onChangeDistrict,
  onToggleAdvancePayment,
  onUpdateQty,
  onRemoveItem,
  onClose,
  onProceedCheckout,
}: CartDrawerProps) {
  if (!isOpen) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + item.final_agreed_price * item.quantity,
    0
  );
  const deliveryCharge = items.length > 0 ? calculateDeliveryFee(selectedDistrict) : 0;
  const advanceDiscount =
    items.length > 0 && advancePaymentEnabled
      ? STORE_CONFIG.advancePaymentDiscount
      : 0;
  const grandTotal = Math.max(0, subtotal + deliveryCharge - advanceDiscount);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      <div
        className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-zinc-950">Shopping Cart</h2>
            <p className="text-xs text-zinc-500 tabular-nums">
              {items.reduce((sum, i) => sum + i.quantity, 0)} items selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-600 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items List */}
        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <p className="text-base font-bold text-zinc-900">Your cart is empty</p>
            <p className="text-sm text-zinc-500 max-w-xs">
              Add appliances, cotton shirts, or home essentials to estimate delivery and checkout.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-5 py-2.5 rounded-lg bg-zinc-900 text-white text-sm font-semibold hover:bg-zinc-800 transition-colors"
            >
              Continue Shopping
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 px-5">
              {items.map((item) => (
                <div key={item.key} className="py-4 flex gap-3.5">
                  <div className="w-20 h-16 rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200/70 shrink-0">
                    <ProductVisual src={item.image} alt={item.name} />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-zinc-900 line-clamp-2 leading-snug">
                        {item.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.key)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1 text-zinc-400 hover:text-rose-600 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {item.variant_label && (
                      <p className="text-xs text-zinc-500">{item.variant_label}</p>
                    )}

                    <div className="pt-1.5 flex items-center justify-between gap-3">
                      <div className="inline-flex items-center border border-zinc-200 rounded-md">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          aria-label="Decrease quantity"
                          className="w-7 h-7 flex items-center justify-center text-zinc-600 hover:bg-zinc-100"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-bold text-zinc-900 tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, 1)}
                          aria-label="Increase quantity"
                          className="w-7 h-7 flex items-center justify-center text-zinc-600 hover:bg-zinc-100"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p className="text-sm font-bold text-zinc-950 tabular-nums">
                        {formatTaka(item.final_agreed_price * item.quantity)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Smart Price Calculator Footer */}
            <div className="border-t border-zinc-200 bg-zinc-50 p-5 space-y-4">
              {/* Delivery Zone Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="cart-district-select" className="font-semibold text-zinc-800">
                    Delivery District (জেলা)
                  </label>
                  <span className="text-zinc-500 tabular-nums">
                    {isInsideDhaka(selectedDistrict)
                      ? "Inside Dhaka · ৳60"
                      : "Outside Dhaka · ৳120"}
                  </span>
                </div>
                <select
                  id="cart-district-select"
                  value={selectedDistrict}
                  onChange={(e) => onChangeDistrict(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white border border-zinc-300 text-sm text-zinc-900 font-medium focus:border-emerald-700 outline-none"
                >
                  {ALL_DISTRICTS.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist} {dist === "Dhaka" ? "(Inside Dhaka — ৳60)" : "(Outside Dhaka — ৳120)"}
                    </option>
                  ))}
                </select>
              </div>

              {/* Advance Payment Discount Toggle */}
              <label className="flex items-start justify-between gap-3 p-3 rounded-lg bg-white border border-zinc-200 cursor-pointer hover:border-emerald-600 transition-colors">
                <div className="space-y-0.5">
                  <span className="text-sm font-semibold text-zinc-900 block">
                    Advance Payment (bKash / Nagad)
                  </span>
                  <span className="text-xs text-emerald-700 font-medium block tabular-nums">
                    Automatically deducts ৳{STORE_CONFIG.advancePaymentDiscount} from grand total
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={advancePaymentEnabled}
                  onChange={(e) => onToggleAdvancePayment(e.target.checked)}
                  className="mt-0.5 w-5 h-5 rounded border-zinc-300 text-emerald-700 focus:ring-emerald-700 cursor-pointer shrink-0"
                />
              </label>

              {/* Tabular Totals */}
              <div className="space-y-1.5 text-sm pt-1">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-zinc-900 tabular-nums">
                    {formatTaka(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>
                    Delivery ({isInsideDhaka(selectedDistrict) ? "Inside Dhaka" : selectedDistrict})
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
                <div className="flex justify-between text-base font-extrabold text-zinc-950 pt-2.5 border-t border-zinc-200">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatTaka(grandTotal)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onProceedCheckout}
                className="w-full h-12 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
