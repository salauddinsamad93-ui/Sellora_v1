import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Clock,
  MapPin,
  AlertCircle,
  Edit3,
  Loader2,
  Truck,
  Copy,
  Check,
  Smartphone,
  Building2,
  Banknote,
  Trash2,
  CheckSquare,
  X,
} from "lucide-react";
import { BD_DIVISIONS, BD_LOCATIONS } from "../data/bdLocations";
import {
  BankAccountInfo,
  CartItem,
  CustomerAddress,
  CustomerUser,
  MobileBankingAccount,
  Order,
  PaymentMethod,
  PromoCodeRecord,
  StoreInfo,
} from "../types/store";
import { calculatePromoDiscount } from "../lib/supabase";
import { trackInitiateCheckout } from "../lib/tracking";
import {
  calculateDeliveryFee,
  formatTaka,
  isInsideDhaka,
  normalizeBDPhone,
  validateBDPhone,
} from "../utils/formatters";
import { AppLanguage, getTranslations } from "../utils/i18n";
import {
  NO_CALLOUT_WRAPPER_STYLE,
  useLongPress,
} from "../hooks/useLongPress";
import ProductVisual from "./ProductVisual";
import PromoCodeBox from "./PromoCodeBox";
import SearchableSelect from "./SearchableSelect";

