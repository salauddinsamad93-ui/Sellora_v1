import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Minus,
  Package,
  Phone,
  Play,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  User,
} from "lucide-react";
import {
  CustomerReviewRecord,
  LandingPagePackage,
  LandingPageRecord,
  Order,
  PaymentMethod,
  Product,
  ProductReview,
  PromoCodeRecord,
  StoreInfo,
} from "../types/store";
import {
  calculatePromoDiscount,
  createOrderInSupabase,
  getContrastTextColor,
  getProductImageUrl,
  isVideoMediaUrl,
  upsertStoreCustomerInSupabase,
} from "../lib/supabase";
import {
  formatTaka,
  normalizeBDPhone,
  validateBDPhone,
} from "../utils/formatters";
import {
  trackInitiateCheckout,
  trackPurchase,
  trackViewContent,
} from "../lib/tracking";
import { AppLanguage, getTranslations } from "../utils/i18n";
import ProductVisual from "./ProductVisual";
import PromoCodeBox from "./PromoCodeBox";
import ReviewMediaLightbox, { LightboxMediaItem } from "./ReviewMediaLightbox";

interface LandingPageViewProps {
  store: StoreInfo;
  landingPage: LandingPageRecord;
  linkedProduct: Product | null;
  storeReviews: CustomerReviewRecord[];
  language: AppLanguage;
  onOrderSuccess?: (
    order: Order,
    customer: { name: string; phone: string }
  ) => void;
  onTrackOrder: (phone: string, orderCode: string) => void;
  onBackToStore: () => void;
}

type DeliveryZoneSelection =
  | { type: "inside_dhaka" }
  | { type: "outside_dhaka" }
  | { type: "custom"; areaId: string };

function resolveVideoEmbed(url: string): {
  kind: "youtube" | "facebook" | "direct";
  embedUrl: string;
} {
  const clean = url.trim();
  const ytMatch =
    /(?:youtube\.com\/watch\?(?:[^#&]*&)*v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/|youtube\.com\/live\/)([A-Za-z0-9_-]{6,})/.exec(
      clean
    );
  if (ytMatch && ytMatch[1]) {
    return {
      kind: "youtube",
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`,
    };
  }

  if (/facebook\.com|fb\.watch/i.test(clean)) {
    return {
      kind: "facebook",
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        clean
      )}&show_text=false&width=720`,
    };
  }

  return { kind: "direct", embedUrl: clean };
}

function getInitialCountdownTargetMs(lp: LandingPageRecord): number {
  if (lp.countdown_mode === "date" && lp.countdown_end_at) {
    const parsed = new Date(lp.countdown_end_at).getTime();
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }

  const hasDurationFields =
    lp.countdown_mode === "duration" ||
    lp.countdown_days !== undefined ||
    lp.countdown_hours !== undefined ||
    lp.countdown_minutes !== undefined;

  if (!hasDurationFields && lp.countdown_end_at) {
    const parsed = new Date(lp.countdown_end_at).getTime();
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }

  const totalMs = hasDurationFields
    ? ((lp.countdown_days || 0) * 86400 +
        (lp.countdown_hours || 0) * 3600 +
        (lp.countdown_minutes || 0) * 60) *
      1000
    : 12 * 3600 * 1000;

  const keyId = lp.id || lp.slug || "default";
  const storageKey = `vexiso_lp_deadline_${keyId}_${totalMs}`;
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const saved = Number(raw);
      if (Number.isFinite(saved) && saved > 0) {
        return saved;
      }
    }
    const next = Date.now() + Math.max(0, totalMs);
    localStorage.setItem(storageKey, String(next));
    return next;
  } catch {
    return Date.now() + Math.max(0, totalMs);
  }
}

function formatCountdownParts(remainingMs: number) {
  const totalSecs = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSecs / 86400);
  const hours = Math.floor((totalSecs % 86400) / 3600);
  const minutes = Math.floor((totalSecs % 3600) / 60);
  const seconds = totalSecs % 60;
  return {
    days,
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
  };
}

