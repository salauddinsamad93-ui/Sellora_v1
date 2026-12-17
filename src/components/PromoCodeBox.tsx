import React, { useEffect, useState } from "react";
import { AlertCircle, Loader2, Tag, X } from "lucide-react";
import { PromoCodeRecord } from "../types/store";
import { validatePromoCodeInSupabase } from "../lib/supabase";
import { formatTaka } from "../utils/formatters";
import { AppLanguage, getTranslations } from "../utils/i18n";

interface PromoCodeBoxProps {
  storeId: string;
  subtotal: number;
  appliedPromo: PromoCodeRecord | null;
  promoDiscount: number;
  language: AppLanguage;
  onChangePromo: (promo: PromoCodeRecord | null) => void;
}

export default function PromoCodeBox({
  storeId,
  subtotal,
  appliedPromo,
  promoDiscount,
  language,
  onChangePromo,
}: PromoCodeBoxProps) {
  const t = getTranslations(language);
  const [codeInput, setCodeInput] = useState("");
  const [isApplying, setIsApplying] = useState(false);
  const [promoError, setPromoError] = useState("");

  // Automatically remove coupon with notice if subtotal drops below min_order_amount
  useEffect(() => {
    if (!appliedPromo) return;
    if (
      appliedPromo.min_order_amount > 0 &&
      subtotal < appliedPromo.min_order_amount
    ) {
      const requiredFormatted = formatTaka(appliedPromo.min_order_amount);
      onChangePromo(null);
      setPromoError(t.promoAutoRemovedMinOrder(requiredFormatted));
    }
  }, [appliedPromo, subtotal, onChangePromo, t]);

  const handleApply = async () => {
    const trimmed = codeInput.trim();
    if (!trimmed || isApplying) return;
    setPromoError("");
    setIsApplying(true);

    try {
      const result = await validatePromoCodeInSupabase(
        storeId,
        trimmed,
        subtotal
      );

      if (!result.ok) {
        if (result.reason === "expired") {
          setPromoError(t.promoExpired);
        } else if (result.reason === "limit_reached") {
          setPromoError(t.promoLimitReached);
        } else if (
          result.reason === "min_order" &&
          result.minOrderAmount !== undefined
        ) {
          setPromoError(t.promoMinOrderError(formatTaka(result.minOrderAmount)));
        } else if (result.reason === "error" && result.errorMessage) {
          setPromoError(result.errorMessage);
        } else {
          setPromoError(t.promoInvalid);
        }
        return;
      }

      onChangePromo(result.promo);
      setCodeInput("");
      setPromoError("");
    } finally {
      setIsApplying(false);
    }
  };

  const handleRemove = () => {
    onChangePromo(null);
    setPromoError("");
  };

  return (
    <div className="space-y-1.5">
      {appliedPromo ? (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
          <div className="flex items-center gap-1.5 min-w-0">
            <Tag className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="text-xs font-bold tracking-wide truncate tabular-nums">
              {appliedPromo.code} · -{formatTaka(promoDiscount)}
            </span>
          </div>
          <button
            type="button"
            onClick={handleRemove}
            aria-label={t.promoRemove}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-rose-600 px-1.5 py-0.5 rounded hover:bg-white/80 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t.promoRemove}</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Tag className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value);
                if (promoError) setPromoError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleApply();
                }
              }}
              disabled={isApplying}
              placeholder={t.promoPlaceholder}
              aria-label={t.promoPlaceholder}
              className="w-full h-9 pl-8 pr-2.5 rounded-lg border border-zinc-300 bg-white text-xs sm:text-sm font-medium uppercase placeholder:normal-case text-zinc-900 placeholder:text-zinc-400 focus:border-brand outline-none disabled:opacity-60"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleApply()}
            disabled={isApplying || !codeInput.trim()}
            className="h-9 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold transition-colors disabled:opacity-45 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            {isApplying ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t.promoApplying}</span>
              </>
            ) : (
              <span>{t.promoApply}</span>
            )}
          </button>
        </div>
      )}

      {promoError && (
        <p
          role="alert"
          className="text-xs text-rose-600 font-medium flex items-center gap-1"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{promoError}</span>
        </p>
      )}
    </div>
  );
}
