import React, { useEffect } from "react";
import {
  X,
  FileText,
  Shield,
  RotateCcw,
  Truck,
  Wallet,
} from "lucide-react";
import { StoreInfo, StorePolicyKey } from "../types/store";
import { formatTaka } from "../utils/formatters";
import { AppLanguage, getTranslations } from "../utils/i18n";

interface PolicyModalProps {
  isOpen: boolean;
  policyKey: StorePolicyKey | null;
  store: StoreInfo;
  language: AppLanguage;
  onClose: () => void;
}

interface PolicySection {
  heading: string;
  body: string;
}

function buildDynamicPolicySections(
  policyKey: StorePolicyKey,
  store: StoreInfo,
  language: AppLanguage
): PolicySection[] {
  const storeName =
    store.name?.trim() || (language === "bn" ? "আমাদের স্টোর" : "Our Store");
  const insideFee = formatTaka(store.deliveryFees.insideDhaka);
  const outsideFee = formatTaka(store.deliveryFees.outsideDhaka);
  const insideTime = store.deliveryTimeInside?.trim();
  const outsideTime = store.deliveryTimeOutside?.trim();
  const customAreas = store.customDeliveryAreas || [];

  const contactLines = [
    store.supportEmail ? `Email: ${store.supportEmail}` : null,
    store.whatsappNumber || store.supportPhone
      ? `WhatsApp / Phone: ${store.whatsappNumber || store.supportPhone}`
      : null,
    store.address ? `Address: ${store.address}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  if (language === "bn") {
    switch (policyKey) {
      case "terms":
        return [
          {
            heading: "১. সাধারণ শর্তাবলী",
            body: `${storeName} থেকে অর্ডার করার মাধ্যমে আপনি ${storeName}-এর ক্রয়, মূল্য এবং ডেলিভারি সংক্রান্ত শর্তাবলীতে সম্মতি প্রদান করছেন। পণ্যের প্রাপ্যতা ও স্টক অনুযায়ী অর্ডার প্রক্রিয়াকরণ করা হয়।`,
          },
          {
            heading: "২. অর্ডার কনফার্মেশন ও ১২ ঘণ্টা উইন্ডো",
            body: `অর্ডার প্লেস করার পর ১২ ঘণ্টা পর্যন্ত অর্ডারটি পেন্ডিং অবস্থায় থাকে—এই সময়ের মধ্যে আপনি "আমার অর্ডার" থেকে নিজেই অর্ডার বাতিল করতে পারবেন। ১২ ঘণ্টা অতিক্রম হলে অর্ডারটি স্বয়ংক্রিয়ভাবে কনফার্ম হয়ে প্যাকিংয়ের জন্য প্রেরিত হয়।`,
          },
          {
            heading: "৩. মূল্য ও পেমেন্ট",
            body: `${storeName}-এ সকল পণ্যের মূল্য বাংলাদেশী টাকায় (৳) প্রদর্শিত হয়। আপনি ক্যাশ অন ডেলিভারি (COD) অথবা বিকাশ / নগদ অগ্রিম পেমেন্টের মাধ্যমে মূল্য পরিশোধ করতে পারবেন।`,
          },
          {
            heading: "৪. এআই অ্যাসিস্ট্যান্ট ও ডেটা সুরক্ষা",
            body: `ঐচ্ছিক এআই ভয়েস বা টেক্সট শপিং অ্যাসিস্ট্যান্ট শুধুমাত্র আপনার বর্তমান সেশন/অ্যাকাউন্টের অনুরোধ প্রক্রিয়া করে। আপনার ব্যক্তিগত তথ্য কোনোভাবেই অন্য ব্যবহারকারী বা অন্য স্টোরের সাথে শেয়ার করা হয় না। অ্যাসিস্ট্যান্ট চ্যাট ডাটাবেজে সংরক্ষণ না করে কেবল সেশন-ভিত্তিক রাখা হয় এবং কোনো অর্ডার বা গুরুত্বপূর্ণ কাজের আগে আপনার স্পষ্ট সম্মতি (Confirm / Cancel) নেওয়া হয়।`,
          },
          {
            heading: "৫. যোগাযোগ",
            body:
              contactLines ||
              `${storeName}-এর কাস্টমার সাপোর্ট চ্যানেলের মাধ্যমে যোগাযোগ করুন।`,
          },
        ];

      case "privacy":
        return [
          {
            heading: "১. সংগৃহীত তথ্য",
            body: `${storeName} শুধুমাত্র আপনার অর্ডার সম্পন্ন ও ডেলিভারি নিশ্চিত করার জন্য আপনার নাম, মোবাইল নম্বর, ডেলিভারি ঠিকানা এবং ঐচ্ছিক ইমেইল তথ্য সংগ্রহ করে।`,
          },
          {
            heading: "২. তথ্যের ব্যবহার ও সুরক্ষা",
            body: `আপনার ব্যক্তিগত তথ্য কুরিয়ার ডেলিভারি, অর্ডার স্ট্যাটাস আপডেট এবং কাস্টমার সাপোর্টের কাজে ব্যবহৃত হয়। কোনো তৃতীয় পক্ষের কাছে আপনার ব্যক্তিগত তথ্য বিক্রয় বা অপ্রয়োজনে শেয়ার করা হয় না।`,
          },
          {
            heading: "৩. ক্রেতা রিভিউ ও মিডিয়া",
            body: `পণ্য গ্রহণের পর আপনি যে রিভিউ, ছবি বা ভিডিও শেয়ার করেন তা ${storeName}-এর অন্যান্য ক্রেতাদের সহায়তার জন্য পণ্যের পেজে প্রদর্শিত হয়।`,
          },
          {
            heading: "৪. এআই অ্যাসিস্ট্যান্ট ও ডেটা বিচ্ছিন্নতা (Data Isolation)",
            body: `এআই ভয়েস ও টেক্সট সহায়তা সম্পূর্ণ ঐচ্ছিক। এটি কেবল সক্রিয় ব্যবহারকারীর বর্তমান সেশন ও নির্দিষ্ট স্টোরের মধ্যেই সীমাবদ্ধ থাকে—অন্য ক্রেতা বা স্টোরের সাথে কোনো ব্যক্তিগত রেকর্ড শেয়ার করা হয় না। অ্যাসিস্ট্যান্ট চ্যাটের ইতিহাস ডাটাবেজে স্থায়ীভাবে সংরক্ষণ করা হয় না এবং অর্ডার প্লেস বা যেকোনো অ্যাকশনের আগে আপনার স্পষ্ট অনুমতি (Confirm / Cancel) নেওয়া হয়।`,
          },
          {
            heading: "৫. গোপনীয়তা সংক্রান্ত যোগাযোগ",
            body:
              contactLines ||
              `আপনার তথ্য সংশোধন বা গোপনীয়তা সংক্রান্ত প্রশ্নের জন্য ${storeName} সাপোর্টে যোগাযোগ করুন।`,
          },
        ];

      case "shipping": {
        const areaLines =
          customAreas.length > 0
            ? customAreas
                .map((a) => `${a.name}: ${formatTaka(a.charge)}`)
                .join(" · ")
            : "";
        return [
          {
            heading: "১. স্ট্যান্ডার্ড ডেলিভারি চার্জ",
            body: `${storeName}-এ ঢাকার ভেতরে ডেলিভারি চার্জ ${insideFee} এবং ঢাকার বাইরে ডেলিভারি চার্জ ${outsideFee}।`,
          },
          ...(areaLines
            ? [
                {
                  heading: "২. নির্ধারিত এলাকা অনুযায়ী ডেলিভারি চার্জ",
                  body: `${storeName}-এর কাস্টম ডেলিভারি জোন চার্জ: ${areaLines}। চেকআউট পেজে আপনি আপনার এলাকা নির্বাচন করতে পারবেন।`,
                },
              ]
            : []),
          {
            heading:
              areaLines.length > 0
                ? "৩. আনুমানিক ডেলিভারি সময়সীমা"
                : "২. আনুমানিক ডেলিভারি সময়সীমা",
            body:
              insideTime || outsideTime
                ? `${
                    insideTime ? `ঢাকার ভেতরে: ${insideTime}` : ""
                  }${insideTime && outsideTime ? " · " : ""}${
                    outsideTime ? `ঢাকার বাইরে: ${outsideTime}` : ""
                  }`
                : `${storeName} অর্ডার কনফার্ম হওয়ার পর দ্রুততম সময়ে ডেলিভারি সম্পন্ন করে।`,
          },
          {
            heading:
              areaLines.length > 0 ? "৪. ডেলিভারি সহায়তা" : "৩. ডেলিভারি সহায়তা",
            body:
              contactLines ||
              `ডেলিভারি সংক্রান্ত যেকোনো প্রশ্নে ${storeName} সাপোর্ট টিমের সাথে যোগাযোগ করুন।`,
          },
        ];
      }

      case "return":
        return [
          {
            heading: `${storeName} রিটার্ন নীতিমালা`,
            body:
              !store.returnPolicyEnabled || !store.customReturnPolicy?.trim()
                ? `${storeName}-এর কাস্টম রিটার্ন নীতিমালা বিক্রেতার নির্ধারিত শর্ত অনুযায়ী প্রযোজ্য। বিস্তারিত জানতে ${storeName} কাস্টমার সাপোর্টে যোগাযোগ করুন।`
                : store.customReturnPolicy.trim(),
          },
        ];

      case "refund":
        return [
          {
            heading: `${storeName} রিফান্ড নীতিমালা`,
            body:
              !store.customRefundPolicy?.trim()
                ? `${storeName}-এর কাস্টম রিফান্ড নীতিমালা বিক্রেতার নির্ধারিত শর্ত অনুযায়ী প্রযোজ্য। বিস্তারিত জানতে ${storeName} কাস্টমার সাপোর্টে যোগাযোগ করুন।`
                : store.customRefundPolicy.trim(),
          },
        ];
    }
  }

  switch (policyKey) {
    case "terms":
      return [
        {
          heading: "1. Acceptance of Terms",
          body: `By browsing or placing an order with ${storeName}, you agree to ${storeName}'s Terms & Conditions governing product availability, pricing, order processing, and delivery.`,
        },
        {
          heading: "2. 12-Hour Order Window & Auto-Confirmation",
          body: `Every new order remains in a 12-hour Pending Window during which you may self-cancel free of charge from My Orders. After 12 hours, the order auto-confirms for packing and dispatch.`,
        },
        {
          heading: "3. Pricing & Payments",
          body: `All prices are listed in Bangladeshi Taka (৳). ${storeName} accepts Cash on Delivery (COD) as well as advance payment via bKash or Nagad where available.`,
        },
        {
          heading: "4. AI Assistant & Data Isolation",
          body: `The optional AI voice and text shopping assistant processes only your active request within your isolated account and browser session. It does not share personal records across users or stores, keeps assistant chat session-only to minimize database retention, and always asks for your explicit confirmation (Confirm / Cancel) before placing any order or taking action.`,
        },
        {
          heading: "5. Store Contact Information",
          body:
            contactLines ||
            `For order inquiries, please reach out through ${storeName}'s customer support channels.`,
        },
      ];

    case "privacy":
      return [
        {
          heading: "1. Information We Collect",
          body: `${storeName} collects only the details required to fulfill your order—such as your full name, mobile number, delivery address, and optional email address.`,
        },
        {
          heading: "2. How Your Data Is Used",
          body: `Your details are used strictly to process orders, coordinate courier delivery, send order status notifications, and assist with customer care. ${storeName} never sells your personal information to third parties.`,
        },
        {
          heading: "3. Verified Reviews & Media",
          body: `Product ratings, written comments, photos, and videos you submit on delivered orders are displayed on ${storeName} product pages to help fellow shoppers make informed decisions.`,
        },
        {
          heading: "4. AI Assistant & Data Isolation",
          body: `Optional AI voice/text assistance processes only the active user's request within their isolated account and session. Personal records are never shared across users or stores. Assistant conversations are kept session-only to minimize database chat retention, and explicit confirmation (Confirm / Cancel) is always required before placing orders or performing actions.`,
        },
        {
          heading: "5. Privacy Inquiries",
          body:
            contactLines ||
            `If you wish to update your account information or have privacy questions, please contact ${storeName} support.`,
        },
      ];

    case "shipping": {
      const areaLines =
        customAreas.length > 0
          ? customAreas
              .map((a) => `${a.name}: ${formatTaka(a.charge)}`)
              .join(" · ")
          : "";
      return [
        {
          heading: "1. Standard Delivery Charges",
          body: `${storeName} offers delivery with standard charges of ${insideFee} Inside Dhaka and ${outsideFee} Outside Dhaka.`,
        },
        ...(areaLines
          ? [
              {
                heading: "2. Custom Delivery Area Rates",
                body: `${storeName} offers specific area delivery charges: ${areaLines}. You can choose your specific delivery area during checkout.`,
              },
            ]
          : []),
        {
          heading:
            areaLines.length > 0
              ? "3. Estimated Delivery Time"
              : "2. Estimated Delivery Time",
          body:
            insideTime || outsideTime
              ? `${insideTime ? `Inside Dhaka: ${insideTime}` : ""}${
                  insideTime && outsideTime ? " · " : ""
                }${outsideTime ? `Outside Dhaka: ${outsideTime}` : ""}`
              : `${storeName} dispatches confirmed orders promptly as per courier schedule.`,
        },
        {
          heading:
            areaLines.length > 0
              ? "4. Shipping Support"
              : "3. Shipping Support",
          body:
            contactLines ||
            `For delivery updates, please contact ${storeName} customer support.`,
        },
      ];
    }

    case "return":
      return [
        {
          heading: `${storeName} Return Policy`,
          body:
            !store.returnPolicyEnabled || !store.customReturnPolicy?.trim()
              ? `Custom return terms apply per ${storeName}'s seller policy. Please contact ${storeName} customer support for return eligibility details.`
              : store.customReturnPolicy.trim(),
        },
      ];

    case "refund":
      return [
        {
          heading: `${storeName} Refund Policy`,
          body:
            !store.customRefundPolicy?.trim()
              ? `Custom refund terms apply per ${storeName}'s seller policy. Please contact ${storeName} customer support for refund details.`
              : store.customRefundPolicy.trim(),
        },
      ];
  }
}

