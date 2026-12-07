import React from "react";
import { X, Minus, Plus, Trash2, ShoppingCart, ArrowRight } from "lucide-react";
import { ALL_DISTRICTS } from "../data/bdLocations";
import { CartItem, StoreInfo } from "../types/store";
import {
  calculateDeliveryFee,
  formatTaka,
  isInsideDhaka,
} from "../utils/formatters";
import { AppLanguage, getTranslations } from "../utils/i18n";
import ProductVisual from "./ProductVisual";
import SearchableSelect from "./SearchableSelect";

interface CartDrawerProps {
  store: StoreInfo;
  isOpen: boolean;
  items: CartItem[];
  selectedDistrict: string;
  advancePaymentEnabled: boolean;
  language: AppLanguage;
  onChangeDistrict: (district: string) => void;
  onToggleAdvancePayment: (enabled: boolean) => void;
  onUpdateQty: (itemKey: string, delta: number) => void;
  onRemoveItem: (itemKey: string) => void;
  onOpenProductById: (productId: string) => void;
  onClose: () => void;
  onProceedCheckout: () => void;
}

export default function CartDrawer({
  store,
  isOpen,
  items,
  selectedDistrict,
  advancePaymentEnabled,
  language,
  onChangeDistrict,
  onToggleAdvancePayment,
  onUpdateQty,
  onRemoveItem,
  onOpenProductById,
  onClose,
  onProceedCheckout,
}: CartDrawerProps) {
  if (!isOpen) return null;

  const t = getTranslations(language);

  const subtotal = items.reduce(
    (sum, item) => sum + item.final_agreed_price * item.quantity,
    0
  );
  const deliveryCharge =
    items.length > 0
      ? calculateDeliveryFee(selectedDistrict, store.deliveryFees)
      : 0;
  const advanceDiscount =
    items.length > 0 && advancePaymentEnabled
      ? store.advancePaymentDiscount
      : 0;
  const grandTotal = Math.max(0, subtotal + deliveryCharge - advanceDiscount);

  const districtOptions = ALL_DISTRICTS.map((dist) => ({
    value: dist,
    label:
      dist === "Dhaka"
        ? `Dhaka (Inside Dhaka — ${formatTaka(store.deliveryFees.insideDhaka)})`
        : `${dist} (Outside Dhaka — ${formatTaka(store.deliveryFees.outsideDhaka)})`,
  }));

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={t.shoppingCart}
    >
      <div
        className="fixed inset-0 bg-zinc-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-zinc-950">
              {t.shoppingCart}
            </h2>
            <p className="text-xs text-zinc-500 tabular-nums">
              {language === "bn"
                ? `${totalItems}টি পণ্য নির্বাচিত`
                : `${totalItems} items selected`}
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
            <div className="w-14 h-14 rounded-2xl bg-[#f5f5f5] text-zinc-400 flex items-center justify-center">
              <ShoppingCart className="w-7 h-7" />
            </div>
            <p className="text-base font-bold text-zinc-900">
              {t.emptyCartTitle}
            </p>
            <p className="text-sm text-zinc-500 max-w-xs">{t.emptyCartDesc}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-5 py-2.5 rounded-lg bg-[#F85606] hover:bg-[#e04a02] text-white text-sm font-semibold transition-colors"
            >
              {t.continueShopping}
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 px-5">
              {items.map((item) => {
                const handleOpenCartProduct = () => {
                  onClose();
                  onOpenProductById(item.product_id);
                };

                return (
                <div key={item.key} className="py-3.5 flex gap-3">
                  <button
                    type="button"
                    onClick={handleOpenCartProduct}
                    aria-label={item.name}
                    className="w-18 h-14 rounded-md overflow-hidden bg-zinc-100 border border-zinc-200/70 hover:border-[#F85606] shrink-0 group cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F85606]"
                  >
                    <ProductVisual
                      src={item.image}
                      alt={item.name}
                      className="group-hover:scale-105 transition-transform duration-150"
                    />
                  </button>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleOpenCartProduct}
                        className="text-left text-sm font-medium text-zinc-900 hover:text-[#F85606] active:text-[#e04a02] line-clamp-2 leading-snug cursor-pointer transition-colors"
                      >
                        {item.name}
                      </button>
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

                    <div className="pt-1 flex items-center justify-between gap-3">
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

                      <p className="text-sm font-bold text-[#F85606] tabular-nums">
                        {formatTaka(item.final_agreed_price * item.quantity)}
                      </p>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>

            {/* Smart Price Calculator Footer */}
            <div className="border-t border-zinc-200 bg-[#f5f5f5] p-4 sm:p-5 space-y-3.5">
              {/* Searchable 64-District Delivery Zone Selector */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-800">
                    {t.deliveryLocation}
                  </span>
                  <span className="text-zinc-600 font-medium tabular-nums">
                    {isInsideDhaka(selectedDistrict)
                      ? `Inside Dhaka · ${formatTaka(store.deliveryFees.insideDhaka)}`
                      : `Outside Dhaka · ${formatTaka(store.deliveryFees.outsideDhaka)}`}
                  </span>
                </div>
                <SearchableSelect
                  id="cart-district-select"
                  value={selectedDistrict}
                  options={districtOptions}
                  searchPlaceholder="Search any of 64 districts..."
                  onChange={onChangeDistrict}
                />
              </div>

              {/* Advance Payment Discount Toggle */}
              <label className="flex items-start justify-between gap-3 p-3 rounded-lg bg-white border border-zinc-200 cursor-pointer hover:border-[#F85606] transition-colors">
                <div className="space-y-0.5">
                  <span className="text-sm font-semibold text-zinc-900 block">
                    {t.advancePaymentLabel}
                  </span>
                  <span className="text-xs text-emerald-700 font-medium block tabular-nums">
                    {t.advancePaymentSub}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={advancePaymentEnabled}
                  onChange={(e) => onToggleAdvancePayment(e.target.checked)}
                  className="mt-0.5 w-5 h-5 rounded border-zinc-300 accent-[#F85606] cursor-pointer shrink-0"
                />
              </label>

              {/* Tabular Totals */}
              <div className="space-y-1.5 text-sm pt-1">
                <div className="flex justify-between text-zinc-600">
                  <span>{t.subtotal}</span>
                  <span className="font-semibold text-zinc-900 tabular-nums">
                    {formatTaka(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>
                    {t.deliveryCharge} (
                    {isInsideDhaka(selectedDistrict)
                      ? "Inside Dhaka"
                      : selectedDistrict}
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
                <div className="flex justify-between text-base font-extrabold text-zinc-950 pt-2 border-t border-zinc-200">
                  <span>{t.grandTotal}</span>
                  <span className="tabular-nums text-[#F85606]">
                    {formatTaka(grandTotal)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onProceedCheckout}
                className="w-full h-11 rounded-lg bg-[#F85606] hover:bg-[#e04a02] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <span>{t.proceedCheckout}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
