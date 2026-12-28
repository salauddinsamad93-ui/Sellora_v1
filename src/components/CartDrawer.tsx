import React from "react";
import { X, Minus, Plus, Trash2, ShoppingCart, ArrowRight } from "lucide-react";
import { CartItem, StoreInfo } from "../types/store";
import { formatTaka } from "../utils/formatters";
import { AppLanguage, getTranslations } from "../utils/i18n";
import ProductVisual from "./ProductVisual";

interface CartDrawerProps {
  store?: StoreInfo;
  isOpen: boolean;
  items: CartItem[];
  language: AppLanguage;
  onUpdateQty: (itemKey: string, delta: number) => void;
  onRemoveItem: (itemKey: string) => void;
  onOpenProductById: (productId: string) => void;
  onClose: () => void;
  onProceedCheckout: () => void;
}

export default function CartDrawer({
  isOpen,
  items,
  language,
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
        <div className="px-5 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3.5 border-b border-zinc-200 flex items-center justify-between">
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
              className="mt-2 px-5 py-2.5 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-sm font-semibold transition-colors"
            >
              {t.continueShopping}
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-zinc-100 px-5">
              {items.map((item) => {
                const handleOpenCartProduct = () => {
                  onOpenProductById(item.product_id);
                };

                return (
                  <div key={item.key} className="py-3.5 flex gap-3">
                    <button
                      type="button"
                      onClick={handleOpenCartProduct}
                      aria-label={item.name}
                      className="w-18 h-14 rounded-md overflow-hidden bg-zinc-100 border border-zinc-200/70 hover:border-brand shrink-0 group cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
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
                          className="text-left text-sm font-medium text-zinc-900 hover:text-brand active:text-brand-hover line-clamp-2 leading-snug cursor-pointer transition-colors"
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
                        <p className="text-xs text-zinc-500">
                          {item.variant_label}
                        </p>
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

                        <p className="text-sm font-bold text-brand tabular-nums">
                          {formatTaka(item.final_agreed_price * item.quantity)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Simplified Single-Button Footer */}
            <div className="border-t border-zinc-200 bg-white px-4 sm:px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={onProceedCheckout}
                className="w-full h-12 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-xs tabular-nums cursor-pointer"
              >
                <span>{t.proceedCheckout}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
                <span>{formatTaka(subtotal)}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