export default function PolicyModal({
  isOpen,
  policyKey,
  store,
  language,
  onClose,
}: PolicyModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !policyKey) return null;

  const t = getTranslations(language);

  const metaMap: Record<
    StorePolicyKey,
    { title: string; icon: React.FC<{ className?: string }> }
  > = {
    terms: { title: t.termsAndConditions, icon: FileText },
    privacy: { title: t.privacyPolicy, icon: Shield },
    shipping: { title: t.shippingDeliveryPolicy, icon: Truck },
    return: { title: t.returnPolicy, icon: RotateCcw },
    refund: { title: t.refundPolicy, icon: Wallet },
  };

  const { title, icon: Icon } = metaMap[policyKey];

  // For Return & Refund policies: render ONLY seller's custom written text (or clean seller-policy notice)
  const isSellerWrittenOnly = policyKey === "return" || policyKey === "refund";
  const sellerWrittenText =
    policyKey === "return"
      ? store.returnPolicyEnabled
        ? store.customReturnPolicy?.trim()
        : undefined
      : policyKey === "refund"
      ? store.customRefundPolicy?.trim()
      : store.storePolicies?.[policyKey]?.trim();

  const sections = buildDynamicPolicySections(policyKey, store, language);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative w-full max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-zinc-200 shadow-2xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-zinc-950 truncate">
                {title}
              </h2>
              {store.name && (
                <p className="text-[11px] text-zinc-500 truncate">{store.name}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-8 h-8 rounded-lg hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {sellerWrittenText && !isSellerWrittenOnly ? (
            <>
              <div className="text-xs sm:text-sm text-zinc-700 leading-relaxed whitespace-pre-line break-words">
                {sellerWrittenText}
              </div>
              {policyKey === "shipping" &&
                (store.customDeliveryAreas.length > 0 ||
                  store.deliveryTimeInside ||
                  store.deliveryTimeOutside) && (
                  <div className="pt-3 border-t border-zinc-200 space-y-2.5">
                    {sections.map((section) => (
                      <section key={section.heading} className="space-y-1">
                        <h3 className="text-xs sm:text-sm font-bold text-zinc-900">
                          {section.heading}
                        </h3>
                        <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed break-words">
                          {section.body}
                        </p>
                      </section>
                    ))}
                  </div>
                )}
              {(policyKey === "terms" || policyKey === "privacy") && (
                <section className="pt-3 border-t border-zinc-200 space-y-1">
                  <h3 className="text-xs sm:text-sm font-bold text-zinc-900">
                    {language === "bn"
                      ? "এআই অ্যাসিস্ট্যান্ট ও ডেটা বিচ্ছিন্নতা (AI Assistant & Data Isolation)"
                      : "AI Assistant & Data Isolation"}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed break-words">
                    {language === "bn"
                      ? "ঐচ্ছিক এআই ভয়েস/টেক্সট সহায়তা শুধুমাত্র আপনার বর্তমান বিচ্ছিন্ন অ্যাকাউন্ট ও সেশনের অনুরোধ প্রক্রিয়া করে। কোনো ব্যক্তিগত তথ্য অন্য ব্যবহারকারী বা অন্য স্টোরের সাথে শেয়ার করা হয় না। ডাটাবেজে চ্যাট সংরক্ষণ ন্যূনতম (সেশন-ভিত্তিক) রাখা হয় এবং কোনো অর্ডার বা অ্যাকশনের আগে স্পষ্ট সম্মতি (Confirm / Cancel) নেওয়া হয়।"
                      : "Optional AI voice/text assistance processes only the active user's request within their isolated account and session, does not share personal records across users or stores, minimizes database chat retention (session-only), and always requests explicit confirmation (Confirm / Cancel) before placing orders or performing actions."}
                  </p>
                </section>
              )}
            </>
          ) : isSellerWrittenOnly && sellerWrittenText ? (
            <div className="text-xs sm:text-sm text-zinc-700 leading-relaxed whitespace-pre-line break-words">
              {sellerWrittenText}
            </div>
          ) : (
            sections.map((section) => (
              <section key={section.heading} className="space-y-1">
                <h3 className="text-xs sm:text-sm font-bold text-zinc-900">
                  {section.heading}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed whitespace-pre-line break-words">
                  {section.body}
                </p>
              </section>
            ))
          )}
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-zinc-200 bg-[#fafafa] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs sm:text-sm font-semibold transition-colors"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