export default function LandingPageView({
  store,
  landingPage,
  linkedProduct,
  storeReviews,
  language,
  onOrderSuccess,
  onTrackOrder,
  onBackToStore,
}: LandingPageViewProps) {
  const t = getTranslations(language);
  const [logoFailed, setLogoFailed] = useState(false);

  const accentColor = landingPage.accent_color || store.primaryColor || "#F85606";
  const accentFg = getContrastTextColor(accentColor);
  const accentSoftBg = `color-mix(in srgb, ${accentColor} 10%, white)`;
  const accentBorder = `color-mix(in srgb, ${accentColor} 38%, white)`;

  const heroImage =
    landingPage.hero_image ||
    (linkedProduct ? getProductImageUrl(linkedProduct) : "");
  const displayHeadline =
    landingPage.headline || linkedProduct?.name || store.name || "Special Offer";
  const ctaLabel = landingPage.cta_text || t.lpOrderNow;

  // Offer Countdown Timer
  const [countdownTargetMs, setCountdownTargetMs] = useState<number>(() =>
    getInitialCountdownTargetMs(landingPage)
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setCountdownTargetMs(getInitialCountdownTargetMs(landingPage));
  }, [landingPage]);

  useEffect(() => {
    if (!landingPage.show_countdown) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [landingPage.show_countdown]);

  const countdownParts = useMemo(
    () => formatCountdownParts(countdownTargetMs - nowMs),
    [countdownTargetMs, nowMs]
  );

  // Video Embedding
  const videoEmbed = useMemo(
    () => (landingPage.video_url ? resolveVideoEmbed(landingPage.video_url) : null),
    [landingPage.video_url]
  );

  // Verified Customer Reviews for landing_page.product_id
  const productReviews = useMemo<ProductReview[]>(() => {
    const targetId = landingPage.product_id;
    const supabaseMatching: ProductReview[] = storeReviews
      .filter((r) => (targetId ? r.product_id === targetId : true))
      .map((r) => {
        const mediaUrls = Array.isArray(r.media_urls) ? r.media_urls : [];
        const photos: string[] = [];
        const videos: NonNullable<ProductReview["videos"]> = [];
        mediaUrls.forEach((url, idx) => {
          if (isVideoMediaUrl(url)) {
            videos.push({
              id: `lp-vid-${r.id}-${idx}`,
              thumbnail: url,
              duration: "Video",
              caption: r.comment,
              video_url: url,
            });
          } else {
            photos.push(url);
          }
        });
        return {
          id: r.id,
          author: r.customer_name || "Verified Customer",
          location: "",
          rating: r.rating,
          date: new Date(r.created_at).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          verified: true,
          comment: r.comment,
          photos,
          videos: videos.length > 0 ? videos : undefined,
          seller_reply: r.seller_reply,
          seller_reply_date: r.seller_reply_date,
        };
      });

    const embedded = linkedProduct?.reviews || [];
    const seen = new Set(supabaseMatching.map((r) => r.id));
    return [
      ...supabaseMatching,
      ...embedded.filter((r) => !seen.has(r.id)),
    ];
  }, [storeReviews, landingPage.product_id, linkedProduct?.reviews]);

  const avgRating = useMemo(() => {
    if (productReviews.length === 0) return linkedProduct?.rating || 0;
    const sum = productReviews.reduce((acc, r) => acc + r.rating, 0);
    return Number((sum / productReviews.length).toFixed(1));
  }, [productReviews, linkedProduct?.rating]);

  // Review Media Lightbox Items
  const { lightboxItems, mediaOffsetByReview } = useMemo(() => {
    const items: LightboxMediaItem[] = [];
    const offsets = new Map<string, number>();

    productReviews.forEach((rev) => {
      offsets.set(rev.id, items.length);
      (rev.photos || []).forEach((photoUrl, idx) => {
        items.push({
          id: `${rev.id}-photo-${idx}`,
          type: "photo",
          src: photoUrl,
          author: rev.author,
          location: rev.location,
          date: rev.date,
          rating: rev.rating,
          verified: rev.verified,
          variant: rev.variant,
          comment: rev.comment,
        });
      });
      (rev.videos || []).forEach((vid, idx) => {
        items.push({
          id: `${rev.id}-vid-${idx}`,
          type: "video",
          src: vid.thumbnail || heroImage,
          videoUrl: vid.video_url,
          duration: vid.duration,
          caption: vid.caption,
          fbVideoUrl: vid.fb_video_url,
          author: rev.author,
          location: rev.location,
          date: rev.date,
          rating: rev.rating,
          verified: rev.verified,
          variant: rev.variant,
          comment: rev.comment,
        });
      });
    });

    return { lightboxItems: items, mediaOffsetByReview: offsets };
  }, [productReviews, heroImage]);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // FAQ accordion state
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    landingPage.faqs[0]?.id || null
  );

  // Packages & Fallback Single Unit
  const effectivePackages = useMemo<LandingPagePackage[]>(() => {
    if (landingPage.packages.length > 0) return landingPage.packages;
    if (linkedProduct) {
      return [
        {
          id: `product-${linkedProduct.id}`,
          title: linkedProduct.name,
          subtitle: linkedProduct.variants[0]?.label || undefined,
          price: linkedProduct.selling_price,
          compareAtPrice:
            linkedProduct.compare_at_price > linkedProduct.selling_price
              ? linkedProduct.compare_at_price
              : undefined,
          quantity: 1,
        },
      ];
    }
    return [
      {
        id: "default-offer",
        title: displayHeadline,
        price: 0,
        quantity: 1,
      },
    ];
  }, [landingPage.packages, linkedProduct, displayHeadline]);

  const [selectedPackageId, setSelectedPackageId] = useState<string>(
    effectivePackages[0]?.id || ""
  );
  const [quantity, setQuantity] = useState<number>(1);

  useEffect(() => {
    if (!effectivePackages.some((p) => p.id === selectedPackageId)) {
      setSelectedPackageId(effectivePackages[0]?.id || "");
    }
  }, [effectivePackages, selectedPackageId]);

  const selectedPackage =
    effectivePackages.find((p) => p.id === selectedPackageId) ||
    effectivePackages[0];

  // Checkout Form State
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZoneSelection>({
    type: "inside_dhaka",
  });

  // Payment methods gated by store.payment_config (with fallback to bkashMerchant/nagadMerchant)
  const codEnabled = store.paymentConfig?.codEnabled !== false;
  const bkashNumber =
    store.paymentConfig?.bkashNumber || store.bkashMerchant || "";
  const nagadNumber =
    store.paymentConfig?.nagadNumber || store.nagadMerchant || "";
  const bkashEnabled = Boolean(
    (store.paymentConfig?.bkashEnabled || bkashNumber) && bkashNumber
  );
  const nagadEnabled = Boolean(
    (store.paymentConfig?.nagadEnabled || nagadNumber) && nagadNumber
  );

  const defaultPaymentMethod: PaymentMethod = codEnabled
    ? "COD"
    : bkashEnabled
    ? "bKash"
    : nagadEnabled
    ? "Nagad"
    : "COD";

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>(defaultPaymentMethod);
  const [senderPhone, setSenderPhone] = useState("");
  const [trxId, setTrxId] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeRecord | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const checkoutSectionRef = useRef<HTMLElement | null>(null);
  const initiateCheckoutFiredRef = useRef<boolean>(false);

  const scrollToCheckout = () => {
    const el =
      checkoutSectionRef.current ||
      document.getElementById("lp-checkout-form");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Calculations
  const customAreas = store.customDeliveryAreas || [];
  const deliveryCharge = useMemo(() => {
    if (deliveryZone.type === "custom") {
      const found = customAreas.find((a) => a.id === deliveryZone.areaId);
      if (found) return found.charge;
    }
    if (deliveryZone.type === "outside_dhaka") {
      return store.deliveryFees.outsideDhaka;
    }
    return store.deliveryFees.insideDhaka;
  }, [deliveryZone, customAreas, store.deliveryFees]);

  const deliveryZoneName = useMemo(() => {
    if (deliveryZone.type === "custom") {
      const found = customAreas.find((a) => a.id === deliveryZone.areaId);
      if (found) return found.name;
    }
    return deliveryZone.type === "outside_dhaka"
      ? "Outside Dhaka"
      : "Inside Dhaka";
  }, [deliveryZone, customAreas]);

  const subtotal = Math.max(0, (selectedPackage?.price || 0) * quantity);
  const isAdvance = paymentMethod === "bKash" || paymentMethod === "Nagad";
  const advanceDiscount =
    isAdvance && (store.paymentConfig?.advanceDiscount ?? store.advancePaymentDiscount) > 0
      ? store.paymentConfig?.advanceDiscount ?? store.advancePaymentDiscount
      : 0;
  const promoDiscount = appliedPromo
    ? calculatePromoDiscount(appliedPromo, subtotal)
    : 0;
  const grandTotal = Math.max(
    0,
    subtotal - promoDiscount - advanceDiscount + deliveryCharge
  );

  const lpContentName = landingPage.title || displayHeadline;

  const viewContentTrackedRef = useRef<string | null>(null);
  useEffect(() => {
    const key = landingPage.id || landingPage.slug;
    if (!key || viewContentTrackedRef.current === key) return;
    viewContentTrackedRef.current = key;
    trackViewContent({
      id: landingPage.product_id || linkedProduct?.id || landingPage.id,
      name: lpContentName,
      category: linkedProduct?.category,
      price: selectedPackage?.price || linkedProduct?.selling_price || 0,
      quantity: 1,
    });
  }, [
    landingPage.id,
    landingPage.slug,
    landingPage.product_id,
    linkedProduct,
    lpContentName,
    selectedPackage?.price,
  ]);

  const fireInitiateCheckout = (overrideTotal?: number, force = false) => {
    if (!force && initiateCheckoutFiredRef.current) return;
    initiateCheckoutFiredRef.current = true;
    trackInitiateCheckout(
      [
        {
          id: landingPage.product_id || linkedProduct?.id || landingPage.id,
          name: lpContentName,
          category: linkedProduct?.category,
          variant: selectedPackage?.title,
          price: selectedPackage?.price || linkedProduct?.selling_price || 0,
          quantity: (selectedPackage?.quantity || 1) * quantity,
        },
      ],
      overrideTotal !== undefined ? overrideTotal : grandTotal
    );
  };

  const handleSelectPackage = (pkg: LandingPagePackage) => {
    setSelectedPackageId(pkg.id);
    const nextSubtotal = Math.max(0, (pkg.price || 0) * quantity);
    const nextPromoDiscount =
      appliedPromo &&
      (appliedPromo.min_order_amount === 0 ||
        nextSubtotal >= appliedPromo.min_order_amount)
        ? calculatePromoDiscount(appliedPromo, nextSubtotal)
        : 0;
    const nextTotal = Math.max(
      0,
      nextSubtotal - nextPromoDiscount - advanceDiscount + deliveryCharge
    );
    fireInitiateCheckout(nextTotal, true);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError("");

    const cleanName = fullName.trim();
    const cleanPhone = normalizeBDPhone(mobile);
    const cleanAddr = fullAddress.trim();

    if (cleanName.length < 2) {
      setSubmitError(
        language === "bn"
          ? "অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন।"
          : "Please enter your full name."
      );
      return;
    }

    if (!validateBDPhone(cleanPhone)) {
      setSubmitError(
        language === "bn"
          ? "০১ দিয়ে শুরু হওয়া সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।"
          : "Enter a valid 11-digit Bangladesh mobile number starting with 01."
      );
      return;
    }

    if (cleanAddr.length < 5) {
      setSubmitError(
        language === "bn"
          ? "অনুগ্রহ করে আপনার সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।"
          : "Please enter your complete delivery address."
      );
      return;
    }

    const effectiveSenderPhone = isAdvance
      ? normalizeBDPhone(senderPhone || cleanPhone)
      : cleanPhone;

    if (isAdvance) {
      if (!validateBDPhone(effectiveSenderPhone)) {
        setSubmitError(
          language === "bn"
            ? "০১ দিয়ে শুরু হওয়া সঠিক সেন্ডার মোবাইল নম্বর দিন।"
            : "Enter a valid 11-digit sender mobile number."
        );
        return;
      }
      if (trxId.trim().length < 5) {
        setSubmitError(
          language === "bn"
            ? "অনুগ্রহ করে সঠিক Transaction ID (TrxID) লিখুন।"
            : "Please enter your payment Transaction ID (TrxID)."
        );
        return;
      }
    }

    const resolvedStoreId = (landingPage.store_id || store.id || "").trim();
    if (!resolvedStoreId) {
      setSubmitError("Store information could not be resolved. Please reload.");
      return;
    }

    const now = new Date();
    const pendingUntil = new Date(now.getTime() + 12 * 60 * 60 * 1000);
    const orderCode = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
    const itemTitle =
      linkedProduct?.name &&
      selectedPackage?.title &&
      selectedPackage.title !== linkedProduct.name
        ? `${linkedProduct.name} — ${selectedPackage.title}`
        : selectedPackage?.title || linkedProduct?.name || displayHeadline;

    const order: Order = {
      order_id: orderCode,
      order_code: orderCode,
      store_id: resolvedStoreId,
      customer_id: `lp-${cleanPhone}`,
      customer_name: cleanName,
      customer_mobile: cleanPhone,
      customer_email: "",
      sender_phone: effectiveSenderPhone,
      delivery_address: {
        name: cleanName,
        phone: cleanPhone,
        division: deliveryZone.type === "inside_dhaka" ? "Dhaka" : "",
        district: deliveryZone.type === "inside_dhaka" ? "Dhaka" : deliveryZoneName,
        city: deliveryZoneName,
        upazila: "",
        address: cleanAddr,
        exactAddress: cleanAddr,
        delivery_area: deliveryZoneName,
        delivery_zone_charge: deliveryCharge,
        trx_id: isAdvance ? trxId.trim().toUpperCase() : undefined,
      },
      items: [
        {
          product_id: landingPage.product_id || linkedProduct?.id || "",
          name: itemTitle,
          variant_id: null,
          variant_label:
            landingPage.packages.length > 0 ? selectedPackage.title : "",
          quantity,
          unit_price: selectedPackage?.price || 0,
          final_agreed_price: selectedPackage?.price || 0,
          specs: linkedProduct?.specs || {},
          image: heroImage,
        },
      ],
      subtotal,
      delivery_charge: deliveryCharge,
      advance_discount: advanceDiscount,
      promo_code: appliedPromo ? appliedPromo.code : undefined,
      promo_discount: appliedPromo ? promoDiscount : undefined,
      grand_total: grandTotal,
      payment_method: paymentMethod,
      advance_sender_phone: isAdvance ? effectiveSenderPhone : undefined,
      advance_trx_id: isAdvance ? trxId.trim().toUpperCase() : undefined,
      status: "Pending (12h Window)",
      created_at: now.toISOString(),
      pending_until: pendingUntil.toISOString(),
    };

    setIsSubmitting(true);
    try {
      const insertRes = await createOrderInSupabase(order, {
        statusOverride: "Pending (12h)",
      });

      if (!insertRes.ok) {
        setSubmitError(
          insertRes.errorMessage ||
            "Failed to submit order to Supabase. Please check your details and try again."
        );
        return;
      }

      // Upsert customer record into store_customers
      await upsertStoreCustomerInSupabase({
        store_id: resolvedStoreId,
        name: cleanName,
        phone: cleanPhone,
        address: cleanAddr,
        district: deliveryZoneName,
      });

      const finalOrder = insertRes.order || order;
      trackPurchase(
        finalOrder.order_code || finalOrder.order_id,
        finalOrder.items,
        finalOrder.grand_total
      );

      setConfirmedOrder(finalOrder);
      onOrderSuccess?.(finalOrder, { name: cleanName, phone: cleanPhone });
      scrollToCheckout();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Unexpected error while placing order."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full max-w-full overflow-x-clip bg-[#FAF9F7] text-zinc-900 flex flex-col"
      style={
        {
          "--lp-accent": accentColor,
          "--lp-accent-fg": accentFg,
        } as React.CSSProperties
      }
    >
      {/* Minimal Distraction-Free Brand Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToStore}
            className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
          >
            {store.logoUrl && !logoFailed ? (
              <img
                src={store.logoUrl}
                alt={store.name || "Store"}
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg object-contain border border-zinc-200/70 bg-white shrink-0"
              />
            ) : (
              <div
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg flex items-center justify-center shrink-0 shadow-xs"
                style={{ backgroundColor: accentColor, color: accentFg }}
              >
                <ShoppingBag className="w-4 h-4" />
              </div>
            )}
            <span className="font-display font-extrabold text-base sm:text-lg tracking-tight text-zinc-950 truncate group-hover:opacity-80 transition-opacity">
              {store.name || "Store"}
            </span>
          </button>

          <button
            type="button"
            onClick={scrollToCheckout}
            style={{ backgroundColor: accentColor, color: accentFg }}
            className="px-4 sm:px-5 h-9 sm:h-10 rounded-lg font-bold text-xs sm:text-sm shadow-sm hover:opacity-95 active:scale-[0.98] transition-all inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>{t.lpOrderNow}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full">
        {/* 1. HERO SECTION */}
        <section className="bg-white border-b border-zinc-200/80">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
            {/* Hero Copy + Countdown + CTA */}
            <div className="lg:col-span-6 space-y-5 text-center lg:text-left">
              <h1 className="font-display text-2xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-zinc-950 leading-[1.15]">
                {displayHeadline}
              </h1>

              {landingPage.subheadline && (
                <p className="text-sm sm:text-base text-zinc-600 leading-relaxed max-w-xl mx-auto lg:mx-0">
                  {landingPage.subheadline}
                </p>
              )}

              {/* Quick Price Anchor from first package or linked product */}
              {effectivePackages[0] && effectivePackages[0].price > 0 && (
                <div className="inline-flex items-baseline justify-center lg:justify-start gap-2.5 px-4 py-2 rounded-xl border border-zinc-200 bg-[#FAF9F7]">
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#F85606] tabular-nums">
                    {formatTaka(effectivePackages[0].price)}
                  </span>
                  {effectivePackages[0].compareAtPrice &&
                    effectivePackages[0].compareAtPrice >
                      effectivePackages[0].price && (
                      <span className="text-sm sm:text-base text-zinc-400 line-through tabular-nums">
                        {formatTaka(effectivePackages[0].compareAtPrice)}
                      </span>
                    )}
                </div>
              )}

              {/* Offer Countdown Timer */}
              {landingPage.show_countdown && (
                <div
                  className="rounded-xl p-3.5 sm:p-4 border max-w-md mx-auto lg:mx-0"
                  style={{
                    backgroundColor: accentSoftBg,
                    borderColor: accentBorder,
                  }}
                >
                  <div className="flex items-center justify-center lg:justify-start gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-700 mb-2">
                    <Clock className="w-3.5 h-3.5" style={{ color: accentColor }} />
                    <span>{t.lpOfferEndsIn}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
                    {[
                      {
                        label: "দিন",
                        val: String(countdownParts.days).padStart(2, "0"),
                      },
                      { label: "ঘণ্টা", val: countdownParts.hours },
                      { label: "মিনিট", val: countdownParts.minutes },
                      { label: "সেকেন্ড", val: countdownParts.seconds },
                    ].map((unit) => (
                      <div
                        key={unit.label}
                        className="bg-white rounded-lg py-2.5 px-1 border border-zinc-200/80 shadow-2xs"
                      >
                        <div className="text-xl sm:text-2xl font-extrabold text-zinc-950 leading-none">
                          {unit.val}
                        </div>
                        <div className="text-[11px] font-bold text-zinc-600 mt-1.5">
                          {unit.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Prominent Pulsing CTA Button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={scrollToCheckout}
                  style={{
                    backgroundColor: accentColor,
                    color: accentFg,
                    boxShadow: `0 10px 26px -6px color-mix(in srgb, ${accentColor} 55%, transparent)`,
                  }}
                  className="w-full sm:w-auto min-w-[240px] px-8 h-13 sm:h-14 rounded-xl font-extrabold text-base sm:text-lg tracking-tight inline-flex items-center justify-center gap-2 transition-transform hover:scale-[1.02] active:scale-[0.98] animate-pulse cursor-pointer"
                >
                  <ShoppingBag className="w-5 h-5" />
                  <span>{ctaLabel}</span>
                </button>
              </div>
            </div>

            {/* Hero Image */}
            <div className="lg:col-span-6 space-y-4">
              <div className="aspect-[4/3] sm:aspect-square max-h-[460px] w-full rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200/90 shadow-sm">
                <ProductVisual
                  src={heroImage}
                  alt={displayHeadline}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Embedded Video Player when video_url is set */}
          {videoEmbed && (
            <div className="max-w-4xl mx-auto px-4 sm:px-6 pb-8 sm:pb-12">
              <div className="rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-950 shadow-sm">
                <div className="px-4 py-2.5 bg-zinc-900 text-white flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <Play className="w-3.5 h-3.5 fill-current" style={{ color: accentColor }} />
                    <span>
                      {language === "bn" ? "পণ্যের ভিডিও রিভিউ" : "Product Video"}
                    </span>
                  </span>
                  {videoEmbed.kind === "facebook" && (
                    <a
                      href={landingPage.video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-zinc-300 hover:text-white"
                    >
                      <span>Facebook</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <div className="aspect-video w-full bg-black">
                  {videoEmbed.kind === "direct" ? (
                    <video
                      src={videoEmbed.embedUrl}
                      poster={heroImage || undefined}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : (
                    <iframe
                      src={videoEmbed.embedUrl}
                      title={`${displayHeadline} Video`}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 2. WHY CHOOSE US (BENEFITS) */}
        {landingPage.benefits.length > 0 && (
          <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
            <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 sm:p-8 space-y-5">
              <div className="text-center max-w-xl mx-auto space-y-1.5">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-zinc-950">
                  {t.lpWhyChooseUs}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {landingPage.benefits.map((benefit, idx) => (
                  <div
                    key={`${idx}-${benefit.slice(0, 16)}`}
                    className="flex items-start gap-3 p-3.5 sm:p-4 rounded-xl bg-[#FAF9F7] border border-zinc-200/70"
                  >
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <p className="text-sm sm:text-[15px] font-medium text-zinc-800 leading-snug">
                      {benefit}
                    </p>
                  </div>
                ))}
              </div>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={scrollToCheckout}
                  style={{ backgroundColor: accentColor, color: accentFg }}
                  className="px-7 h-11 rounded-xl font-bold text-sm shadow-xs hover:opacity-95 transition-opacity cursor-pointer"
                >
                  {ctaLabel}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 3. VERIFIED CUSTOMER REVIEWS */}
        {productReviews.length > 0 && (
          <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-8 sm:pb-12">
            <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-zinc-100 pb-4">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-zinc-950">
                    {t.lpCustomerReviews}
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                    {productReviews.length}{" "}
                    {language === "bn" ? "টি যাচাইকৃত রিভিউ" : "verified reviews"}
                  </p>
                </div>

                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200/80 self-start sm:self-auto">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= Math.round(avgRating || 5)
                            ? "fill-[#F59E0B] text-[#F59E0B]"
                            : "text-zinc-300"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-extrabold text-sm text-zinc-900 tabular-nums">
                    {avgRating > 0 ? avgRating.toFixed(1) : "5.0"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {productReviews.slice(0, 8).map((rev) => {
                  const baseOffset = mediaOffsetByReview.get(rev.id) ?? 0;
                  const photoCount = rev.photos?.length || 0;
                  return (
                    <article
                      key={rev.id}
                      className="rounded-xl border border-zinc-200/80 bg-[#FAF9F7] p-4 space-y-2.5 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-zinc-200 text-zinc-700 font-bold text-xs flex items-center justify-center shrink-0">
                              {rev.author.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-zinc-900 truncate">
                                {rev.author}
                              </p>
                              <p className="text-[11px] text-emerald-700 font-medium inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{t.verifiedPurchase}</span>
                                {rev.date && (
                                  <span className="text-zinc-400">· {rev.date}</span>
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-3.5 h-3.5 ${
                                  s <= rev.rating
                                    ? "fill-[#F59E0B] text-[#F59E0B]"
                                    : "text-zinc-300"
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        {rev.comment && (
                          <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed">
                            {rev.comment}
                          </p>
                        )}

                        {((rev.photos && rev.photos.length > 0) ||
                          (rev.videos && rev.videos.length > 0)) && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {(rev.photos || []).map((url, idx) => (
                              <button
                                key={`${rev.id}-p-${idx}`}
                                type="button"
                                onClick={() => setLightboxIndex(baseOffset + idx)}
                                className="w-16 h-16 rounded-lg overflow-hidden border border-zinc-200 bg-white hover:border-zinc-400 transition-colors cursor-pointer"
                              >
                                <ProductVisual
                                  src={url}
                                  alt="Review photo"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ))}
                            {(rev.videos || []).map((vid, idx) => (
                              <button
                                key={vid.id}
                                type="button"
                                onClick={() =>
                                  setLightboxIndex(baseOffset + photoCount + idx)
                                }
                                className="relative w-16 h-16 rounded-lg overflow-hidden border border-zinc-200 bg-zinc-900 hover:border-zinc-400 transition-colors cursor-pointer"
                              >
                                <video
                                  src={vid.video_url || vid.thumbnail}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  className="w-full h-full object-cover opacity-80"
                                />
                                <span className="absolute inset-0 flex items-center justify-center">
                                  <span className="w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center">
                                    <Play className="w-3 h-3 fill-white ml-0.5" />
                                  </span>
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {rev.seller_reply && (
                        <div className="mt-2 p-2.5 rounded-lg bg-white border border-zinc-200/80 text-xs text-zinc-700">
                          <span className="font-bold text-zinc-900">
                            {t.sellerReplyLabel}:{" "}
                          </span>
                          <span>{rev.seller_reply}</span>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 4. FAQ ACCORDION */}
        {landingPage.faqs.length > 0 && (
          <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-8 sm:pb-12">
            <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 sm:p-8 space-y-4">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-zinc-950 text-center">
                {t.lpFaqTitle}
              </h2>

              <div className="divide-y divide-zinc-200/80 border-t border-b border-zinc-200/80">
                {landingPage.faqs.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <div key={faq.id} className="py-3">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        className="w-full flex items-center justify-between gap-3 text-left py-1 cursor-pointer"
                      >
                        <span className="text-sm sm:text-base font-bold text-zinc-900">
                          {faq.question}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform duration-200 ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-2 text-xs sm:text-sm text-zinc-600 leading-relaxed pr-6">
                          {faq.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 5. DIRECT ONE-PAGE EMBEDDED CHECKOUT FORM */}
        <section
          id="lp-checkout-form"
          ref={checkoutSectionRef}
          className="max-w-4xl mx-auto px-4 sm:px-6 pb-14 pt-2 scroll-mt-20"
        >
          {confirmedOrder ? (
            <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-6 sm:p-10 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div className="space-y-1.5">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950">
                  {t.lpOrderSuccessTitle}
                </h2>
                <p className="text-sm text-zinc-600 max-w-md mx-auto">
                  {t.lpOrderSuccessSubtitle}
                </p>
              </div>

              <div className="inline-flex flex-col items-center px-5 py-3 rounded-xl bg-[#FAF9F7] border border-zinc-200">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  {t.lpOrderCodeLabel}
                </span>
                <span className="font-mono text-xl font-extrabold text-zinc-950 tracking-wide mt-0.5">
                  #{confirmedOrder.order_code || confirmedOrder.order_id}
                </span>
              </div>

              <div className="max-w-md mx-auto text-left bg-[#FAF9F7] rounded-xl border border-zinc-200/80 p-4 space-y-2 text-xs sm:text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Customer</span>
                  <span className="font-bold text-zinc-900 text-right">
                    {confirmedOrder.customer_name} · {confirmedOrder.customer_mobile}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Address</span>
                  <span className="font-medium text-zinc-800 text-right">
                    {confirmedOrder.delivery_address.exactAddress}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Payment</span>
                  <span className="font-semibold text-zinc-900">
                    {confirmedOrder.payment_method}
                  </span>
                </div>
                {confirmedOrder.promo_discount !== undefined &&
                  confirmedOrder.promo_discount > 0 && (
                    <div className="flex justify-between gap-2 text-emerald-700 font-medium">
                      <span>
                        {t.promoCouponDiscount(confirmedOrder.promo_code || "PROMO")}
                      </span>
                      <span className="tabular-nums">
                        -{formatTaka(confirmedOrder.promo_discount)}
                      </span>
                    </div>
                  )}
                <div className="flex justify-between gap-2 pt-2 border-t border-zinc-200 font-extrabold text-base">
                  <span className="text-zinc-900">{t.grandTotal}</span>
                  <span className="text-[#F85606] tabular-nums">
                    {formatTaka(confirmedOrder.grand_total)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-zinc-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {language === "bn"
                    ? "অর্ডারটি ১২ ঘণ্টার রিভিউ উইন্ডোতে পেন্ডিং রয়েছে।"
                    : "Your order is in the standard 12-hour review window."}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onTrackOrder(
                      confirmedOrder.customer_mobile,
                      confirmedOrder.order_code || confirmedOrder.order_id
                    )
                  }
                  style={{ backgroundColor: accentColor, color: accentFg }}
                  className="w-full sm:w-auto px-7 h-11 rounded-xl font-bold text-sm shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                >
                  {t.lpTrackOrder}
                </button>
                <button
                  type="button"
                  onClick={onBackToStore}
                  className="w-full sm:w-auto px-6 h-11 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-800 font-semibold text-sm transition-colors cursor-pointer"
                >
                  {t.lpBackToStore}
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmitOrder}
              onFocusCapture={() => fireInitiateCheckout()}
              className="bg-white rounded-2xl border-2 shadow-sm overflow-hidden"
              style={{ borderColor: accentBorder }}
            >
              <div
                className="px-5 sm:px-8 py-4 border-b border-zinc-200/80"
                style={{ backgroundColor: accentSoftBg }}
              >
                <h2 className="font-display text-lg sm:text-2xl font-extrabold text-zinc-950 text-center sm:text-left">
                  {t.lpOrderFormTitle}
                </h2>
              </div>

              <div className="p-5 sm:p-8 space-y-6">
                {submitError && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-sm text-rose-800"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm font-medium break-words">
                      {submitError}
                    </p>
                  </div>
                )}

                {/* Package Selector + Quantity */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-sm font-bold text-zinc-950 flex items-center gap-1.5">
                      <Package className="w-4 h-4" style={{ color: accentColor }} />
                      <span>{t.lpSelectPackage}</span>
                    </label>

                    <div className="inline-flex items-center gap-2 bg-[#FAF9F7] border border-zinc-200 rounded-lg px-2 py-1">
                      <span className="text-xs font-semibold text-zinc-600">
                        {t.quantity}:
                      </span>
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-7 h-7 rounded-md bg-white border border-zinc-200 flex items-center justify-center hover:bg-zinc-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-extrabold tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() =>
                          setQuantity((q) =>
                            Math.min(linkedProduct?.stock || 99, q + 1)
                          )
                        }
                        className="w-7 h-7 rounded-md bg-white border border-zinc-200 flex items-center justify-center hover:bg-zinc-100 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {effectivePackages.map((pkg) => {
                      const isSelected = pkg.id === selectedPackage?.id;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => handleSelectPackage(pkg)}
                          style={
                            isSelected
                              ? {
                                  borderColor: accentColor,
                                  backgroundColor: accentSoftBg,
                                }
                              : undefined
                          }
                          className={`text-left p-3.5 sm:p-4 rounded-xl border-2 transition-all flex items-start justify-between gap-3 cursor-pointer ${
                            isSelected
                              ? "shadow-xs"
                              : "border-zinc-200 hover:border-zinc-300 bg-white"
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              style={
                                isSelected
                                  ? {
                                      backgroundColor: accentColor,
                                      borderColor: accentColor,
                                      color: accentFg,
                                    }
                                  : undefined
                              }
                              className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? ""
                                  : "border-zinc-300 bg-white text-transparent"
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-sm font-bold text-zinc-950">
                                  {pkg.title}
                                </p>
                                {pkg.badge && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#E11D48] text-white text-[10px] font-bold">
                                    {pkg.badge}
                                  </span>
                                )}
                              </div>
                              {pkg.subtitle && (
                                <p className="text-xs text-zinc-500 mt-0.5">
                                  {pkg.subtitle}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0 tabular-nums">
                            <p className="text-base font-extrabold text-[#F85606]">
                              {formatTaka(pkg.price)}
                            </p>
                            {pkg.compareAtPrice &&
                              pkg.compareAtPrice > pkg.price && (
                                <p className="text-xs text-zinc-400 line-through">
                                  {formatTaka(pkg.compareAtPrice)}
                                </p>
                              )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Two-Column Checkout Fields + Summary */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left: Customer Details, Delivery Zone & Payment */}
                  <div className="lg:col-span-7 space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-zinc-500" />
                          <span>{t.lpFullName}</span>
                        </label>
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder={t.lpFullNamePlaceholder}
                          required
                          className="w-full h-11 px-3.5 rounded-xl border border-zinc-300 bg-white text-sm text-zinc-900 focus:border-zinc-900 outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-zinc-500" />
                          <span>{t.lpMobileNumber}</span>
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={11}
                          value={mobile}
                          onChange={(e) =>
                            setMobile(e.target.value.replace(/[^\d]/g, ""))
                          }
                          placeholder={t.lpMobilePlaceholder}
                          required
                          className="w-full h-11 px-3.5 rounded-xl border border-zinc-300 bg-white text-sm font-mono text-zinc-900 focus:border-zinc-900 outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                        <span>{t.lpCompleteAddress}</span>
                      </label>
                      <textarea
                        rows={2}
                        value={fullAddress}
                        onChange={(e) => setFullAddress(e.target.value)}
                        placeholder={t.lpCompleteAddressPlaceholder}
                        required
                        className="w-full p-3.5 rounded-xl border border-zinc-300 bg-white text-sm text-zinc-900 focus:border-zinc-900 outline-none resize-none"
                      />
                    </div>

                    {/* Delivery Zone */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-zinc-500" />
                        <span>{t.deliveryZoneLabel}</span>
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <label
                          className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer transition-colors ${
                            deliveryZone.type === "inside_dhaka"
                              ? "border-zinc-900 bg-zinc-50"
                              : "border-zinc-200 hover:border-zinc-300"
                          }`}
                        >
                          <span className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-900">
                            <input
                              type="radio"
                              name="lpDeliveryZone"
                              checked={deliveryZone.type === "inside_dhaka"}
                              onChange={() =>
                                setDeliveryZone({ type: "inside_dhaka" })
                              }
                              className="w-4 h-4 accent-zinc-900"
                            />
                            <span>
                              {language === "bn" ? "ঢাকার ভেতরে" : "Inside Dhaka"}
                            </span>
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-[#F85606] tabular-nums">
                            {formatTaka(store.deliveryFees.insideDhaka)}
                          </span>
                        </label>

                        <label
                          className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer transition-colors ${
                            deliveryZone.type === "outside_dhaka"
                              ? "border-zinc-900 bg-zinc-50"
                              : "border-zinc-200 hover:border-zinc-300"
                          }`}
                        >
                          <span className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-900">
                            <input
                              type="radio"
                              name="lpDeliveryZone"
                              checked={deliveryZone.type === "outside_dhaka"}
                              onChange={() =>
                                setDeliveryZone({ type: "outside_dhaka" })
                              }
                              className="w-4 h-4 accent-zinc-900"
                            />
                            <span>
                              {language === "bn" ? "ঢাকার বাইরে" : "Outside Dhaka"}
                            </span>
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-[#F85606] tabular-nums">
                            {formatTaka(store.deliveryFees.outsideDhaka)}
                          </span>
                        </label>

                        {customAreas.map((area) => {
                          const active =
                            deliveryZone.type === "custom" &&
                            deliveryZone.areaId === area.id;
                          return (
                            <label
                              key={area.id}
                              className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer transition-colors ${
                                active
                                  ? "border-zinc-900 bg-zinc-50"
                                  : "border-zinc-200 hover:border-zinc-300"
                              }`}
                            >
                              <span className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-900 truncate">
                                <input
                                  type="radio"
                                  name="lpDeliveryZone"
                                  checked={active}
                                  onChange={() =>
                                    setDeliveryZone({
                                      type: "custom",
                                      areaId: area.id,
                                    })
                                  }
                                  className="w-4 h-4 accent-zinc-900 shrink-0"
                                />
                                <span className="truncate">{area.name}</span>
                              </span>
                              <span className="text-xs sm:text-sm font-bold text-[#F85606] tabular-nums shrink-0">
                                {formatTaka(area.charge)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Payment Method */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-zinc-800 block">
                        {t.paymentMethod}
                      </label>
                      <div className="space-y-2">
                        {(codEnabled || (!bkashEnabled && !nagadEnabled)) && (
                          <label
                            className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                              paymentMethod === "COD"
                                ? "border-zinc-900 bg-zinc-50"
                                : "border-zinc-200 hover:border-zinc-300"
                            }`}
                          >
                            <span className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-zinc-900">
                              <input
                                type="radio"
                                name="lpPaymentMethod"
                                checked={paymentMethod === "COD"}
                                onChange={() => setPaymentMethod("COD")}
                                className="w-4 h-4 accent-zinc-900"
                              />
                              <span>{t.cashOnDelivery}</span>
                            </span>
                          </label>
                        )}

                        {bkashEnabled && (
                          <label
                            className={`flex items-start justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                              paymentMethod === "bKash"
                                ? "border-zinc-900 bg-zinc-50"
                                : "border-zinc-200 hover:border-zinc-300"
                            }`}
                          >
                            <span className="flex items-start gap-2.5">
                              <input
                                type="radio"
                                name="lpPaymentMethod"
                                checked={paymentMethod === "bKash"}
                                onChange={() => setPaymentMethod("bKash")}
                                className="mt-0.5 w-4 h-4 accent-zinc-900"
                              />
                              <span>
                                <span className="block text-xs sm:text-sm font-bold text-zinc-900">
                                  {t.advanceBkash}
                                </span>
                                <span className="block text-xs text-zinc-500 mt-0.5">
                                  bKash:{" "}
                                  <span className="font-mono font-semibold text-zinc-800">
                                    {bkashNumber}
                                  </span>
                                </span>
                              </span>
                            </span>
                            {(store.paymentConfig?.advanceDiscount ??
                              store.advancePaymentDiscount) > 0 && (
                              <span className="text-xs font-bold text-emerald-700 tabular-nums shrink-0">
                                -{formatTaka(
                                  store.paymentConfig?.advanceDiscount ??
                                    store.advancePaymentDiscount
                                )}
                              </span>
                            )}
                          </label>
                        )}

                        {nagadEnabled && (
                          <label
                            className={`flex items-start justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                              paymentMethod === "Nagad"
                                ? "border-zinc-900 bg-zinc-50"
                                : "border-zinc-200 hover:border-zinc-300"
                            }`}
                          >
                            <span className="flex items-start gap-2.5">
                              <input
                                type="radio"
                                name="lpPaymentMethod"
                                checked={paymentMethod === "Nagad"}
                                onChange={() => setPaymentMethod("Nagad")}
                                className="mt-0.5 w-4 h-4 accent-zinc-900"
                              />
                              <span>
                                <span className="block text-xs sm:text-sm font-bold text-zinc-900">
                                  {t.advanceNagad}
                                </span>
                                <span className="block text-xs text-zinc-500 mt-0.5">
                                  Nagad:{" "}
                                  <span className="font-mono font-semibold text-zinc-800">
                                    {nagadNumber}
                                  </span>
                                </span>
                              </span>
                            </span>
                            {(store.paymentConfig?.advanceDiscount ??
                              store.advancePaymentDiscount) > 0 && (
                              <span className="text-xs font-bold text-emerald-700 tabular-nums shrink-0">
                                -{formatTaka(
                                  store.paymentConfig?.advanceDiscount ??
                                    store.advancePaymentDiscount
                                )}
                              </span>
                            )}
                          </label>
                        )}
                      </div>

                      {isAdvance && (
                        <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-zinc-200 grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-zinc-800 block">
                              {language === "bn"
                                ? "সেন্ডার মোবাইল নম্বর *"
                                : "Sender Mobile Number *"}
                            </label>
                            <input
                              type="tel"
                              inputMode="numeric"
                              maxLength={11}
                              value={senderPhone || mobile}
                              onChange={(e) =>
                                setSenderPhone(e.target.value.replace(/[^\d]/g, ""))
                              }
                              placeholder="017XXXXXXXX"
                              className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm font-mono text-zinc-900 outline-none"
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
                              className="w-full h-10 px-3 rounded-lg border border-zinc-300 bg-white text-sm font-mono uppercase text-zinc-900 outline-none"
                              required
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Order Summary & Submit */}
                  <div className="lg:col-span-5 bg-[#FAF9F7] rounded-xl border border-zinc-200/90 p-4 sm:p-5 space-y-4">
                    <h3 className="font-display text-base font-extrabold text-zinc-950">
                      {t.orderSummary}
                    </h3>

                    <div className="flex items-center gap-3 pb-3 border-b border-zinc-200">
                      <div className="w-12 h-12 rounded-lg overflow-hidden bg-white border border-zinc-200 shrink-0">
                        <ProductVisual
                          src={heroImage}
                          alt={selectedPackage?.title || displayHeadline}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-bold text-zinc-900 line-clamp-2">
                          {selectedPackage?.title || displayHeadline}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {t.quantity}: {quantity}
                        </p>
                      </div>
                    </div>

                    <PromoCodeBox
                      storeId={(landingPage.store_id || store.id || "").trim()}
                      subtotal={subtotal}
                      appliedPromo={appliedPromo}
                      promoDiscount={promoDiscount}
                      language={language}
                      onChangePromo={setAppliedPromo}
                    />

                    <div className="space-y-2 text-sm pt-2 border-t border-zinc-200/80">
                      <div className="flex justify-between text-zinc-600">
                        <span>{t.subtotal}</span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {formatTaka(subtotal)}
                        </span>
                      </div>
                      <div className="flex justify-between text-zinc-600">
                        <span>
                          {t.deliveryCharge} ({deliveryZoneName})
                        </span>
                        <span className="font-semibold text-zinc-900 tabular-nums">
                          {formatTaka(deliveryCharge)}
                        </span>
                      </div>
                      {appliedPromo && promoDiscount > 0 && (
                        <div className="flex justify-between text-emerald-700 font-medium">
                          <span>{t.promoCouponDiscount(appliedPromo.code)}</span>
                          <span className="tabular-nums">
                            -{formatTaka(promoDiscount)}
                          </span>
                        </div>
                      )}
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
                        <span className="text-[#F85606] tabular-nums">
                          {formatTaka(grandTotal)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      style={{ backgroundColor: accentColor, color: accentFg }}
                      className="w-full h-13 rounded-xl font-extrabold text-base shadow-sm hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t.lpSubmittingOrder}</span>
                        </>
                      ) : (
                        <span>
                          {t.lpConfirmOrderBtn} · {formatTaka(grandTotal)}
                        </span>
                      )}
                    </button>

                    <p className="text-[11px] text-center text-zinc-500 flex items-center justify-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>
                        {language === "bn"
                          ? "১২ ঘণ্টার ফ্রি ক্যানসেল সুবিধা সহ নিরাপদ অর্ডার"
                          : "12-hour free cancellation window included"}
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            </form>
          )}
        </section>
      </main>

      {/* Quiet Minimal Footer */}
      <footer className="bg-white border-t border-zinc-200/80 py-5 px-4 text-center text-xs text-zinc-500">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-semibold text-zinc-800">{store.name}</span>
          <button
            type="button"
            onClick={onBackToStore}
            className="hover:text-zinc-900 underline underline-offset-4 cursor-pointer"
          >
            {t.lpBackToStore}
          </button>
        </div>
      </footer>

      <ReviewMediaLightbox
        items={lightboxItems}
        currentIndex={lightboxIndex}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />
    </div>
  );
}