interface CheckoutPageProps {
  store: StoreInfo;
  currentUser: CustomerUser;
  items: CartItem[];
  initialAdvancePayment?: boolean;
  language: AppLanguage;
  onUpdateUserAddress: (address: CustomerAddress) => void;
  onRemoveItems?: (itemKeys: string[]) => void;
  onPlaceOrder: (
    order: Order
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onOpenProductById: (productId: string) => void;
  onBackHome: () => void;
  onOpenAccountOrders: () => void;
}

type PaymentGroup = "cod" | "mobile" | "bank";

function SummaryItemRow({
  item,
  selectMode,
  selected,
  language,
  qtyLabel,
  onTap,
  onLongPressSelect,
}: {
  item: CartItem;
  selectMode: boolean;
  selected: boolean;
  language: AppLanguage;
  qtyLabel: string;
  onTap: () => void;
  onLongPressSelect: () => void;
}) {
  const { handlers, consumeLongPress } = useLongPress({
    delay: 500,
    onLongPress: onLongPressSelect,
  });

  return (
    <li
      {...handlers}
      onContextMenu={(e) => e.preventDefault()}
      style={NO_CALLOUT_WRAPPER_STYLE}
      onClick={() => {
        if (consumeLongPress()) return;
        onTap();
      }}
      className={`py-2.5 px-2 -mx-2 rounded-lg flex items-center gap-3 transition-colors select-none touch-manipulation cursor-pointer ${
        selectMode && selected
          ? "bg-brand/10 ring-1 ring-brand/40"
          : "hover:bg-zinc-50"
      }`}
    >
      {selectMode && (
        <span
          aria-checked={selected}
          role="checkbox"
          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
            selected
              ? "bg-brand border-brand text-brand-fg"
              : "border-zinc-300 bg-white"
          }`}
        >
          {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
        </span>
      )}

      <div
        onContextMenu={(e) => e.preventDefault()}
        style={NO_CALLOUT_WRAPPER_STYLE}
        className="w-13 h-11 rounded-md overflow-hidden bg-zinc-100 border border-zinc-200/60 shrink-0 select-none pointer-events-none"
      >
        <ProductVisual src={item.image} alt={item.name} />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-left text-sm font-medium text-zinc-900 truncate">
          {item.name}
        </p>
        <p className="text-xs text-zinc-500">
          {item.variant_label ? `${item.variant_label} · ` : ""}
          {qtyLabel} {item.quantity}
          {!selectMode && (
            <span className="sr-only">
              {language === "bn" ? "ডিলিট করতে চেপে ধরুন" : "Hold to delete"}
            </span>
          )}
        </p>
      </div>

      <p className="text-sm font-bold text-zinc-950 tabular-nums shrink-0">
        {formatTaka(item.final_agreed_price * item.quantity)}
      </p>
    </li>
  );
}

export default function CheckoutPage({
  store,
  currentUser,
  items,
  language,
  onUpdateUserAddress,
  onRemoveItems,
  onPlaceOrder,
  onOpenProductById,
  onBackHome,
  onOpenAccountOrders,
}: CheckoutPageProps) {
  const t = getTranslations(language);

  const initialAddr = currentUser.address || {
    division: "",
    district: "",
    upazila: "",
    exactAddress: "",
  };
  const hasCompleteSavedAddress = Boolean(
    initialAddr.division?.trim() &&
      initialAddr.district?.trim() &&
      initialAddr.upazila?.trim() &&
      initialAddr.exactAddress?.trim()
  );

  const [address, setAddress] = useState<CustomerAddress>({
    division: initialAddr.division || "",
    district: initialAddr.district || "",
    upazila: initialAddr.upazila || "",
    exactAddress: initialAddr.exactAddress || "",
  });
  const [editingAddress, setEditingAddress] = useState(!hasCompleteSavedAddress);
  const [saveAsDefault, setSaveAsDefault] = useState(true);

  // Payment sections strictly mirroring seller settings
  const codEnabled = store.codEnabled !== false;
  const mobileAccounts: MobileBankingAccount[] = useMemo(
    () =>
      store.mobileBankingEnabled === true &&
      Array.isArray(store.mobileBankingAccounts)
        ? store.mobileBankingAccounts.filter((a) => Boolean(a.number?.trim()))
        : [],
    [store.mobileBankingEnabled, store.mobileBankingAccounts]
  );
  const mobileEnabled = mobileAccounts.length > 0;

  const bankAccounts: BankAccountInfo[] = useMemo(
    () =>
      store.bankPaymentEnabled === true && Array.isArray(store.bankAccounts)
        ? store.bankAccounts.filter((b) => Boolean(b.accountNumber?.trim()))
        : [],
    [store.bankPaymentEnabled, store.bankAccounts]
  );
  const bankEnabled = bankAccounts.length > 0;

  const defaultPaymentGroup: PaymentGroup = codEnabled
    ? "cod"
    : mobileEnabled
    ? "mobile"
    : bankEnabled
    ? "bank"
    : "cod";

  const [paymentGroup, setPaymentGroup] =
    useState<PaymentGroup>(defaultPaymentGroup);
  const [selectedMobileAccountId, setSelectedMobileAccountId] = useState<string>(
    mobileAccounts[0]?.id || ""
  );
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>(
    bankAccounts[0]?.id || ""
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Mobile banking inputs
  const [senderPhone, setSenderPhone] = useState(currentUser.mobile || "");
  const [trxId, setTrxId] = useState("");

  // Bank transfer inputs
  const [senderBankName, setSenderBankName] = useState("");
  const [senderAccountLast4, setSenderAccountLast4] = useState("");
  const [bankRefId, setBankRefId] = useState("");

  // Ensure paymentGroup stays valid if live store toggles change
  useEffect(() => {
    if (paymentGroup === "cod" && !codEnabled) {
      setPaymentGroup(mobileEnabled ? "mobile" : bankEnabled ? "bank" : "cod");
    } else if (paymentGroup === "mobile" && !mobileEnabled) {
      setPaymentGroup(codEnabled ? "cod" : bankEnabled ? "bank" : "cod");
    } else if (paymentGroup === "bank" && !bankEnabled) {
      setPaymentGroup(codEnabled ? "cod" : mobileEnabled ? "mobile" : "cod");
    }
  }, [codEnabled, mobileEnabled, bankEnabled, paymentGroup]);

  useEffect(() => {
    if (
      mobileAccounts.length > 0 &&
      !mobileAccounts.some((a) => a.id === selectedMobileAccountId)
    ) {
      setSelectedMobileAccountId(mobileAccounts[0].id);
    }
  }, [mobileAccounts, selectedMobileAccountId]);

  useEffect(() => {
    if (
      bankAccounts.length > 0 &&
      !bankAccounts.some((b) => b.id === selectedBankAccountId)
    ) {
      setSelectedBankAccountId(bankAccounts[0].id);
    }
  }, [bankAccounts, selectedBankAccountId]);

  const activeMobileAccount =
    mobileAccounts.find((a) => a.id === selectedMobileAccountId) ||
    mobileAccounts[0] ||
    null;
  const activeBankAccount =
    bankAccounts.find((b) => b.id === selectedBankAccountId) ||
    bankAccounts[0] ||
    null;

  // Long-press multi-select delete in Order Summary
  const [selectMode, setSelectMode] = useState(false);
  const [selectedItemKeys, setSelectedItemKeys] = useState<string[]>([]);

  useEffect(() => {
    const validKeys = new Set(items.map((i) => i.key));
    setSelectedItemKeys((prev) => prev.filter((k) => validKeys.has(k)));
    if (items.length === 0) {
      setSelectMode(false);
    }
  }, [items]);

  const toggleSelectKey = (key: string) => {
    setSelectedItemKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleLongPressItem = (key: string) => {
    if (!onRemoveItems) return;
    setSelectMode(true);
    setSelectedItemKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
  };

  const handleSelectAllItems = () => {
    if (selectedItemKeys.length === items.length) {
      setSelectedItemKeys([]);
    } else {
      setSelectedItemKeys(items.map((i) => i.key));
    }
  };

  const handleDeleteSelectedItems = () => {
    if (!onRemoveItems || selectedItemKeys.length === 0) return;
    const keysToRemove = [...selectedItemKeys];
    const remainingCount = items.length - keysToRemove.length;
    onRemoveItems(keysToRemove);
    setSelectedItemKeys([]);
    setSelectMode(false);
    if (remainingCount <= 0) {
      onBackHome();
    }
  };

  const [selectedCustomAreaId, setSelectedCustomAreaId] = useState<string>("");
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeRecord | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const handleCopyValue = (key: string, value: string) => {
    try {
      void navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  // Scroll to top instantly when opening Checkout
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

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
  const customAreas = store.customDeliveryAreas || [];
  const selectedCustomArea =
    customAreas.find((a) => a.id === selectedCustomAreaId) || null;
  const standardDeliveryCharge = address.district
    ? calculateDeliveryFee(address.district, store.deliveryFees)
    : 0;
  const deliveryCharge = selectedCustomArea
    ? selectedCustomArea.charge
    : standardDeliveryCharge;
  const deliveryZoneLabel = selectedCustomArea
    ? selectedCustomArea.name
    : address.district
    ? isInsideDhaka(address.district)
      ? "Inside Dhaka"
      : address.district
    : language === "bn"
    ? "জেলা নির্বাচন করুন"
    : "Select district";

  // Strict Advance Payment Discount check
  const storeHasAdvanceDiscount = Boolean(
    store.advancePaymentEnabled === true &&
      (store.advanceDiscountAmount ?? 0) > 0
  );
  const rawAdvanceValue = store.advanceDiscountAmount ?? 0;
  const isPercentDiscount = store.advanceDiscountType === "percent";
  const advanceDiscountBadge = isPercentDiscount
    ? `-${rawAdvanceValue}% Off`
    : `-${formatTaka(rawAdvanceValue)} Off`;

  const isAdvanceSelected = paymentGroup === "mobile" || paymentGroup === "bank";
  const advanceDiscount =
    storeHasAdvanceDiscount && isAdvanceSelected
      ? isPercentDiscount
        ? Math.round((subtotal * rawAdvanceValue) / 100)
        : rawAdvanceValue
      : 0;

  const promoDiscount = appliedPromo
    ? calculatePromoDiscount(appliedPromo, subtotal)
    : 0;
  const grandTotal = Math.max(
    0,
    subtotal - promoDiscount - advanceDiscount + deliveryCharge
  );

  const initiateCheckoutTrackedRef = useRef(false);
  useEffect(() => {
    if (confirmedOrder || items.length === 0) return;
    if (initiateCheckoutTrackedRef.current) return;
    initiateCheckoutTrackedRef.current = true;
    trackInitiateCheckout(items, grandTotal);
  }, [confirmedOrder, items, grandTotal]);

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");

    if (items.length === 0) {
      setError(t.emptyCartTitle);
      return;
    }

    if (!store.id || !store.id.trim()) {
      setError(
        language === "bn"
          ? "সক্রিয় স্টোর লোড হয়নি (store_id পাওয়া যায়নি)। পেজ রিলোড করে আবার চেষ্টা করুন।"
          : "Active store is not loaded (missing store_id). Please reload the page and try again."
      );
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      return;
    }

    if (!address.division.trim() || !address.district.trim()) {
      setEditingAddress(true);
      setError(
        language === "bn"
          ? "অনুগ্রহ করে আপনার বিভাগ ও জেলা নির্বাচন করুন।"
          : "Please select your Division and District."
      );
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      return;
    }

    if (!address.upazila.trim()) {
      setEditingAddress(true);
      setError(
        language === "bn"
          ? "অনুগ্রহ করে আপনার উপজেলা / থানা নির্বাচন করুন।"
          : "Please select your Upazila / Thana."
      );
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      return;
    }

    if (!address.exactAddress.trim()) {
      setEditingAddress(true);
      setError(
        language === "bn"
          ? "অনুগ্রহ করে আপনার সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।"
          : "Please enter your exact delivery address."
      );
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      return;
    }

    if (paymentGroup === "mobile") {
      if (!validateBDPhone(senderPhone)) {
        setError(
          language === "bn"
            ? "০১ দিয়ে শুরু হওয়া সঠিক ১১ সংখ্যার সেন্ডার মোবাইল নম্বর দিন।"
            : "Enter a valid 11-digit sender mobile number starting with 01."
        );
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        return;
      }
      if (trxId.trim().length < 4) {
        setError(
          language === "bn"
            ? "পেমেন্ট যাচাই করতে সঠিক Transaction ID (TrxID) লিখুন।"
            : "Enter the payment Transaction ID (TrxID) to verify your payment."
        );
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        return;
      }
    }

    if (paymentGroup === "bank") {
      if (!senderBankName.trim() || senderAccountLast4.trim().length < 4) {
        setError(
          language === "bn"
            ? "আপনার ব্যাংক/কার্ডের নাম এবং অ্যাকাউন্ট/কার্ডের শেষ ৪ সংখ্যা দিন।"
            : "Enter your sender bank/card name and last 4 digits."
        );
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        return;
      }
      if (bankRefId.trim().length < 4) {
        setError(
          language === "bn"
            ? "ব্যাংক ট্রান্সফার Reference / TrxID লিখুন।"
            : "Enter the Bank Transfer Reference / TrxID."
        );
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        return;
      }
    }

    if (saveAsDefault) {
      onUpdateUserAddress(address);
    }

    const now = new Date();
    const pendingUntil = new Date(now.getTime() + 12 * 60 * 60 * 1000);
    const orderCode = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
    const normalizedCustomerPhone = normalizeBDPhone(currentUser.mobile);
    const normalizedSenderPhone =
      paymentGroup === "mobile"
        ? normalizeBDPhone(senderPhone)
        : normalizedCustomerPhone;

    let resolvedPaymentMethod: PaymentMethod = "COD";
    let paymentProvider: string | undefined;
    let resolvedTrxId: string | undefined;

    if (paymentGroup === "mobile" && activeMobileAccount) {
      const pLower = activeMobileAccount.provider.toLowerCase();
      if (pLower.includes("bkash")) resolvedPaymentMethod = "bKash";
      else if (pLower.includes("nagad")) resolvedPaymentMethod = "Nagad";
      else if (pLower.includes("rocket")) resolvedPaymentMethod = "Rocket";
      else if (pLower.includes("upay")) resolvedPaymentMethod = "Upay";
      else resolvedPaymentMethod = "Mobile Banking";
      paymentProvider = activeMobileAccount.provider;
      resolvedTrxId = trxId.trim().toUpperCase();
    } else if (paymentGroup === "bank" && activeBankAccount) {
      resolvedPaymentMethod = "Bank Transfer";
      paymentProvider = activeBankAccount.bankName;
      resolvedTrxId = bankRefId.trim().toUpperCase();
    }

    const order: Order = {
      order_id: orderCode,
      order_code: orderCode,
      store_id: store.id,
      customer_id: currentUser.id,
      customer_name: currentUser.fullName,
      customer_mobile: normalizedCustomerPhone,
      customer_email: currentUser.email,
      sender_phone: normalizedSenderPhone,
      delivery_address: {
        division: address.division.trim(),
        district: address.district.trim(),
        upazila: address.upazila.trim(),
        exactAddress: address.exactAddress.trim(),
        name: currentUser.fullName,
        phone: normalizedCustomerPhone,
        city: address.district.trim(),
        address: address.exactAddress.trim(),
        delivery_area: selectedCustomArea ? selectedCustomArea.name : undefined,
        delivery_zone_charge: selectedCustomArea
          ? selectedCustomArea.charge
          : undefined,
        trx_id: resolvedTrxId,
        customer_id: currentUser.id,
        payment_provider: paymentProvider,
        sender_bank:
          paymentGroup === "bank" ? senderBankName.trim() : undefined,
        sender_account_last4:
          paymentGroup === "bank" ? senderAccountLast4.trim() : undefined,
      },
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
      promo_code: appliedPromo ? appliedPromo.code : undefined,
      promo_discount: appliedPromo ? promoDiscount : undefined,
      grand_total: grandTotal,
      payment_method: resolvedPaymentMethod,
      payment_provider: paymentProvider,
      sender_bank: paymentGroup === "bank" ? senderBankName.trim() : undefined,
      sender_account_last4:
        paymentGroup === "bank" ? senderAccountLast4.trim() : undefined,
      advance_sender_phone:
        paymentGroup === "mobile" ? normalizedSenderPhone : undefined,
      advance_trx_id: resolvedTrxId,
      status: "Pending (12h Window)",
      created_at: now.toISOString(),
      pending_until: pendingUntil.toISOString(),
    };

    setIsSubmitting(true);
    try {
      const result = await onPlaceOrder(order);
      if (!result.ok) {
        setError(
          result.errorMessage ||
            (language === "bn"
              ? "অর্ডারটি Supabase-এ সংরক্ষণ করা যায়নি।"
              : "Failed to save order to Supabase.")
        );
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        return;
      }
      setConfirmedOrder(order);
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unexpected error placing order in Supabase."
      );
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <main className="w-full max-w-2xl mx-auto px-3 sm:px-6 py-6 sm:py-12 min-h-[65dvh] overflow-x-hidden">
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
                  সফলভাবে গ্রহণ করা হয়েছে। আপনি{" "}
                  <span className="font-semibold text-zinc-900">
                    {t.myOrders}
                  </span>{" "}
                  থেকে অর্ডার ট্র্যাক করতে পারবেন।
                </>
              ) : (
                <>
                  Order{" "}
                  <span className="font-mono font-semibold text-zinc-900">
                    {confirmedOrder.order_id}
                  </span>{" "}
                  has been recorded. You can track or manage this order anytime
                  from{" "}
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
                  : `${confirmedOrder.payment_provider || confirmedOrder.payment_method}${
                      confirmedOrder.advance_trx_id
                        ? ` (Ref: ${confirmedOrder.advance_trx_id})`
                        : ""
                    }`}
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
            {confirmedOrder.promo_discount !== undefined &&
              confirmedOrder.promo_discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>
                    {t.promoCouponDiscount(confirmedOrder.promo_code || "PROMO")}
                  </span>
                  <span className="tabular-nums">
                    -{formatTaka(confirmedOrder.promo_discount)}
                  </span>
                </div>
              )}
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
              <span className="tabular-nums text-brand">
                {formatTaka(confirmedOrder.grand_total)}
              </span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenAccountOrders}
              className="h-11 rounded-lg border border-zinc-300 hover:border-zinc-900 text-zinc-900 font-semibold text-sm transition-colors cursor-pointer"
            >
              {t.viewAllOrders}
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="h-11 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-sm transition-colors cursor-pointer"
            >
              {t.continueShopping}
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="w-full max-w-6xl mx-auto px-3 sm:px-5 pt-5 sm:pt-7 pb-20 sm:pb-14 min-h-[65dvh] overflow-x-clip">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-600 hover:text-brand mb-4 cursor-pointer"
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
        {/* Left Column: Address + Payment Selection */}
        <div className="lg:col-span-7 min-w-0 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-sm text-rose-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-semibold text-rose-900">
                  {language === "bn"
                    ? "অর্ডার প্লেস করা যায়নি"
                    : "Unable to Place Order"}
                </p>
                <p className="text-xs sm:text-sm break-words">{error}</p>
              </div>
            </div>
          )}

          {/* 1. Delivery Address */}
          <section className="bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-4 overflow-visible">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-brand" />
                <h2 className="text-base font-bold text-zinc-950">
                  {t.deliveryAddress}
                </h2>
              </div>
              {hasCompleteSavedAddress && (
                <button
                  type="button"
                  onClick={() => setEditingAddress((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{editingAddress ? t.doneEditing : t.changeAddress}</span>
                </button>
              )}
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
                    label="Division (বিভাগ) *"
                    value={address.division}
                    placeholder={
                      language === "bn" ? "বিভাগ নির্বাচন করুন" : "Select Division"
                    }
                    options={BD_DIVISIONS}
                    searchPlaceholder="Search division..."
                    onChange={handleDivisionChange}
                  />

                  <SearchableSelect
                    label="District (জেলা) *"
                    value={address.district}
                    placeholder={
                      language === "bn" ? "জেলা নির্বাচন করুন" : "Select District"
                    }
                    options={districtsForDivision}
                    searchPlaceholder="Search district..."
                    onChange={handleDistrictChange}
                  />

                  <SearchableSelect
                    label="Upazila (উপজেলা) *"
                    value={address.upazila}
                    placeholder={
                      language === "bn"
                        ? "উপজেলা নির্বাচন করুন"
                        : "Select Upazila"
                    }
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
                      ? "সম্পূর্ণ ডেলিভারি ঠিকানা (বাসা, রোড, এলাকা) *"
                      : "Exact Delivery Address (House, Road, Area / Landmark) *"}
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
                    placeholder={
                      language === "bn"
                        ? "বাসা নম্বর, রোড, এলাকার নাম লিখুন"
                        : "House no., road, area / landmark"
                    }
                    className="w-full p-3 rounded-lg border border-zinc-300 text-sm text-zinc-900 focus:border-brand outline-none resize-none"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveAsDefault}
                    onChange={(e) => setSaveAsDefault(e.target.checked)}
                    className="w-4 h-4 rounded border-zinc-300 accent-brand"
                  />
                  <span>
                    {language === "bn"
                      ? "ভবিষ্যতের অর্ডারের জন্য ডিফল্ট ঠিকানা হিসেবে সংরক্ষণ করুন"
                      : "Save as default address for future orders"}
                  </span>
                </label>
              </div>
            )}
          </section>

          {/* Custom Delivery Zones */}
          {customAreas.length > 0 && (
            <section className="bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-brand" />
                  <h2 className="text-base font-bold text-zinc-950">
                    {t.deliveryZoneLabel}
                  </h2>
                </div>
                {(store.deliveryInsideDays ||
                  store.deliveryTimeInside ||
                  store.deliveryOutsideDays ||
                  store.deliveryTimeOutside) &&
                  address.district && (
                    <span className="text-[11px] text-zinc-500">
                      {isInsideDhaka(address.district)
                        ? store.deliveryInsideDays || store.deliveryTimeInside
                        : store.deliveryOutsideDays ||
                          store.deliveryTimeOutside}
                    </span>
                  )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label
                  className={`flex items-center justify-between gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                    !selectedCustomArea
                      ? "border-brand bg-brand/10"
                      : "border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="radio"
                      name="deliveryAreaZone"
                      checked={!selectedCustomArea}
                      onChange={() => setSelectedCustomAreaId("")}
                      className="w-4 h-4 accent-brand shrink-0"
                    />
                    <span className="text-xs sm:text-sm font-semibold text-zinc-900 truncate">
                      {t.standardDistrictRate}
                    </span>
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-[#F85606] tabular-nums shrink-0">
                    {address.district ? formatTaka(standardDeliveryCharge) : "—"}
                  </span>
                </label>

                {customAreas.map((area) => {
                  const isActive = selectedCustomAreaId === area.id;
                  return (
                    <label
                      key={area.id}
                      className={`flex items-center justify-between gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                        isActive
                          ? "border-brand bg-brand/10"
                          : "border-zinc-200 hover:border-zinc-300"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="radio"
                          name="deliveryAreaZone"
                          checked={isActive}
                          onChange={() => setSelectedCustomAreaId(area.id)}
                          className="w-4 h-4 accent-brand shrink-0"
                        />
                        <span className="text-xs sm:text-sm font-semibold text-zinc-900 truncate">
                          {area.name}
                        </span>
                      </div>
                      <span className="text-xs sm:text-sm font-bold text-[#F85606] tabular-nums shrink-0">
                        {formatTaka(area.charge)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. Payment Method (3 Sections Mirroring Seller Settings) */}
          <section className="bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-3.5">
            <h2 className="text-base font-bold text-zinc-950">
              {t.paymentMethod}
            </h2>

            <div className="space-y-2.5">
              {/* Section 1: Cash on Delivery (COD) */}
              {codEnabled && (
                <label
                  className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                    paymentGroup === "cod"
                      ? "border-brand bg-brand/10"
                      : "border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentGroup"
                    checked={paymentGroup === "cod"}
                    onChange={() => setPaymentGroup("cod")}
                    className="mt-0.5 w-4 h-4 accent-brand shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-zinc-950 inline-flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-brand shrink-0" />
                      <span>{t.cashOnDelivery}</span>
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {language === "bn"
                        ? "পণ্য হাতে পেয়ে ডেলিভারি ম্যানের কাছে নগদ পরিশোধ করুন।"
                        : "Pay in cash when the rider delivers to your doorstep."}
                    </p>
                  </div>
                </label>
              )}

              {/* Section 2: Mobile Banking (bKash / Nagad / Rocket / Upay) */}
              {mobileEnabled && (
                <div
                  className={`rounded-lg border transition-colors ${
                    paymentGroup === "mobile"
                      ? "border-brand bg-brand/5"
                      : "border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  <label className="flex items-start gap-3 p-3.5 cursor-pointer">
                    <input
                      type="radio"
                      name="paymentGroup"
                      checked={paymentGroup === "mobile"}
                      onChange={() => setPaymentGroup("mobile")}
                      className="mt-0.5 w-4 h-4 accent-brand shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <p className="text-sm font-bold text-zinc-950 inline-flex items-center gap-1.5">
                          <Smartphone className="w-4 h-4 text-brand shrink-0" />
                          <span>
                            {language === "bn"
                              ? "মোবাইল ব্যাংকিং"
                              : "Mobile Banking"}
                          </span>
                        </p>
                        {storeHasAdvanceDiscount && (
                          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {advanceDiscountBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {mobileAccounts.map((a) => a.provider).join(" · ")}
                      </p>
                    </div>
                  </label>

                  {paymentGroup === "mobile" && (
                    <div className="px-3.5 pb-3.5 space-y-3 border-t border-zinc-200/70 pt-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {mobileAccounts.map((acct) => {
                          const active = activeMobileAccount?.id === acct.id;
                          return (
                            <div
                              key={acct.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => setSelectedMobileAccountId(acct.id)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setSelectedMobileAccountId(acct.id);
                                }
                              }}
                              className={`p-3 rounded-lg border text-left space-y-1.5 cursor-pointer transition-colors ${
                                active
                                  ? "border-brand bg-white"
                                  : "border-zinc-200 bg-[#fafafa] hover:border-zinc-300"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-extrabold text-zinc-950">
                                  {acct.provider}
                                </span>
                                {acct.accountType && (
                                  <span className="text-[10px] font-semibold text-zinc-500 uppercase">
                                    {acct.accountType}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs sm:text-sm font-bold text-zinc-900 select-all">
                                  {acct.number}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCopyValue(
                                      `mb-${acct.id}`,
                                      acct.number
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 bg-white hover:border-brand text-[11px] font-semibold text-zinc-700 cursor-pointer shrink-0"
                                >
                                  {copiedKey === `mb-${acct.id}` ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-600" />
                                      <span>
                                        {language === "bn" ? "কপি হয়েছে" : "Copied"}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>
                                        {language === "bn" ? "কপি" : "Copy"}
                                      </span>
                                    </>
                                  )}
                                </button>
                              </div>
                              {acct.instruction && (
                                <p className="text-[11px] text-zinc-500 leading-snug">
                                  {acct.instruction}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="space-y-1 min-w-0">
                          <label className="text-xs font-semibold text-zinc-800 block">
                            {language === "bn"
                              ? "সেন্ডার মোবাইল নম্বর *"
                              : "Sender Number *"}
                          </label>
                          <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={11}
                            value={senderPhone}
                            onChange={(e) =>
                              setSenderPhone(
                                e.target.value.replace(/[^\d]/g, "")
                              )
                            }
                            placeholder="017XXXXXXXX"
                            className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm font-mono text-zinc-900 focus:border-brand outline-none"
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
                            className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm font-mono uppercase text-zinc-900 focus:border-brand outline-none"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Section 3: Card / Bank Transfer */}
              {bankEnabled && (
                <div
                  className={`rounded-lg border transition-colors ${
                    paymentGroup === "bank"
                      ? "border-brand bg-brand/5"
                      : "border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  <label className="flex items-start gap-3 p-3.5 cursor-pointer">
                    <input
                      type="radio"
                      name="paymentGroup"
                      checked={paymentGroup === "bank"}
                      onChange={() => setPaymentGroup("bank")}
                      className="mt-0.5 w-4 h-4 accent-brand shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <p className="text-sm font-bold text-zinc-950 inline-flex items-center gap-1.5">
                          <Building2 className="w-4 h-4 text-brand shrink-0" />
                          <span>
                            {language === "bn"
                              ? "কার্ড / ব্যাংক ট্রান্সফার"
                              : "Card / Bank Transfer"}
                          </span>
                        </p>
                        {storeHasAdvanceDiscount && (
                          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {advanceDiscountBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {bankAccounts.map((b) => b.bankName).join(" · ")}
                      </p>
                    </div>
                  </label>

                  {paymentGroup === "bank" && (
                    <div className="px-3.5 pb-3.5 space-y-3 border-t border-zinc-200/70 pt-3">
                      <div className="space-y-2">
                        {bankAccounts.map((bank) => {
                          const active = activeBankAccount?.id === bank.id;
                          return (
                            <div
                              key={bank.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => setSelectedBankAccountId(bank.id)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setSelectedBankAccountId(bank.id);
                                }
                              }}
                              className={`p-3 rounded-lg border text-left space-y-1.5 cursor-pointer transition-colors ${
                                active
                                  ? "border-brand bg-white"
                                  : "border-zinc-200 bg-[#fafafa] hover:border-zinc-300"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-sm font-extrabold text-zinc-950">
                                    {bank.bankName}
                                  </p>
                                  <p className="text-xs text-zinc-600">
                                    {bank.accountName}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCopyValue(
                                      `bank-${bank.id}`,
                                      bank.accountNumber
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 bg-white hover:border-brand text-[11px] font-semibold text-zinc-700 cursor-pointer shrink-0"
                                >
                                  {copiedKey === `bank-${bank.id}` ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-600" />
                                      <span>
                                        {language === "bn" ? "কপি হয়েছে" : "Copied"}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>
                                        {language === "bn" ? "কপি" : "Copy"}
                                      </span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <p className="font-mono text-xs sm:text-sm font-bold text-zinc-900 select-all">
                                A/C: {bank.accountNumber}
                              </p>
                              {(bank.branch || bank.routingNumber) && (
                                <p className="text-[11px] text-zinc-500">
                                  {[
                                    bank.branch ? `Branch: ${bank.branch}` : null,
                                    bank.routingNumber
                                      ? `Routing: ${bank.routingNumber}`
                                      : null,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </p>
                              )}
                              {bank.instruction && (
                                <p className="text-[11px] text-zinc-500 leading-snug">
                                  {bank.instruction}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        <div className="space-y-1 min-w-0 sm:col-span-2">
                          <label className="text-xs font-semibold text-zinc-800 block">
                            {language === "bn"
                              ? "সেন্ডার ব্যাংক / কার্ডের নাম *"
                              : "Sender Bank / Card Name *"}
                          </label>
                          <input
                            type="text"
                            value={senderBankName}
                            onChange={(e) => setSenderBankName(e.target.value)}
                            placeholder="e.g. City Bank / Visa"
                            className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm text-zinc-900 focus:border-brand outline-none"
                            required
                          />
                        </div>

                        <div className="space-y-1 min-w-0">
                          <label className="text-xs font-semibold text-zinc-800 block">
                            {language === "bn"
                              ? "শেষ ৪ সংখ্যা *"
                              : "Last 4 Digits *"}
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            value={senderAccountLast4}
                            onChange={(e) =>
                              setSenderAccountLast4(
                                e.target.value.replace(/[^\d]/g, "")
                              )
                            }
                            placeholder="1234"
                            className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm font-mono text-zinc-900 focus:border-brand outline-none"
                            required
                          />
                        </div>

                        <div className="space-y-1 min-w-0 sm:col-span-3">
                          <label className="text-xs font-semibold text-zinc-800 block">
                            {language === "bn"
                              ? "রেফারেন্স / Transaction ID *"
                              : "Reference / Transaction ID *"}
                          </label>
                          <input
                            type="text"
                            value={bankRefId}
                            onChange={(e) => setBankRefId(e.target.value)}
                            placeholder="e.g. TRX98765432"
                            className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm font-mono uppercase text-zinc-900 focus:border-brand outline-none"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Order Summary (with Long-Press Multi-Select Delete) */}
        <aside className="lg:col-span-5 min-w-0 bg-white rounded-xl border border-zinc-200/80 p-4 sm:p-5 space-y-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-zinc-950">
              {t.orderSummary}
            </h2>
            {selectMode ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectAllItems}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 text-[11px] font-semibold text-zinc-700 hover:border-brand cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>
                    {selectedItemKeys.length === items.length
                      ? language === "bn"
                        ? "সব বাদ দিন"
                        : "Unselect"
                      : language === "bn"
                      ? "সব নির্বাচন"
                      : "Select All"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectMode(false);
                    setSelectedItemKeys([]);
                  }}
                  aria-label="Cancel selection"
                  className="w-7 h-7 rounded-md hover:bg-zinc-100 text-zinc-500 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              onRemoveItems &&
              items.length > 0 && (
                <span className="text-[11px] text-zinc-400">
                  {language === "bn"
                    ? "ডিলিট করতে চেপে ধরুন"
                    : "Hold item to delete"}
                </span>
              )
            )}
          </div>

          {selectMode && selectedItemKeys.length > 0 && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200">
              <span className="text-xs font-semibold text-rose-800 tabular-nums">
                {language === "bn"
                  ? `${selectedItemKeys.length}টি নির্বাচিত`
                  : `${selectedItemKeys.length} selected`}
              </span>
              <button
                type="button"
                onClick={handleDeleteSelectedItems}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {language === "bn" ? "নির্বাচিত মুছুন" : "Delete Selected"}
                </span>
              </button>
            </div>
          )}

          <ul className="divide-y divide-zinc-100 max-h-72 overflow-y-auto overflow-x-hidden">
            {items.map((item) => (
              <SummaryItemRow
                key={item.key}
                item={item}
                selectMode={selectMode}
                selected={selectedItemKeys.includes(item.key)}
                language={language}
                qtyLabel={t.quantity}
                onTap={() => {
                  if (selectMode) {
                    toggleSelectKey(item.key);
                  } else {
                    onOpenProductById(item.product_id);
                  }
                }}
                onLongPressSelect={() => handleLongPressItem(item.key)}
              />
            ))}
          </ul>

          <div className="pt-3 border-t border-zinc-200">
            <PromoCodeBox
              storeId={store.id}
              subtotal={subtotal}
              appliedPromo={appliedPromo}
              promoDiscount={promoDiscount}
              language={language}
              onChangePromo={setAppliedPromo}
            />
          </div>

          <div className="space-y-1.5 text-sm pt-2.5 border-t border-zinc-200/80">
            <div className="flex justify-between text-zinc-600">
              <span>{t.subtotal}</span>
              <span className="font-semibold text-zinc-900 tabular-nums">
                {formatTaka(subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>
                {t.deliveryCharge} ({deliveryZoneLabel})
              </span>
              <span className="font-semibold text-zinc-900 tabular-nums">
                {address.district || selectedCustomArea
                  ? formatTaka(deliveryCharge)
                  : "—"}
              </span>
            </div>
            {appliedPromo && promoDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-medium">
                <span>{t.promoCouponDiscount(appliedPromo.code)}</span>
                <span className="tabular-nums">
                  -{formatTaka(promoDiscount)}
                </span>
              </div>
            )}
            {advanceDiscount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-medium">
                <span>{t.advanceDiscount}</span>
                <span className="tabular-nums">
                  -{formatTaka(advanceDiscount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-lg font-extrabold text-zinc-950 pt-2.5 border-t border-zinc-200">
              <span>{t.grandTotal}</span>
              <span className="tabular-nums text-brand">
                {formatTaka(grandTotal)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={items.length === 0 || isSubmitting}
            className="w-full h-12 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg font-semibold text-sm transition-colors disabled:opacity-40 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {language === "bn"
                    ? "অর্ডার সাবমিট হচ্ছে..."
                    : "Placing Order..."}
                </span>
              </>
            ) : (
              <span>
                {t.placeOrder} · {formatTaka(grandTotal)}
              </span>
            )}
          </button>
        </aside>
      </form>
    </main>
  );
}
