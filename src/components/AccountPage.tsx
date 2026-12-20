import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  ArrowLeft,
  Settings,
  Package,
  Clock,
  Truck,
  Star,
  RotateCcw,
  XCircle,
  AlertTriangle,
  ChevronRight,
  Heart,
  User,
  LogIn,
  X,
  Camera,
  Trash2,
  Check,
  CheckSquare,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  MapPin,
  ShoppingBag,
  MessageSquarePlus,
  Store,
  Loader2,
  Pencil,
  ImagePlus,
  Play,
  CheckCircle2,
  Wallet,
  Ban,
  Info,
} from "lucide-react";
import {
  CustomerReviewRecord,
  CustomerUser,
  Order,
  OrderStatus,
  Product,
  ReturnRequestRecord,
  ReturnRequestType,
} from "../types/store";
import { formatTaka, normalizeBDPhone } from "../utils/formatters";
import {
  createReturnRequestInSupabase,
  deleteStorageFilesByUrls,
  getComplementaryColor,
  getProductImageUrl,
  isVideoMediaUrl,
  updateReturnRequestInSupabase,
  uploadAvatarImageToSupabase,
  uploadReturnProofImageToSupabase,
  uploadReviewMediaToSupabase,
} from "../lib/supabase";
import { AppLanguage, getTranslations } from "../utils/i18n";
import { useLongPress, NO_CALLOUT_WRAPPER_STYLE } from "../hooks/useLongPress";
import { useModalHistoryLayer } from "../lib/navigationStack";
import ProductVisual from "./ProductVisual";
import ReviewMediaLightbox, { LightboxMediaItem } from "./ReviewMediaLightbox";
import WhiteSelectSheet, { WhiteSelectOption } from "./WhiteSelectSheet";

export type OrderBucketFilter =
  | "all"
  | "pending_12h"
  | "to_ship"
  | "to_receive"
  | "to_review"
  | "returns_cancellations";

export interface SubmitOrderReviewPayload {
  orderId: string;
  productId: string;
  productName: string;
  productImage: string;
  rating: number;
  comment: string;
  mediaUrls: string[];
}

export interface UpdateOrderReviewPayload {
  reviewId: string;
  rating: number;
  comment: string;
  mediaUrls: string[];
}

interface AccountPageProps {
  storeId: string;
  storeName: string;
  primaryColor?: string;
  currentUser: CustomerUser | null;
  avatarUrl: string | null;
  language: AppLanguage;
  orders: Order[];
  isLoadingOrders?: boolean;
  ordersError?: string | null;
  onRefreshOrders?: () => void;
  allProducts: Product[];
  customerReviews?: CustomerReviewRecord[];
  recentlyViewedProducts: Product[];
  wishlistProducts: Product[];
  initialOrderFilter?: OrderBucketFilter | null;
  expandedOrderId?: string | null;
  onToggleExpandOrder?: (orderId: string | null) => void;
  onReorderOrder?: (order: Order) => void;
  onSubmitReview?: (
    payload: SubmitOrderReviewPayload
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onUpdateReview?: (
    payload: UpdateOrderReviewPayload
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onDeleteReview?: (
    review: CustomerReviewRecord
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onUpdateAvatar: (dataUrl: string) => void;
  onCancelOrder: (orderId: string) => void;
  onDeleteEligibleOrders: (orderIds: string[]) => void;
  onOpenSettings: () => void;
  onOpenAuth: (tab?: "login" | "register") => void;
  onOpenProduct: (product: Product) => void;
  onOpenRecentlyViewed: () => void;
  onOrdersFilterChange?: (filter: OrderBucketFilter | null) => void;
  onBack?: () => void;
  onBackOrders?: () => void;
  onRemoveWishlist: (productId: string) => void;
  onFindSimilar: (product: Product) => void;
  onBackHome: () => void;
  returnPolicyEnabled?: boolean;
  customReturnPolicy?: string;
  customRefundPolicy?: string;
  submittedReturnOrderCodes?: Set<string>;
  returnRequests?: ReturnRequestRecord[];
  onReturnSubmitted?: (
    request: ReturnRequestRecord,
    isUpdate?: boolean
  ) => void;
  onDeleteReturnRequest?: (
    request: ReturnRequestRecord
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
}

const TRACKING_STEPS: {
  status: OrderStatus;
  shortLabel: string;
  shortLabelBn: string;
}[] = [
  {
    status: "Pending (12h Window)",
    shortLabel: "Pending (12h)",
    shortLabelBn: "পেন্ডিং (১২ঘ)",
  },
  { status: "Confirmed", shortLabel: "Confirmed", shortLabelBn: "কনফার্মড" },
  { status: "Packed", shortLabel: "Packed", shortLabelBn: "প্যাকড" },
  { status: "Shipped", shortLabel: "Shipped", shortLabelBn: "শিপড" },
  { status: "Delivered", shortLabel: "Delivered", shortLabelBn: "ডেলিভারড" },
];

function getStepIndex(status: OrderStatus): number {
  const idx = TRACKING_STEPS.findIndex((s) => s.status === status);
  return idx === -1 ? 0 : idx;
}

function formatRemainingCountdown(ms: number): string {
  if (ms <= 0) return "00h 00m 00s";
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${hours.toString().padStart(2, "0")}h ${mins
    .toString()
    .padStart(2, "0")}m ${secs.toString().padStart(2, "0")}s`;
}

function isOrderDeletable(status: OrderStatus): boolean {
  return (
    status === "Delivered" ||
    status === "Cancelled" ||
    status === "Returned"
  );
}

function normalizeReturnRequestType(raw?: string): ReturnRequestType {
  const clean = (raw || "").trim().toLowerCase();
  if (
    clean === "return & refund" ||
    clean === "return_and_refund" ||
    clean === "return_refund" ||
    clean === "both"
  ) {
    return "Return & Refund";
  }
  if (clean === "refund") {
    return "Refund";
  }
  return "Return";
}

type CanonicalReturnStatus =
  | "pending"
  | "need_info"
  | "approved"
  | "refunded"
  | "not_eligible"
  | "rejected";

function normalizeReturnStatusKey(raw?: string): CanonicalReturnStatus {
  const clean = (raw || "pending")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "_");
  if (clean === "need_info" || clean === "needinfo" || clean === "info_needed") {
    return "need_info";
  }
  if (clean === "approved" || clean === "approve") {
    return "approved";
  }
  if (clean === "refunded" || clean === "refund_completed") {
    return "refunded";
  }
  if (
    clean === "not_eligible" ||
    clean === "noteligible" ||
    clean === "ineligible"
  ) {
    return "not_eligible";
  }
  if (clean === "rejected" || clean === "declined" || clean === "denied") {
    return "rejected";
  }
  return "pending";
}

function matchesOrderBucket(
  order: Order,
  bucket: OrderBucketFilter,
  returnRequest?: ReturnRequestRecord | null,
  returnPolicyEnabled = true
): boolean {
  switch (bucket) {
    case "pending_12h":
      return order.status === "Pending (12h Window)";
    case "to_ship":
      return order.status === "Confirmed" || order.status === "Packed";
    case "to_receive":
      return order.status === "Shipped";
    case "to_review":
      return order.status === "Delivered";
    case "returns_cancellations":
      return (
        order.status === "Cancelled" ||
        (returnPolicyEnabled &&
          (order.status === "Returned" || Boolean(returnRequest)))
      );
    case "all":
    default:
      return true;
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}

function RecentlyViewedCard({
  product,
  discountPct,
  outOfStockText,
  onOpenProduct,
  onFindSimilar,
}: {
  product: Product;
  discountPct: number;
  outOfStockText: string;
  onOpenProduct: (p: Product) => void;
  onFindSimilar: (p: Product) => void;
}) {
  const { handlers, consumeLongPress } = useLongPress({
    delay: 550,
    onLongPress: () => onFindSimilar(product),
  });

  return (
    <div
      role="button"
      tabIndex={0}
      {...handlers}
      onClick={() => {
        if (consumeLongPress()) return;
        onOpenProduct(product);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenProduct(product);
        }
      }}
      style={NO_CALLOUT_WRAPPER_STYLE}
      className="w-[132px] sm:w-[156px] shrink-0 rounded-lg border border-zinc-200/80 hover:border-brand bg-white overflow-hidden flex flex-col text-left transition-colors group select-none touch-manipulation cursor-pointer"
    >
      <div className="relative aspect-square w-full bg-zinc-100 overflow-hidden">
        <ProductVisual
          src={getProductImageUrl(product)}
          alt={product.name}
          className="group-hover:scale-105 transition-transform duration-150"
        />
        {product.stock === 0 ? (
          <span className="absolute top-1.5 left-1.5 bg-zinc-900/85 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
            {outOfStockText}
          </span>
        ) : discountPct > 0 ? (
          <span className="absolute top-1.5 left-1.5 bg-[#E11D48] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full tabular-nums">
            -{discountPct}%
          </span>
        ) : null}
      </div>

      <div className="p-2 space-y-1">
        <p className="text-xs font-medium text-zinc-900 group-hover:text-brand transition-colors line-clamp-2 leading-snug min-h-[2rem]">
          {product.name}
        </p>
        <div className="flex items-baseline gap-1.5">
          <span className="text-sm font-extrabold text-[#F85606] tabular-nums">
            {formatTaka(product.selling_price)}
          </span>
          {product.compare_at_price > product.selling_price && (
            <span className="text-[10px] text-zinc-400 line-through tabular-nums">
              {formatTaka(product.compare_at_price)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function OrderHistoryCard({
  storeId,
  order,
  nowMs,
  language,
  selectMode,
  selected,
  isExpanded,
  productMap,
  productByNameMap,
  customerReviews,
  onToggleExpand,
  onToggleSelect,
  onLongPressDeletable,
  onOpenProduct,
  onRequestCancel,
  returnPolicyEnabled,
  hasReturnRequested,
  returnRequest,
  onRequestReturn,
  onRequestDeleteReturnRequest,
  onReorderOrder,
  onSubmitReview,
  onUpdateReview,
  onRequestDeleteReview,
  onOpenReviewLightbox,
}: {
  storeId: string;
  order: Order;
  nowMs: number;
  language: AppLanguage;
  selectMode: boolean;
  selected: boolean;
  isExpanded: boolean;
  productMap: Map<string, Product>;
  productByNameMap: Map<string, Product>;
  customerReviews: CustomerReviewRecord[];
  onToggleExpand: () => void;
  onToggleSelect: () => void;
  onLongPressDeletable: () => void;
  onOpenProduct: (product: Product) => void;
  onRequestCancel: (order: Order) => void;
  returnPolicyEnabled?: boolean;
  hasReturnRequested?: boolean;
  returnRequest?: ReturnRequestRecord | null;
  onRequestReturn?: (order: Order, existingRequest?: ReturnRequestRecord | null) => void;
  onRequestDeleteReturnRequest?: (request: ReturnRequestRecord) => void;
  onReorderOrder?: (order: Order) => void;
  onSubmitReview?: (
    payload: SubmitOrderReviewPayload
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onUpdateReview?: (
    payload: UpdateOrderReviewPayload
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onRequestDeleteReview?: (review: CustomerReviewRecord) => void;
  onOpenReviewLightbox?: (items: LightboxMediaItem[], index: number) => void;
}) {
  const t = getTranslations(language);
  const isDeletable = isOrderDeletable(order.status);
  const isPending = order.status === "Pending (12h Window)";
  const isDelivered = order.status === "Delivered";
  const isCancelled = order.status === "Cancelled";
  const isReturned = order.status === "Returned";
  const createdMs = new Date(order.created_at).getTime();
  const pendingEndMs = Number.isNaN(createdMs)
    ? nowMs
    : createdMs + 12 * 60 * 60 * 1000;
  const remainingMs = Math.max(0, pendingEndMs - nowMs);
  const activeStepIdx = getStepIndex(order.status);

  // Per-item inline review state when order is Delivered (empty stars 0 by default + media + edit mode)
  const [openReviewKey, setOpenReviewKey] = useState<string | null>(null);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(0);
  const [reviewComment, setReviewComment] = useState<string>("");
  const [reviewMediaUrls, setReviewMediaUrls] = useState<string[]>([]);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);

  // Only Delivered, Cancelled, or Returned orders respond to 450ms long-press to enter Select Mode
  const { handlers, consumeLongPress } = useLongPress({
    delay: 450,
    onLongPress: () => {
      if (isDeletable) {
        onLongPressDeletable();
      }
    },
  });

  const primaryItem = order.items[0];
  const primaryMatchedProduct = primaryItem
    ? (primaryItem.product_id
        ? productMap.get(primaryItem.product_id)
        : undefined) ||
      productByNameMap.get(primaryItem.name.trim().toLowerCase())
    : undefined;
  const primaryThumb =
    (primaryItem?.image && primaryItem.image.trim()) ||
    getProductImageUrl(primaryMatchedProduct);
  const extraItemsCount = Math.max(0, order.items.length - 1);

  const formattedDate = new Date(order.created_at).toLocaleDateString(
    language === "bn" ? "bn-BD" : "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );

  const statusTone = isPending
    ? "bg-amber-50 text-amber-800 border-amber-200"
    : isCancelled
    ? "bg-rose-50 text-rose-700 border-rose-200"
    : isReturned
    ? "bg-zinc-100 text-zinc-700 border-zinc-300"
    : "bg-emerald-50 text-emerald-700 border-emerald-200";

  const findExistingReview = (
    productId: string,
    productName: string
  ): CustomerReviewRecord | undefined => {
    const orderKey = (order.order_code || order.order_id).trim();
    return customerReviews.find((rev) => {
      const sameOrder =
        !rev.order_id ||
        rev.order_id === orderKey ||
        rev.order_id === order.order_id;
      const sameProduct =
        (productId && rev.product_id === productId) ||
        rev.product_name.trim().toLowerCase() === productName.trim().toLowerCase();
      return sameOrder && sameProduct;
    });
  };

  const handleRowClick = () => {
    if (isDeletable && consumeLongPress()) return;
    if (selectMode) {
      if (isDeletable) onToggleSelect();
      return;
    }
    onToggleExpand();
  };

  const returnStatusKey = returnRequest
    ? normalizeReturnStatusKey(returnRequest.status)
    : null;
  const isNeedInfoReturn = Boolean(
    returnPolicyEnabled && returnStatusKey === "need_info"
  );
  const canCancelReturnRequest = Boolean(
    returnPolicyEnabled &&
      returnRequest &&
      (returnStatusKey === "pending" || returnStatusKey === "need_info") &&
      onRequestDeleteReturnRequest
  );

  const returnStatusMeta = (() => {
    if (!returnStatusKey) return null;
    switch (returnStatusKey) {
      case "need_info":
        return {
          label: t.returnStatusNeedInfo,
          badgeClass: "bg-amber-100 border-amber-300 text-amber-900",
          Icon: AlertTriangle,
        };
      case "approved":
        return {
          label: t.returnStatusApproved,
          badgeClass: "bg-sky-50 border-sky-200 text-sky-800",
          Icon: CheckCircle2,
        };
      case "refunded":
        return {
          label: t.returnStatusRefunded,
          badgeClass: "bg-emerald-50 border-emerald-200 text-emerald-800",
          Icon: Wallet,
        };
      case "not_eligible":
        return {
          label: t.returnStatusNotEligible,
          badgeClass: "bg-zinc-100 border-zinc-300 text-zinc-700",
          Icon: Ban,
        };
      case "rejected":
        return {
          label: t.returnStatusRejected,
          badgeClass: "bg-rose-50 border-rose-200 text-rose-800",
          Icon: XCircle,
        };
      case "pending":
      default:
        return {
          label: t.returnStatusPending,
          badgeClass: "bg-amber-50 border-amber-200 text-amber-800",
          Icon: Clock,
        };
    }
  })();

  const formattedReturnType = returnRequest
    ? (() => {
        const kind = normalizeReturnRequestType(returnRequest.request_type);
        if (kind === "Refund") return t.returnTypeRefund;
        if (kind === "Return & Refund") return t.returnTypeBoth;
        return t.returnTypeReturn;
      })()
    : null;

  return (
    <article
      {...(isDeletable ? handlers : {})}
      aria-pressed={selectMode && isDeletable ? selected : undefined}
      className={`relative rounded-xl border overflow-hidden transition-all ${
        selected && isDeletable
          ? "bg-white border-brand ring-2 ring-brand/80"
          : isNeedInfoReturn
          ? "bg-amber-50/45 border-amber-300 ring-1 ring-amber-200/80 shadow-xs"
          : isExpanded
          ? "bg-white border-brand/50 shadow-sm"
          : "bg-white border-zinc-200/80 hover:border-zinc-300"
      }`}
    >
      {/* Subtle Dark/Dim Overlay on Selected Eligible Order Row */}
      {selected && isDeletable && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-zinc-950/12 pointer-events-none z-10"
        />
      )}

      {/* COMPACT SINGLE-LINE ROW HEADER (Default Collapsed State) */}
      <button
        type="button"
        onClick={handleRowClick}
        aria-expanded={!selectMode ? isExpanded : undefined}
        className="w-full px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-2.5 sm:gap-3 text-left hover:bg-[#fafafa] transition-colors cursor-pointer select-none"
      >
        {/* Multi-Select Circular Checkbox (Visible only in Select Mode for deletable orders) */}
        {selectMode && isDeletable && (
          <span
            aria-hidden="true"
            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
              selected
                ? "bg-brand border-2 border-brand text-brand-fg"
                : "bg-white border-2 border-zinc-300 text-transparent"
            }`}
          >
            <Check className="w-3 h-3 stroke-[3]" />
          </span>
        )}

        {/* Compact Thumbnail */}
        <div className="w-11 h-11 rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200/70 shrink-0">
          <ProductVisual
            src={primaryThumb}
            alt={primaryItem?.name || order.order_id}
          />
        </div>

        {/* Single-Line Title + Order Date/Code Metadata */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-zinc-950 truncate">
              {primaryItem?.name || `Order #${order.order_id}`}
            </p>
            {extraItemsCount > 0 && (
              <span className="text-[11px] font-bold text-zinc-500 shrink-0 tabular-nums">
                +{extraItemsCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 mt-0.5 truncate">
            <span className="tabular-nums shrink-0">{formattedDate}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono truncate">#{order.order_id}</span>
          </div>
        </div>

        {/* Status + Grand Total + Chevron */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="text-right space-y-0.5">
            <p className="text-xs sm:text-sm font-extrabold text-zinc-950 tabular-nums leading-none">
              {formatTaka(order.grand_total)}
            </p>
            <span
              className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap leading-none ${statusTone}`}
            >
              {isPending
                ? language === "bn"
                  ? "পেন্ডিং"
                  : "Pending"
                : order.status}
            </span>
          </div>

          {!selectMode && (
            <span className="text-zinc-400">
              {isExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          )}
        </div>
      </button>

      {/* LIVE RETURN / REFUND STATUS, SELLER FEEDBACK & RESUBMISSION STRIP */}
      {returnPolicyEnabled && returnRequest && returnStatusMeta && !selectMode && (
        <div
          className={`px-3 sm:px-4 py-2.5 border-t space-y-2 text-xs ${
            isNeedInfoReturn
              ? "bg-amber-50/75 border-amber-200/80"
              : returnStatusKey === "rejected"
              ? "bg-rose-50/45 border-rose-200/70"
              : returnStatusKey === "refunded"
              ? "bg-emerald-50/45 border-emerald-200/70"
              : "bg-[#fafafa] border-zinc-100"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold whitespace-nowrap ${returnStatusMeta.badgeClass}`}
              >
                <returnStatusMeta.Icon className="w-3 h-3 shrink-0" />
                <span>{returnStatusMeta.label}</span>
              </span>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-600 min-w-0">
                <span className="font-semibold text-zinc-800">
                  {formattedReturnType}
                </span>
                {(returnRequest.refund_method || returnRequest.refund_account) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-zinc-700 truncate">
                      {[returnRequest.refund_method, returnRequest.refund_account]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {isNeedInfoReturn && onRequestReturn && (
                <button
                  type="button"
                  onClick={() => onRequestReturn(order, returnRequest)}
                  className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-xs"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t.updateAndResubmitBtn}</span>
                </button>
              )}
              {canCancelReturnRequest && returnRequest && onRequestDeleteReturnRequest && (
                <button
                  type="button"
                  onClick={() => onRequestDeleteReturnRequest(returnRequest)}
                  className="h-8 px-2.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-600 text-rose-700 hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{t.cancelReturnRequest}</span>
                </button>
              )}
            </div>
          </div>

          {returnStatusKey === "refunded" &&
            ((returnRequest.refund_amount !== undefined &&
              returnRequest.refund_amount > 0) ||
              Boolean(returnRequest.refund_trx_id)) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-emerald-900 bg-white/80 border border-emerald-200/80 rounded-lg px-2.5 py-1.5">
                {returnRequest.refund_amount !== undefined &&
                  returnRequest.refund_amount > 0 && (
                    <span className="font-bold tabular-nums">
                      {t.refundedAmountLabel}:{" "}
                      {formatTaka(returnRequest.refund_amount)}
                    </span>
                  )}
                {returnRequest.refund_trx_id && (
                  <span className="font-mono font-semibold text-emerald-800">
                    {t.refundTrxIdLabel}: {returnRequest.refund_trx_id}
                  </span>
                )}
              </div>
            )}

          {isNeedInfoReturn && (
            <p className="text-[11px] text-amber-900 leading-snug font-medium">
              {t.needInfoPrompt}
            </p>
          )}

          {returnRequest.seller_note && (
            <div
              className={`rounded-lg px-2.5 py-2 text-[11px] leading-relaxed border ${
                returnStatusKey === "rejected"
                  ? "bg-white/90 border-rose-200 text-rose-900"
                  : isNeedInfoReturn
                  ? "bg-white/90 border-amber-200 text-amber-950"
                  : "bg-white border-zinc-200/80 text-zinc-700"
              }`}
            >
              <span className="font-bold">
                {returnStatusKey === "rejected"
                  ? `${t.rejectedNotePrefix}: `
                  : `${t.sellerNoteLabel}: `}
              </span>
              <span className="break-words">{returnRequest.seller_note}</span>
            </div>
          )}
        </div>
      )}

      {/* EXPANDED ORDER DETAILS PANEL */}
      {isExpanded && !selectMode && (
        <div className="border-t border-zinc-100">
          {/* 12-Hour Pending Window Countdown & Self-Cancel Panel */}
          {isPending && (
            <div className="px-4 py-3 bg-amber-50/70 border-b border-amber-200/70 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-amber-900 text-xs sm:text-sm font-bold tabular-nums">
                    <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      {t.autoConfirmsIn(formatRemainingCountdown(remainingMs))}
                    </span>
                  </div>
                  <p className="text-xs text-amber-800/90 leading-snug">
                    {t.cancelWindowNote}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRequestCancel(order)}
                    className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>{t.cancelOrder}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 5-Step Tracking Timeline */}
          <div className="px-4 py-3.5 border-b border-zinc-100 space-y-2">
            {isCancelled ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-700">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>
                  {language === "bn"
                    ? "এই অর্ডারটি ১২ ঘণ্টার পেন্ডিং উইন্ডোর মধ্যে বাতিল করা হয়েছে।"
                    : "This order was cancelled during the 12-hour pending window."}
                </span>
              </div>
            ) : isReturned ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700">
                <RotateCcw className="w-4 h-4 shrink-0 text-zinc-600" />
                <span>
                  {language === "bn"
                    ? "এই অর্ডারটি রিটার্ন এবং রিফান্ড সম্পন্ন হয়েছে।"
                    : "This order has been returned and refunded."}
                </span>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-5 gap-1">
                  {TRACKING_STEPS.map((step, idx) => {
                    const completed = idx <= activeStepIdx;
                    const isCurrent = idx === activeStepIdx;
                    return (
                      <div
                        key={step.status}
                        className="flex flex-col items-center text-center min-w-0 relative"
                      >
                        {idx > 0 && (
                          <div
                            className={`absolute top-2.5 right-1/2 w-full h-0.5 -z-0 ${
                              idx <= activeStepIdx ? "bg-brand" : "bg-zinc-200"
                            }`}
                          />
                        )}
                        <div
                          className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors ${
                            completed
                              ? "bg-brand text-brand-fg"
                              : "bg-zinc-200 text-zinc-500"
                          } ${isCurrent ? "ring-2 ring-brand/25" : ""}`}
                        >
                          {idx + 1}
                        </div>
                        <span
                          className={`mt-1.5 text-[10px] sm:text-[11px] leading-tight break-words w-full ${
                            completed
                              ? "font-semibold text-zinc-900"
                              : "text-zinc-400"
                          }`}
                        >
                          {language === "bn"
                            ? step.shortLabelBn
                            : step.shortLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Delivery Address Summary */}
          <div className="px-4 py-2.5 bg-[#fafafa] border-b border-zinc-100 flex items-start gap-2 text-xs text-zinc-600">
            <MapPin className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-semibold text-zinc-900">
                {order.delivery_address?.name || order.customer_name}
                {order.delivery_address?.phone || order.customer_mobile
                  ? ` · ${
                      order.delivery_address?.phone || order.customer_mobile
                    }`
                  : ""}
              </p>
              <p className="break-words">
                {[
                  order.delivery_address?.exactAddress ||
                    order.delivery_address?.address,
                  order.delivery_address?.upazila,
                  order.delivery_address?.district ||
                    order.delivery_address?.city,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </div>
          </div>

          {/* Ordered Items List + Delivered Write a Review / Seller Reply */}
          <ul className="divide-y divide-zinc-100 px-4">
            {order.items.map((item, idx) => {
              const originalProduct =
                (item.product_id ? productMap.get(item.product_id) : undefined) ||
                productByNameMap.get(item.name.trim().toLowerCase());
              const canNavigate = Boolean(originalProduct);
              const itemImage =
                (item.image && item.image.trim()) ||
                getProductImageUrl(originalProduct);
              const resolvedProductId =
                item.product_id || originalProduct?.id || "";
              const itemReviewKey = `${order.order_id}-${resolvedProductId || idx}`;
              const existingReview = isDelivered
                ? findExistingReview(resolvedProductId, item.name)
                : undefined;
              const existingMediaUrls = Array.isArray(existingReview?.media_urls)
                ? existingReview.media_urls
                : [];
              const productVideoCount = customerReviews.filter((r) => {
                const matchesProd = resolvedProductId
                  ? r.product_id === resolvedProductId
                  : r.product_name.trim().toLowerCase() ===
                    item.name.trim().toLowerCase();
                return (
                  matchesProd &&
                  Array.isArray(r.media_urls) &&
                  r.media_urls.some(isVideoMediaUrl)
                );
              }).length;
              const editingReviewHasVideo = Boolean(
                editingReviewId && existingMediaUrls.some(isVideoMediaUrl)
              );
              const canIncludeVideoForProduct =
                productVideoCount < 10 || editingReviewHasVideo;
              const isWritingThisReview = openReviewKey === itemReviewKey;

              const handleOpenItem = () => {
                if (!originalProduct) return;
                onOpenProduct(originalProduct);
              };

              const handleReviewMediaSelect = async (
                e: React.ChangeEvent<HTMLInputElement>
              ) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                if (files.length === 0) return;

                setReviewError(null);
                setIsUploadingMedia(true);
                let draftHasVideo = reviewMediaUrls.some(isVideoMediaUrl);
                try {
                  const uploaded: string[] = [];
                  for (const file of files) {
                    const isVideoFile = file.type.startsWith("video/");
                    if (isVideoFile) {
                      if (!canIncludeVideoForProduct) {
                        setReviewError(
                          language === "bn"
                            ? "এই পণ্যে সর্বোচ্চ ১০টি রিভিউ ভিডিওর সীমা পূর্ণ হয়েছে। আপনি ছবি যুক্ত করতে পারবেন।"
                            : "This product has reached the 10 review video limit. You can still upload photos."
                        );
                        continue;
                      }
                      if (draftHasVideo) {
                        setReviewError(t.maxOneVideoError);
                        continue;
                      }
                      if (file.size > 15 * 1024 * 1024) {
                        setReviewError(t.videoSize15MbError);
                        continue;
                      }
                    }

                    const res = await uploadReviewMediaToSupabase(
                      file,
                      storeId
                    );
                    if (res.ok && res.url) {
                      if (isVideoFile) draftHasVideo = true;
                      uploaded.push(res.url);
                    } else if (res.errorMessage) {
                      setReviewError(res.errorMessage);
                    }
                  }
                  if (uploaded.length > 0) {
                    setReviewMediaUrls((prev) =>
                      [...prev, ...uploaded].slice(0, 6)
                    );
                  }
                } finally {
                  setIsUploadingMedia(false);
                }
              };

              const handleSubmitItemReview = async (e: React.FormEvent) => {
                e.preventDefault();
                if (
                  isSubmittingReview ||
                  isUploadingMedia ||
                  reviewRating < 1 ||
                  !reviewComment.trim()
                ) {
                  return;
                }
                setReviewError(null);
                setIsSubmittingReview(true);
                try {
                  if (editingReviewId && onUpdateReview) {
                    const res = await onUpdateReview({
                      reviewId: editingReviewId,
                      rating: reviewRating,
                      comment: reviewComment.trim(),
                      mediaUrls: reviewMediaUrls,
                    });
                    if (!res.ok) {
                      setReviewError(
                        res.errorMessage || "Failed to update review."
                      );
                      return;
                    }
                  } else if (onSubmitReview && resolvedProductId) {
                    const res = await onSubmitReview({
                      orderId: order.order_code || order.order_id,
                      productId: resolvedProductId,
                      productName: item.name,
                      productImage: itemImage,
                      rating: reviewRating,
                      comment: reviewComment.trim(),
                      mediaUrls: reviewMediaUrls,
                    });
                    if (!res.ok) {
                      setReviewError(
                        res.errorMessage || "Failed to submit review."
                      );
                      return;
                    }
                  }
                  setOpenReviewKey(null);
                  setEditingReviewId(null);
                  setReviewComment("");
                  setReviewRating(0);
                  setReviewMediaUrls([]);
                } finally {
                  setIsSubmittingReview(false);
                }
              };

              const wasEdited = Boolean(
                existingReview?.updated_at &&
                  existingReview.updated_at !== existingReview.created_at
              );

              const openExistingMediaInLightbox = (targetIdx: number) => {
                if (!existingReview || !onOpenReviewLightbox) return;
                const lightboxItems: LightboxMediaItem[] = existingMediaUrls.map(
                  (url, mIdx) => {
                    const isVid = isVideoMediaUrl(url);
                    return {
                      id: `acct-rev-${existingReview.id}-${mIdx}`,
                      type: isVid ? "video" : "photo",
                      src: url,
                      videoUrl: isVid ? url : undefined,
                      duration: isVid ? "Video" : undefined,
                      author: existingReview.customer_name || "Customer",
                      location: "",
                      date: new Date(
                        existingReview.created_at
                      ).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      }),
                      rating: existingReview.rating,
                      verified: true,
                      comment: existingReview.comment,
                    };
                  }
                );
                onOpenReviewLightbox(lightboxItems, targetIdx);
              };

              return (
                <li key={itemReviewKey} className="py-3 space-y-2.5 min-w-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      disabled={!canNavigate}
                      onClick={handleOpenItem}
                      aria-label={item.name}
                      className={`w-15 h-13 rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200/70 shrink-0 group transition-all ${
                        canNavigate
                          ? "cursor-pointer hover:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                          : "cursor-default"
                      }`}
                    >
                      <ProductVisual
                        src={itemImage}
                        alt={item.name}
                        className={
                          canNavigate
                            ? "group-hover:scale-105 transition-transform duration-150"
                            : ""
                        }
                      />
                    </button>

                    <div className="flex-1 min-w-0 space-y-0.5">
                      <button
                        type="button"
                        disabled={!canNavigate}
                        onClick={handleOpenItem}
                        className={`text-left text-sm font-semibold text-zinc-900 line-clamp-2 leading-snug transition-colors ${
                          canNavigate
                            ? "cursor-pointer hover:text-brand active:text-brand-hover"
                            : "cursor-default"
                        }`}
                      >
                        {item.name}
                      </button>
                      <p className="text-xs text-zinc-500 truncate">
                        {item.variant_label ? `${item.variant_label} · ` : ""}
                        {t.quantity}: {item.quantity} ×{" "}
                        {formatTaka(item.final_agreed_price)}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-zinc-950 tabular-nums">
                        {formatTaka(item.final_agreed_price * item.quantity)}
                      </p>
                    </div>
                  </div>

                  {/* Delivered Review Display OR Write / Edit Review Form */}
                  {isDelivered && (
                    <div className="pl-0 sm:pl-1">
                      {isWritingThisReview ? (
                        <form
                          onSubmit={handleSubmitItemReview}
                          className="rounded-lg bg-[#fafafa] border border-zinc-200 p-3 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-bold text-zinc-900">
                              {editingReviewId ? t.editReview : t.writeAReview}
                            </span>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((starVal) => (
                                <button
                                  key={starVal}
                                  type="button"
                                  onClick={() => setReviewRating(starVal)}
                                  aria-label={`${starVal} stars`}
                                  className="p-0.5 transition-transform hover:scale-110"
                                >
                                  <Star
                                    className={`w-5 h-5 ${
                                      starVal <= reviewRating
                                        ? "fill-[#F59E0B] text-[#F59E0B]"
                                        : "text-zinc-300"
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>

                          {reviewRating === 0 && (
                            <p className="text-[11px] font-medium text-amber-700">
                              {t.selectStarRatingPrompt}
                            </p>
                          )}

                          <textarea
                            rows={2}
                            value={reviewComment}
                            onChange={(e) => setReviewComment(e.target.value)}
                            placeholder={t.reviewPlaceholder}
                            required
                            className="w-full p-2.5 rounded-lg border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-brand outline-none resize-none"
                          />

                          {/* Photo / Video Upload + Removable Thumbnails */}
                          <div className="space-y-2">
                            <input
                              ref={mediaInputRef}
                              type="file"
                              accept={
                                canIncludeVideoForProduct
                                  ? "image/*,video/*"
                                  : "image/*"
                              }
                              multiple
                              onChange={handleReviewMediaSelect}
                              className="hidden"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={
                                  isUploadingMedia || reviewMediaUrls.length >= 6
                                }
                                onClick={() => mediaInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-dashed border-zinc-300 hover:border-brand bg-white text-xs font-semibold text-zinc-700 hover:text-brand transition-colors disabled:opacity-50"
                              >
                                {isUploadingMedia ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <ImagePlus className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {isUploadingMedia
                                    ? t.uploadingMedia
                                    : canIncludeVideoForProduct
                                    ? t.addPhotosVideo
                                    : t.addPhotosOnly}
                                </span>
                              </button>
                            </div>

                            {reviewMediaUrls.length > 0 && (
                              <div className="flex flex-wrap items-center gap-2">
                                {reviewMediaUrls.map((url, mIdx) => {
                                  const isVid = isVideoMediaUrl(url);
                                  return (
                                    <div
                                      key={`${url.slice(0, 32)}-${mIdx}`}
                                      className="relative w-16 h-16 rounded-lg overflow-hidden border border-zinc-200 bg-black shrink-0"
                                    >
                                      {isVid ? (
                                        <>
                                          <video
                                            src={url}
                                            muted
                                            playsInline
                                            preload="metadata"
                                            className="w-full h-full object-cover"
                                          />
                                          <span className="absolute bottom-1 left-1 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center pointer-events-none">
                                            <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                                          </span>
                                        </>
                                      ) : (
                                        <ProductVisual
                                          src={url}
                                          alt={`Review attachment ${mIdx + 1}`}
                                          className="bg-white"
                                        />
                                      )}
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          setReviewError(null);
                                          const delRes =
                                            await deleteStorageFilesByUrls([
                                              url,
                                            ]);
                                          if (!delRes.ok) {
                                            setReviewError(
                                              delRes.errorMessage ||
                                                "Failed to delete media from storage."
                                            );
                                            return;
                                          }
                                          const nextUrls =
                                            reviewMediaUrls.filter(
                                              (_, i) => i !== mIdx
                                            );
                                          setReviewMediaUrls(nextUrls);
                                          if (
                                            editingReviewId &&
                                            existingReview &&
                                            onUpdateReview
                                          ) {
                                            const syncRes =
                                              await onUpdateReview({
                                                reviewId: editingReviewId,
                                                rating:
                                                  existingReview.rating,
                                                comment:
                                                  existingReview.comment ||
                                                  reviewComment.trim(),
                                                mediaUrls: nextUrls,
                                              });
                                            if (
                                              !syncRes.ok &&
                                              syncRes.errorMessage
                                            ) {
                                              setReviewError(
                                                syncRes.errorMessage
                                              );
                                            }
                                          }
                                        }}
                                        aria-label="Remove attachment"
                                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-zinc-950/80 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {reviewError && (
                            <p className="text-xs font-mono text-rose-600 break-words">
                              {reviewError}
                            </p>
                          )}

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenReviewKey(null);
                                setEditingReviewId(null);
                                setReviewError(null);
                                setReviewMediaUrls([]);
                                setReviewRating(0);
                              }}
                              className="h-8 px-3 rounded-lg border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
                            >
                              {t.cancel}
                            </button>
                            <button
                              type="submit"
                              disabled={
                                isSubmittingReview ||
                                isUploadingMedia ||
                                reviewRating < 1 ||
                                !reviewComment.trim()
                              }
                              className="h-8 px-3.5 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                            >
                              {isSubmittingReview && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              )}
                              <span>
                                {editingReviewId
                                  ? isSubmittingReview
                                    ? t.updatingReview
                                    : t.updateReview
                                  : isSubmittingReview
                                  ? t.submittingReview
                                  : t.submitReview}
                              </span>
                            </button>
                          </div>
                        </form>
                      ) : existingReview ? (
                        <div className="rounded-lg bg-[#fafafa] border border-zinc-200/80 p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-bold text-zinc-700">
                                {t.yourReview}
                              </span>
                              {wasEdited && (
                                <span className="text-[10px] font-medium text-zinc-400">
                                  ({t.editedLabel})
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <div className="flex items-center gap-0.5">
                                {Array.from({ length: 5 }).map((_, starIdx) => (
                                  <Star
                                    key={starIdx}
                                    className={`w-3.5 h-3.5 ${
                                      starIdx < existingReview.rating
                                        ? "fill-[#F59E0B] text-[#F59E0B]"
                                        : "text-zinc-300"
                                    }`}
                                  />
                                ))}
                              </div>
                              {onUpdateReview && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenReviewKey(itemReviewKey);
                                    setEditingReviewId(existingReview.id);
                                    setReviewRating(existingReview.rating);
                                    setReviewComment(existingReview.comment || "");
                                    setReviewMediaUrls(
                                      Array.isArray(existingReview.media_urls)
                                        ? [...existingReview.media_urls]
                                        : []
                                    );
                                    setReviewError(null);
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>{t.editReview}</span>
                                </button>
                              )}
                              {onRequestDeleteReview && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRequestDeleteReview(existingReview)
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>{t.deleteReview}</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {existingReview.comment && (
                            <p className="text-xs text-zinc-700 leading-relaxed break-words">
                              {existingReview.comment}
                            </p>
                          )}

                          {existingMediaUrls.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              {existingMediaUrls.map((url, mIdx) => {
                                const isVid = isVideoMediaUrl(url);
                                return (
                                  <button
                                    key={`${url.slice(0, 32)}-${mIdx}`}
                                    type="button"
                                    onClick={() =>
                                      openExistingMediaInLightbox(mIdx)
                                    }
                                    className="relative w-15 h-15 rounded-md overflow-hidden border border-zinc-200 hover:border-brand transition-colors shrink-0 bg-black"
                                  >
                                    {isVid ? (
                                      <>
                                        <video
                                          src={url}
                                          muted
                                          playsInline
                                          preload="metadata"
                                          className="w-full h-full object-cover"
                                        />
                                        <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                                          <span className="w-6 h-6 rounded-full bg-brand text-brand-fg flex items-center justify-center shadow">
                                            <Play className="w-3 h-3 fill-white ml-0.5" />
                                          </span>
                                        </div>
                                      </>
                                    ) : (
                                      <ProductVisual
                                        src={url}
                                        alt={`Your review photo ${mIdx + 1}`}
                                      />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {existingReview.seller_reply && (
                            <div className="mt-1.5 bg-white border border-zinc-200 rounded-lg p-2.5 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-900">
                                  <Store className="w-3 h-3 text-brand shrink-0" />
                                  <span>{t.sellerReplyLabel}</span>
                                </span>
                                {existingReview.seller_reply_date && (
                                  <span className="text-[10px] text-zinc-400">
                                    {existingReview.seller_reply_date}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-zinc-600 leading-relaxed break-words">
                                {existingReview.seller_reply}
                              </p>
                            </div>
                          )}
                        </div>
                      ) : (
                        resolvedProductId &&
                        onSubmitReview && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenReviewKey(itemReviewKey);
                              setEditingReviewId(null);
                              setReviewRating(0);
                              setReviewComment("");
                              setReviewMediaUrls([]);
                              setReviewError(null);
                            }}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-brand/40 bg-brand/5 hover:bg-brand hover:text-brand-fg text-brand text-xs font-semibold transition-colors"
                          >
                            <MessageSquarePlus className="w-3.5 h-3.5" />
                            <span>{t.writeAReview}</span>
                          </button>
                        )
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Order Financial Summary & Reorder CTA Footer */}
          <div className="px-4 py-3 bg-[#fafafa] border-t border-zinc-100 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-600">
              <span>
                {t.paymentMethod}:{" "}
                <strong className="text-zinc-800">
                  {order.payment_method === "COD"
                    ? t.cashOnDelivery
                    : order.payment_method === "bKash" ||
                      order.payment_method === "ADVANCE_BKASH"
                    ? t.advanceBkash
                    : t.advanceNagad}
                </strong>
              </span>
              <span className="tabular-nums">
                {t.subtotal} {formatTaka(order.subtotal)} · {t.deliveryCharge}{" "}
                {formatTaka(order.delivery_charge)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-zinc-200/70">
              <div className="space-y-0.5">
                {order.promo_discount !== undefined &&
                  order.promo_discount > 0 && (
                    <p className="text-emerald-700 font-semibold tabular-nums">
                      {t.promoCouponDiscount(order.promo_code || "PROMO")}: -
                      {formatTaka(order.promo_discount)}
                    </p>
                  )}
                {order.advance_discount > 0 && (
                  <p className="text-emerald-700 font-semibold tabular-nums">
                    {t.advanceDiscount}: -{formatTaka(order.advance_discount)}
                  </p>
                )}
                <p className="text-sm sm:text-base font-extrabold text-[#F85606] tabular-nums">
                  {t.grandTotal}: {formatTaka(order.grand_total)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {returnPolicyEnabled && (
                  isNeedInfoReturn && onRequestReturn ? (
                    <button
                      type="button"
                      onClick={() => onRequestReturn(order, returnRequest)}
                      className="h-9 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-xs"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{t.updateAndResubmitBtn}</span>
                    </button>
                  ) : returnRequest && returnStatusMeta ? (
                    <span
                      className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${returnStatusMeta.badgeClass}`}
                    >
                      <returnStatusMeta.Icon className="w-3.5 h-3.5" />
                      <span>{returnStatusMeta.label}</span>
                    </span>
                  ) : (
                    isDelivered &&
                    (hasReturnRequested ? (
                      <span className="h-9 px-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t.returnRequestedBadge}</span>
                      </span>
                    ) : (
                      onRequestReturn && (
                        <button
                          type="button"
                          onClick={() => onRequestReturn(order)}
                          className="h-9 px-3 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t.returnAndRefundBtn}</span>
                        </button>
                      )
                    ))
                  )
                )}

                {onReorderOrder && order.items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onReorderOrder(order)}
                    className="h-9 px-3.5 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-xs"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{t.reorder}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

export default function AccountPage({
  storeId,
  storeName,
  primaryColor = "#18181b",
  currentUser,
  avatarUrl,
  language,
  orders,
  isLoadingOrders = false,
  ordersError = null,
  onRefreshOrders,
  allProducts,
  customerReviews = [],
  recentlyViewedProducts,
  wishlistProducts,
  initialOrderFilter = null,
  expandedOrderId: controlledExpandedOrderId,
  onToggleExpandOrder,
  onReorderOrder,
  onSubmitReview,
  onUpdateReview,
  onDeleteReview,
  onUpdateAvatar,
  onCancelOrder,
  onDeleteEligibleOrders,
  onOpenSettings,
  onOpenAuth,
  onOpenProduct,
  onOpenRecentlyViewed,
  onOrdersFilterChange,
  onBack,
  onBackOrders,
  onRemoveWishlist,
  onFindSimilar,
  onBackHome,
  returnPolicyEnabled = false,
  customReturnPolicy,
  customRefundPolicy,
  submittedReturnOrderCodes,
  returnRequests = [],
  onReturnSubmitted,
  onDeleteReturnRequest,
}: AccountPageProps) {
  const t = getTranslations(language);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const returnProofInputRef = useRef<HTMLInputElement>(null);
  const [reviewLightbox, setReviewLightbox] = useState<{
    items: LightboxMediaItem[];
    index: number;
  } | null>(null);
  const [ordersViewFilter, setOrdersViewFilterState] =
    useState<OrderBucketFilter | null>(initialOrderFilter);
  const [internalExpandedOrderId, setInternalExpandedOrderId] = useState<
    string | null
  >(null);

  useEffect(() => {
    setOrdersViewFilterState(initialOrderFilter);
  }, [initialOrderFilter]);

  const activeExpandedOrderId =
    controlledExpandedOrderId !== undefined
      ? controlledExpandedOrderId
      : internalExpandedOrderId;

  const setExpandedOrder = (nextId: string | null) => {
    setInternalExpandedOrderId(nextId);
    onToggleExpandOrder?.(nextId);
  };

  const setOrdersViewFilter = (next: OrderBucketFilter | null) => {
    setOrdersViewFilterState(next);
    onOrdersFilterChange?.(next);
    if (next === null) {
      setInternalExpandedOrderId(null);
    }
  };
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [cancelTargetOrder, setCancelTargetOrder] = useState<Order | null>(null);
  const [wishlistOpen, setWishlistOpen] = useState(false);

  // Return & Refund Modal State (Create + Need Info Resubmit)
  const [returnTargetOrder, setReturnTargetOrder] = useState<Order | null>(null);
  const [editingReturnRequest, setEditingReturnRequest] =
    useState<ReturnRequestRecord | null>(null);
  const [returnRequestType, setReturnRequestType] =
    useState<ReturnRequestType>("Return");
  const [refundMethod, setRefundMethod] = useState<string>("");
  const [refundMethodSheetOpen, setRefundMethodSheetOpen] = useState(false);
  const [refundAccount, setRefundAccount] = useState<string>("");
  const [returnReason, setReturnReason] = useState("");
  const [returnProofPhotos, setReturnProofPhotos] = useState<string[]>([]);
  const [isUploadingReturnProof, setIsUploadingReturnProof] = useState(false);
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);
  const [returnModalError, setReturnModalError] = useState<string | null>(null);

  // Review / Return delete confirmation + Avatar upload state
  const [confirmDeleteReviewTarget, setConfirmDeleteReviewTarget] =
    useState<CustomerReviewRecord | null>(null);
  const [isDeletingReview, setIsDeletingReview] = useState(false);
  const [deleteReviewError, setDeleteReviewError] = useState<string | null>(
    null
  );
  const [confirmDeleteReturnTarget, setConfirmDeleteReturnTarget] =
    useState<ReturnRequestRecord | null>(null);
  const [isDeletingReturn, setIsDeletingReturn] = useState(false);
  const [deleteReturnError, setDeleteReturnError] = useState<string | null>(
    null
  );
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState<string | null>(
    null
  );

  // Delivered / Cancelled / Returned multi-select deletion state
  const [orderSelectMode, setOrderSelectMode] = useState(false);
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(
    new Set()
  );
  const [confirmDeleteOrdersOpen, setConfirmDeleteOrdersOpen] = useState(false);

  const { closeLayer: closeReturnModalLayer } = useModalHistoryLayer(
    "account-return-modal",
    Boolean(returnTargetOrder),
    () => {
      if (!isSubmittingReturn) {
        setReturnTargetOrder(null);
        setEditingReturnRequest(null);
      }
    },
    { lockBodyScroll: true }
  );

  const { closeLayer: closeCancelModalLayer } = useModalHistoryLayer(
    "account-cancel-order",
    Boolean(cancelTargetOrder),
    () => setCancelTargetOrder(null),
    { lockBodyScroll: true }
  );

  const { closeLayer: closeDeleteOrdersLayer } = useModalHistoryLayer(
    "account-delete-orders",
    confirmDeleteOrdersOpen,
    () => setConfirmDeleteOrdersOpen(false),
    { lockBodyScroll: true }
  );

  const { closeLayer: closeDeleteReviewLayer } = useModalHistoryLayer(
    "account-delete-review",
    Boolean(confirmDeleteReviewTarget),
    () => {
      if (!isDeletingReview) {
        setConfirmDeleteReviewTarget(null);
      }
    },
    { lockBodyScroll: true }
  );

  const { closeLayer: closeDeleteReturnLayer } = useModalHistoryLayer(
    "account-delete-return",
    Boolean(confirmDeleteReturnTarget),
    () => {
      if (!isDeletingReturn) {
        setConfirmDeleteReturnTarget(null);
      }
    },
    { lockBodyScroll: true }
  );

  const { closeLayer: closeWishlistLayer } = useModalHistoryLayer(
    "account-wishlist",
    wishlistOpen,
    () => setWishlistOpen(false),
    { lockBodyScroll: true }
  );

  const productMap = useMemo(
    () => new Map(allProducts.map((p) => [p.id, p])),
    [allProducts]
  );

  const productByNameMap = useMemo(
    () =>
      new Map(allProducts.map((p) => [p.name.trim().toLowerCase(), p])),
    [allProducts]
  );

  useEffect(() => {
    setOrdersViewFilterState(initialOrderFilter);
  }, [initialOrderFilter]);

  const exitOrderSelectMode = () => {
    setOrderSelectMode(false);
    setSelectedOrderIds(new Set());
  };

  const toggleSelectOrder = (orderId: string) => {
    setSelectedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  };

  const handleAvatarFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarUploadError(null);
    setAvatarUploading(true);
    try {
      const res = await uploadAvatarImageToSupabase(file, storeId);
      if (res.ok && res.url) {
        onUpdateAvatar(res.url);
      } else {
        setAvatarUploadError(
          res.errorMessage || "Failed to upload profile photo."
        );
      }
    } catch (err) {
      setAvatarUploadError(
        err instanceof Error ? err.message : "Failed to upload profile photo."
      );
    } finally {
      setAvatarUploading(false);
    }
  };

  const userOrders = useMemo(() => {
    if (!currentUser) return [];
    const targetPhone = normalizeBDPhone(currentUser.mobile);
    return orders.filter((o) => {
      if (o.customer_id && o.customer_id === currentUser.id) return true;
      const orderPhones = [
        o.customer_mobile,
        o.sender_phone,
        o.advance_sender_phone,
        o.delivery_address?.phone,
      ]
        .map((p) => (p ? normalizeBDPhone(p) : ""))
        .filter(Boolean);
      return orderPhones.some(
        (p) => p === targetPhone || p.slice(-10) === targetPhone.slice(-10)
      );
    });
  }, [orders, currentUser]);

  // Live 1-second tick for real 12-hour pending countdown display
  useEffect(() => {
    const hasPending = userOrders.some(
      (o) => o.status === "Pending (12h Window)"
    );
    if (!hasPending) return;

    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, [userOrders]);

  const findReturnRequestForOrder = useMemo(() => {
    const map = new Map<string, ReturnRequestRecord>();
    returnRequests.forEach((req) => {
      const code = (req.order_code || "").trim();
      const id = (req.order_id || "").trim();
      if (code && !map.has(code)) map.set(code, req);
      if (id && !map.has(id)) map.set(id, req);
    });
    return (order: Order): ReturnRequestRecord | null => {
      const keys = [order.order_code, order.order_id, order.db_id]
        .map((k) => (k || "").trim())
        .filter(Boolean);
      for (const k of keys) {
        const hit = map.get(k);
        if (hit) return hit;
      }
      return null;
    };
  }, [returnRequests]);

  const bucketCounts = useMemo(
    () => ({
      pending_12h: userOrders.filter((o) =>
        matchesOrderBucket(
          o,
          "pending_12h",
          findReturnRequestForOrder(o),
          returnPolicyEnabled
        )
      ).length,
      to_ship: userOrders.filter((o) =>
        matchesOrderBucket(
          o,
          "to_ship",
          findReturnRequestForOrder(o),
          returnPolicyEnabled
        )
      ).length,
      to_receive: userOrders.filter((o) =>
        matchesOrderBucket(
          o,
          "to_receive",
          findReturnRequestForOrder(o),
          returnPolicyEnabled
        )
      ).length,
      to_review: userOrders.filter((o) =>
        matchesOrderBucket(
          o,
          "to_review",
          findReturnRequestForOrder(o),
          returnPolicyEnabled
        )
      ).length,
      returns_cancellations: userOrders.filter((o) =>
        matchesOrderBucket(
          o,
          "returns_cancellations",
          findReturnRequestForOrder(o),
          returnPolicyEnabled
        )
      ).length,
    }),
    [userOrders, findReturnRequestForOrder, returnPolicyEnabled]
  );

  const statusShortcuts: {
    id: Exclude<OrderBucketFilter, "all">;
    label: string;
    icon: React.FC<{ className?: string }>;
    count: number;
    circleTone: string;
    badgeTone: string;
    labelHoverTone: string;
  }[] = [
    {
      id: "pending_12h",
      label: t.statusPending12h,
      icon: Clock,
      count: bucketCounts.pending_12h,
      circleTone: "bg-amber-50 text-amber-600 group-hover:bg-amber-100",
      badgeTone: "bg-[#EF4444] text-white",
      labelHoverTone: "group-hover:text-amber-700",
    },
    {
      id: "to_ship",
      label: t.statusToShip,
      icon: Package,
      count: bucketCounts.to_ship,
      circleTone: "bg-sky-50 text-sky-600 group-hover:bg-sky-100",
      badgeTone: "bg-[#EF4444] text-white",
      labelHoverTone: "group-hover:text-sky-700",
    },
    {
      id: "to_receive",
      label: t.statusToReceive,
      icon: Truck,
      count: bucketCounts.to_receive,
      circleTone: "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100",
      badgeTone: "bg-[#EF4444] text-white",
      labelHoverTone: "group-hover:text-indigo-700",
    },
    {
      id: "to_review",
      label: t.statusToReview,
      icon: Star,
      count: bucketCounts.to_review,
      circleTone: "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100",
      badgeTone: "bg-[#EF4444] text-white",
      labelHoverTone: "group-hover:text-emerald-700",
    },
    {
      id: "returns_cancellations",
      label: returnPolicyEnabled ? t.statusReturns : t.statusCancellationsOnly,
      icon: RotateCcw,
      count: bucketCounts.returns_cancellations,
      circleTone: "bg-rose-50 text-rose-600 group-hover:bg-rose-100",
      badgeTone: "bg-[#EF4444] text-white",
      labelHoverTone: "group-hover:text-rose-700",
    },
  ];

  // SUB-VIEW: Filtered Order History List (Clickable Products + Delivered & Returns/Cancellations Multi-Select Delete)
  if (ordersViewFilter !== null) {
    const filteredOrders = userOrders.filter((o) =>
      matchesOrderBucket(
        o,
        ordersViewFilter,
        findReturnRequestForOrder(o),
        returnPolicyEnabled
      )
    );
    const deletableOrdersInView = filteredOrders.filter((o) =>
      isOrderDeletable(o.status)
    );
    const hasDeletableInView = deletableOrdersInView.length > 0;

    const refundMethodOptions: WhiteSelectOption<string>[] = [
      { value: "", label: t.refundMethodOptional },
      { value: "bKash", label: "bKash", description: "Mobile Banking Wallet" },
      { value: "Nagad", label: "Nagad", description: "Mobile Banking Wallet" },
      { value: "Rocket", label: "Rocket", description: "DBBL Mobile Banking" },
    ];

    const openReturnModalForOrder = (
      targetOrder: Order,
      existingReq?: ReturnRequestRecord | null
    ) => {
      setReturnTargetOrder(targetOrder);
      if (existingReq) {
        setEditingReturnRequest(existingReq);
        setReturnRequestType(
          normalizeReturnRequestType(existingReq.request_type)
        );
        setRefundMethod(existingReq.refund_method || "");
        setRefundAccount(existingReq.refund_account || "");
        setReturnReason(existingReq.reason || "");
        setReturnProofPhotos(
          Array.isArray(existingReq.proof_images) ? existingReq.proof_images : []
        );
      } else {
        setEditingReturnRequest(null);
        setReturnRequestType("Return");
        setRefundMethod("");
        setRefundAccount("");
        setReturnReason("");
        setReturnProofPhotos([]);
      }
      setReturnModalError(null);
    };

    const filterTabs: { id: OrderBucketFilter; label: string; count: number }[] = [
      { id: "all", label: t.allOrders, count: userOrders.length },
      { id: "pending_12h", label: t.statusPending12h, count: bucketCounts.pending_12h },
      { id: "to_ship", label: t.statusToShip, count: bucketCounts.to_ship },
      { id: "to_receive", label: t.statusToReceive, count: bucketCounts.to_receive },
      { id: "to_review", label: t.statusToReview, count: bucketCounts.to_review },
      {
        id: "returns_cancellations",
        label: returnPolicyEnabled ? t.statusReturns : t.statusCancellationsOnly,
        count: bucketCounts.returns_cancellations,
      },
    ];

    const handleToggleSelectAllDeletable = () => {
      if (selectedOrderIds.size === deletableOrdersInView.length) {
        setSelectedOrderIds(new Set());
      } else {
        setSelectedOrderIds(
          new Set(deletableOrdersInView.map((o) => o.order_id))
        );
      }
    };

    const handleConfirmDeleteOrders = () => {
      const ids = Array.from(selectedOrderIds);
      if (ids.length > 0) {
        onDeleteEligibleOrders(ids);
      }
      closeDeleteOrdersLayer();
      exitOrderSelectMode();
    };

    return (
      <main className="w-full max-w-4xl mx-auto px-3 sm:px-5 py-4 sm:py-6 space-y-4 overflow-x-clip">
        {/* Back / Select Mode Header */}
        <div className="bg-white rounded-xl border border-zinc-200/80 px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2 sticky top-[62px] sm:top-[68px] z-30 shadow-xs">
          {orderSelectMode ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={exitOrderSelectMode}
                  aria-label={t.cancel}
                  className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-base font-bold text-zinc-950 truncate tabular-nums">
                    {t.selectedCount(selectedOrderIds.size)}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {deletableOrdersInView.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleSelectAllDeletable}
                    className="px-2.5 h-9 rounded-lg border border-zinc-200 hover:border-zinc-400 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>
                      {selectedOrderIds.size === deletableOrdersInView.length
                        ? t.deselectAll
                        : t.selectAll}
                    </span>
                  </button>
                )}

                {selectedOrderIds.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOrdersOpen(true)}
                    aria-label="Delete selected orders"
                    title="Delete selected"
                    className="w-9 h-9 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    exitOrderSelectMode();
                    if (onBackOrders) {
                      onBackOrders();
                    } else {
                      setOrdersViewFilter(null);
                    }
                  }}
                  aria-label="Back to Account Profile Hub"
                  className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-800 flex items-center justify-center shrink-0 transition-colors"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-base sm:text-lg font-bold text-zinc-950 leading-tight">
                    {t.myOrders}
                  </h1>
                  <p className="text-xs text-zinc-500 tabular-nums">
                    {filteredOrders.length}{" "}
                    {language === "bn"
                      ? "টি অর্ডার"
                      : `order${filteredOrders.length === 1 ? "" : "s"}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {onRefreshOrders && (
                  <button
                    type="button"
                    onClick={onRefreshOrders}
                    disabled={isLoadingOrders}
                    aria-label={language === "bn" ? "অর্ডার রিফ্রেশ" : "Refresh orders"}
                    className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${isLoadingOrders ? "animate-spin" : ""}`}
                    />
                  </button>
                )}
                {hasDeletableInView && (
                  <button
                    type="button"
                    onClick={() => setOrderSelectMode(true)}
                    className="h-9 px-3 rounded-lg border border-zinc-200 hover:border-brand hover:text-brand bg-white text-xs sm:text-sm font-semibold text-zinc-800 transition-colors whitespace-nowrap"
                  >
                    {t.select}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label={t.settings}
                  className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0"
                >
                  <Settings className="w-5 h-5" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Horizontal Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {filterTabs.map((tab) => {
            const active = ordersViewFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setOrdersViewFilter(tab.id);
                  exitOrderSelectMode();
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                  active
                    ? "border-brand bg-brand text-brand-fg"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        {ordersError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <p className="font-mono break-words">{ordersError}</p>
            </div>
            {onRefreshOrders && (
              <button
                type="button"
                onClick={onRefreshOrders}
                className="shrink-0 font-semibold text-rose-900 underline underline-offset-2"
              >
                {language === "bn" ? "আবার চেষ্টা" : "Retry"}
              </button>
            )}
          </div>
        )}

        {isLoadingOrders && filteredOrders.length === 0 ? (
          <div className="bg-white rounded-xl border border-zinc-200/80 p-8 sm:p-10 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-brand animate-spin mx-auto" />
            <p className="text-sm font-semibold text-zinc-700">
              {language === "bn"
                ? "অর্ডার লোড হচ্ছে..."
                : "Loading your orders..."}
            </p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white rounded-xl border border-zinc-200/80 p-8 sm:p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#f5f5f5] text-zinc-400 flex items-center justify-center mx-auto">
              <Package className="w-6 h-6" />
            </div>
            <p className="text-base font-bold text-zinc-900">
              {t.noOrdersInSection}
            </p>
            <p className="text-xs sm:text-sm text-zinc-500 max-w-sm mx-auto">
              {language === "bn"
                ? "অর্ডার করলে এখানে লাইভ স্ট্যাটাস, ১২ ঘণ্টার ক্যানসেল উইন্ডো ও ডেলিভারি আপডেট দেখতে পাবেন।"
                : "When you place an order, you can track its live status, 12-hour cancellation window, and delivery updates here."}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {ordersViewFilter !== "all" && userOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOrdersViewFilter("all")}
                  className="px-4 py-2 rounded-lg border border-zinc-300 text-zinc-800 text-xs font-semibold"
                >
                  {t.viewAllOrders}
                </button>
              )}
              <button
                type="button"
                onClick={onBackHome}
                className="px-5 py-2 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs sm:text-sm font-semibold transition-colors"
              >
                {t.startShopping}
              </button>
            </div>
          </div>
        ) : (
          <section className="space-y-2.5">
            {filteredOrders.map((order) => {
              const orderKey = (order.order_code || order.order_id).trim();
              const matchedReturnReq = findReturnRequestForOrder(order);
              const hasReturnReq = Boolean(
                returnPolicyEnabled &&
                  (matchedReturnReq ||
                    submittedReturnOrderCodes?.has(orderKey) ||
                    submittedReturnOrderCodes?.has(order.order_id) ||
                    order.status === "Returned")
              );
              return (
                <OrderHistoryCard
                  key={order.order_id}
                  storeId={storeId}
                  order={order}
                  nowMs={nowMs}
                  language={language}
                  selectMode={orderSelectMode}
                  selected={selectedOrderIds.has(order.order_id)}
                  isExpanded={activeExpandedOrderId === order.order_id}
                  productMap={productMap}
                  productByNameMap={productByNameMap}
                  customerReviews={customerReviews}
                  returnPolicyEnabled={returnPolicyEnabled}
                  hasReturnRequested={hasReturnReq}
                  returnRequest={matchedReturnReq}
                  onRequestReturn={openReturnModalForOrder}
                  onRequestDeleteReturnRequest={
                    onDeleteReturnRequest
                      ? (req) => {
                          setDeleteReturnError(null);
                          setConfirmDeleteReturnTarget(req);
                        }
                      : undefined
                  }
                  onToggleExpand={() =>
                    setExpandedOrder(
                      activeExpandedOrderId === order.order_id
                        ? null
                        : order.order_id
                    )
                  }
                  onToggleSelect={() => toggleSelectOrder(order.order_id)}
                  onLongPressDeletable={() => {
                    setOrderSelectMode(true);
                    setSelectedOrderIds((prev) => {
                      const next = new Set(prev);
                      next.add(order.order_id);
                      return next;
                    });
                  }}
                  onOpenProduct={onOpenProduct}
                  onRequestCancel={setCancelTargetOrder}
                  onReorderOrder={onReorderOrder}
                  onSubmitReview={onSubmitReview}
                  onUpdateReview={onUpdateReview}
                  onRequestDeleteReview={
                    onDeleteReview
                      ? (rev) => {
                          setDeleteReviewError(null);
                          setConfirmDeleteReviewTarget(rev);
                        }
                      : undefined
                  }
                  onOpenReviewLightbox={(items, index) =>
                    setReviewLightbox({ items, index })
                  }
                />
              );
            })}
          </section>
        )}

        {/* Cancel Order Confirmation Popup */}
        {cancelTargetOrder && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm order cancellation"
          >
            <div
              className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
              onClick={closeCancelModalLayer}
            />
            <div className="relative w-full max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-2xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <h3 className="text-base font-bold text-zinc-950">
                    {t.cancelOrder} #{cancelTargetOrder.order_id}?
                  </h3>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    {language === "bn"
                      ? "আপনি কি নিশ্চিত যে এই অর্ডারটি বাতিল করতে চান? বাতিল হয়ে গেলে তা আর ফিরিয়ে আনা যাবে না।"
                      : "Are you sure you want to cancel this order? This action cannot be undone once cancelled."}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={closeCancelModalLayer}
                  className="h-10 rounded-lg border border-zinc-300 hover:bg-zinc-50 text-zinc-800 text-xs sm:text-sm font-semibold transition-colors"
                >
                  {t.keepOrder}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCancelOrder(cancelTargetOrder.order_id);
                    closeCancelModalLayer();
                  }}
                  className="h-10 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  {t.yesCancel}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Permanent Delete Delivered Orders Confirmation Popup */}
        {confirmDeleteOrdersOpen && (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={t.deleteOrdersConfirmTitle}
          >
            <div
              className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
              onClick={closeDeleteOrdersLayer}
            />
            <div className="relative w-full max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-2xl p-5 space-y-5">
              <div className="space-y-2 text-center sm:text-left">
                <h3 className="text-base font-bold text-zinc-950">
                  {t.deleteOrdersConfirmTitle}
                </h3>
                <p className="text-sm text-zinc-600 leading-relaxed">
                  {t.deleteOrdersConfirmBody}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={closeDeleteOrdersLayer}
                  className="h-11 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-sm font-semibold transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteOrders}
                  className="h-11 rounded-xl bg-brand hover:bg-brand-hover text-brand-fg text-sm font-semibold transition-colors shadow-xs"
                >
                  {t.confirm}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Return & Refund Request Modal (Mandatory Reason + 2-4 Compressed Photos) */}
        {returnTargetOrder && (
          <div
            className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={t.returnModalTitle}
          >
            <div
              className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
              onClick={() => {
                if (!isSubmittingReturn) {
                  closeReturnModalLayer();
                }
              }}
            />
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (isSubmittingReturn || isUploadingReturnProof) return;
                if (!returnReason.trim()) {
                  setReturnModalError(t.returnReasonError);
                  return;
                }
                if (
                  returnProofPhotos.length < 2 ||
                  returnProofPhotos.length > 4
                ) {
                  setReturnModalError(t.returnPhotosCountError);
                  return;
                }

                setReturnModalError(null);
                setIsSubmittingReturn(true);
                try {
                  const includesRefund =
                    returnRequestType === "Refund" ||
                    returnRequestType === "Return & Refund";
                  const commonPayload = {
                    id: editingReturnRequest?.id,
                    store_id: storeId,
                    order_id:
                      returnTargetOrder.db_id || returnTargetOrder.order_id,
                    order_code:
                      returnTargetOrder.order_code ||
                      returnTargetOrder.order_id,
                    customer_name:
                      returnTargetOrder.customer_name ||
                      currentUser?.fullName ||
                      "Customer",
                    customer_phone:
                      returnTargetOrder.customer_mobile ||
                      currentUser?.mobile ||
                      "",
                    product_name:
                      returnTargetOrder.items.map((i) => i.name).join(", ") ||
                      "Order Item",
                    request_type: returnRequestType,
                    refund_method: includesRefund
                      ? refundMethod.trim() || undefined
                      : undefined,
                    refund_account: includesRefund
                      ? refundAccount.trim() || undefined
                      : undefined,
                    reason: returnReason.trim(),
                    proof_images: returnProofPhotos,
                  };

                  const isResubmission = Boolean(editingReturnRequest);
                  const res = isResubmission
                    ? await updateReturnRequestInSupabase(commonPayload)
                    : await createReturnRequestInSupabase(commonPayload);

                  if (!res.ok) {
                    setReturnModalError(
                      res.errorMessage || "Failed to submit return request."
                    );
                    return;
                  }

                  if (res.request) {
                    onReturnSubmitted?.(res.request, isResubmission);
                  }
                  closeReturnModalLayer();
                  setReturnRequestType("Return");
                  setRefundMethod("");
                  setRefundAccount("");
                  setReturnReason("");
                  setReturnProofPhotos([]);
                } finally {
                  setIsSubmittingReturn(false);
                }
              }}
              className="relative w-full max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-zinc-200 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
            >
              <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                    <RotateCcw className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-zinc-950 truncate">
                      {editingReturnRequest
                        ? t.updateAndResubmitBtn
                        : t.returnModalTitle}
                    </h3>
                    <p className="text-[11px] font-mono text-zinc-500 truncate">
                      #{returnTargetOrder.order_code || returnTargetOrder.order_id}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isSubmittingReturn}
                  onClick={closeReturnModalLayer}
                  aria-label={t.close}
                  className="w-8 h-8 rounded-lg hover:bg-zinc-100 text-zinc-500 flex items-center justify-center shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {editingReturnRequest?.seller_note && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2 text-xs text-amber-950">
                    <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold">{t.sellerNoteLabel}</p>
                      <p className="leading-relaxed break-words">
                        {editingReturnRequest.seller_note}
                      </p>
                    </div>
                  </div>
                )}

                {/* Request Type Selector Pills */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-900 block">
                    {t.returnTypeLabel}
                  </label>
                  <div
                    role="radiogroup"
                    aria-label={t.returnTypeLabel}
                    className="grid grid-cols-3 gap-2"
                  >
                    {(
                      [
                        { value: "Return", label: t.returnTypeReturn },
                        { value: "Refund", label: t.returnTypeRefund },
                        { value: "Return & Refund", label: t.returnTypeBoth },
                      ] as { value: ReturnRequestType; label: string }[]
                    ).map((opt) => {
                      const active = returnRequestType === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setReturnRequestType(opt.value)}
                          className={`h-10 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                            active
                              ? "border-brand bg-brand text-brand-fg shadow-xs"
                              : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Refund Method & Account Number when Refund or Return & Refund is selected */}
                {(returnRequestType === "Refund" ||
                  returnRequestType === "Return & Refund") && (
                  <div className="rounded-xl bg-[#fafafa] border border-zinc-200 p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-800 block">
                        {t.refundMethodLabel}
                      </label>
                      <button
                        type="button"
                        onClick={() => setRefundMethodSheetOpen(true)}
                        className="w-full h-10 px-3 rounded-xl border border-zinc-300 bg-white hover:border-zinc-400 text-xs font-semibold text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <span
                          className={`truncate ${
                            refundMethod ? "text-zinc-950" : "text-zinc-400"
                          }`}
                        >
                          {refundMethod || t.refundMethodPlaceholder}
                        </span>
                        <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-zinc-800 block">
                        {t.refundAccountLabel}
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={15}
                        value={refundAccount}
                        onChange={(e) =>
                          setRefundAccount(e.target.value.replace(/[^\d+\s-]/g, ""))
                        }
                        placeholder={t.refundAccountPlaceholder}
                        className="w-full h-10 px-3 rounded-xl border border-zinc-300 bg-white text-xs font-mono text-zinc-900 focus:border-brand outline-none"
                      />
                    </div>
                  </div>
                )}

                {(customReturnPolicy?.trim() || customRefundPolicy?.trim()) && (
                  <div className="rounded-xl bg-[#fafafa] border border-zinc-200 p-3 space-y-1.5 text-xs">
                    <p className="font-bold text-zinc-900">
                      {t.returnRulesHeading}
                    </p>
                    {customReturnPolicy?.trim() && (
                      <p className="text-zinc-600 whitespace-pre-line leading-relaxed">
                        {customReturnPolicy.trim()}
                      </p>
                    )}
                    {customRefundPolicy?.trim() && (
                      <p className="text-zinc-600 whitespace-pre-line leading-relaxed pt-1 border-t border-zinc-200/70">
                        {customRefundPolicy.trim()}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-900 block">
                    {t.returnReasonLabel}
                  </label>
                  <textarea
                    rows={3}
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    placeholder={t.returnReasonPlaceholder}
                    required
                    className="w-full p-3 rounded-xl border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-brand outline-none resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-zinc-900">
                      {t.returnPhotosLabel}
                    </label>
                    <span
                      className={`text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-full ${
                        returnProofPhotos.length >= 2
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {returnProofPhotos.length} / 4
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 leading-snug">
                    {t.returnPhotosHelp}
                  </p>

                  <input
                    ref={returnProofInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      e.target.value = "";
                      if (files.length === 0) return;

                      const remainingSlots = Math.max(
                        0,
                        4 - returnProofPhotos.length
                      );
                      const pickedFiles = files.slice(0, remainingSlots);
                      if (pickedFiles.length === 0) return;

                      setReturnModalError(null);
                      setIsUploadingReturnProof(true);
                      try {
                        const urls: string[] = [];
                        for (const file of pickedFiles) {
                          const res = await uploadReturnProofImageToSupabase(
                            file,
                            storeId
                          );
                          if (res.ok && res.url) {
                            urls.push(res.url);
                          } else if (res.errorMessage) {
                            setReturnModalError(res.errorMessage);
                          }
                        }
                        if (urls.length > 0) {
                          setReturnProofPhotos((prev) =>
                            [...prev, ...urls].slice(0, 4)
                          );
                        }
                      } finally {
                        setIsUploadingReturnProof(false);
                      }
                    }}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                    {returnProofPhotos.map((photoUrl, pIdx) => (
                      <div
                        key={`rp-${pIdx}`}
                        className="relative w-20 h-20 rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100 shrink-0"
                      >
                        <ProductVisual
                          src={photoUrl}
                          alt={`Return verification photo ${pIdx + 1}`}
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            setReturnModalError(null);
                            const delRes = await deleteStorageFilesByUrls([
                              photoUrl,
                            ]);
                            if (!delRes.ok) {
                              setReturnModalError(
                                delRes.errorMessage ||
                                  "Failed to delete proof photo from storage."
                              );
                              return;
                            }
                            setReturnProofPhotos((prev) =>
                              prev.filter((_, i) => i !== pIdx)
                            );
                          }}
                          aria-label="Remove proof photo"
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-zinc-950/80 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}

                    {returnProofPhotos.length < 4 && (
                      <button
                        type="button"
                        disabled={isUploadingReturnProof}
                        onClick={() => returnProofInputRef.current?.click()}
                        className="w-20 h-20 rounded-xl border-2 border-dashed border-zinc-300 hover:border-brand bg-[#fafafa] hover:bg-brand/5 text-zinc-600 hover:text-brand flex flex-col items-center justify-center gap-1 transition-colors disabled:opacity-50 shrink-0"
                      >
                        {isUploadingReturnProof ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <ImagePlus className="w-5 h-5" />
                        )}
                        <span className="text-[10px] font-semibold">
                          {isUploadingReturnProof ? "..." : t.addPhotosOnly}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {returnModalError && (
                  <p className="text-xs font-mono text-rose-600 break-words bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                    {returnModalError}
                  </p>
                )}
              </div>

              <div className="px-4 sm:px-5 py-3 border-t border-zinc-200 bg-[#fafafa] flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isSubmittingReturn}
                  onClick={closeReturnModalLayer}
                  className="h-9 px-3.5 rounded-lg border border-zinc-300 text-xs sm:text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmittingReturn ||
                    isUploadingReturnProof ||
                    !returnReason.trim() ||
                    returnProofPhotos.length < 2 ||
                    returnProofPhotos.length > 4
                  }
                  className="h-9 px-4 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-45"
                >
                  {isSubmittingReturn && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>
                    {editingReturnRequest
                      ? isSubmittingReturn
                        ? t.updatingReturnRequest
                        : t.updateAndResubmitBtn
                      : isSubmittingReturn
                      ? t.submittingReturnRequest
                      : t.submitReturnRequest}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* White Bottom-Sheet Selector for Refund Method (bKash / Nagad / Rocket) */}
        <WhiteSelectSheet
          isOpen={refundMethodSheetOpen}
          title={t.refundMethodLabel}
          value={refundMethod}
          options={refundMethodOptions}
          onSelect={(val) => setRefundMethod(val)}
          onClose={() => setRefundMethodSheetOpen(false)}
        />

        {/* Delete Review Confirmation Modal */}
        {confirmDeleteReviewTarget && (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={t.deleteReviewConfirmTitle}
          >
            <div
              className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
              onClick={() => !isDeletingReview && closeDeleteReviewLayer()}
            />
            <div className="relative w-full max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-2xl p-5 space-y-4">
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-zinc-950">
                  {t.deleteReviewConfirmTitle}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  {t.deleteReviewConfirmBody}
                </p>
                {deleteReviewError && (
                  <p className="text-xs font-mono text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-2 break-words">
                    {deleteReviewError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isDeletingReview}
                  onClick={closeDeleteReviewLayer}
                  className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  disabled={isDeletingReview}
                  onClick={async () => {
                    if (!onDeleteReview || isDeletingReview) return;
                    setDeleteReviewError(null);
                    setIsDeletingReview(true);
                    try {
                      const res = await onDeleteReview(
                        confirmDeleteReviewTarget
                      );
                      if (!res.ok) {
                        setDeleteReviewError(
                          res.errorMessage || "Failed to delete review."
                        );
                        return;
                      }
                      closeDeleteReviewLayer();
                    } finally {
                      setIsDeletingReview(false);
                    }
                  }}
                  className="h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {isDeletingReview && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  <span>
                    {isDeletingReview ? t.deletingLabel : t.deleteReview}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Cancel & Delete Pending Return Request Confirmation Modal */}
        {confirmDeleteReturnTarget && (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={t.deleteReturnConfirmTitle}
          >
            <div
              className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
              onClick={() => !isDeletingReturn && closeDeleteReturnLayer()}
            />
            <div className="relative w-full max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-2xl p-5 space-y-4">
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-zinc-950">
                  {t.deleteReturnConfirmTitle}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  {t.deleteReturnConfirmBody}
                </p>
                {deleteReturnError && (
                  <p className="text-xs font-mono text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-2 break-words">
                    {deleteReturnError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isDeletingReturn}
                  onClick={closeDeleteReturnLayer}
                  className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  disabled={isDeletingReturn}
                  onClick={async () => {
                    if (!onDeleteReturnRequest || isDeletingReturn) return;
                    setDeleteReturnError(null);
                    setIsDeletingReturn(true);
                    try {
                      const res = await onDeleteReturnRequest(
                        confirmDeleteReturnTarget
                      );
                      if (!res.ok) {
                        setDeleteReturnError(
                          res.errorMessage ||
                            "Failed to cancel return request."
                        );
                        return;
                      }
                      closeDeleteReturnLayer();
                    } finally {
                      setIsDeletingReturn(false);
                    }
                  }}
                  className="h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {isDeletingReturn && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  <span>
                    {isDeletingReturn
                      ? t.deletingLabel
                      : t.cancelReturnRequest}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Review Photo & Video Lightbox */}
        <ReviewMediaLightbox
          items={reviewLightbox?.items || []}
          currentIndex={reviewLightbox ? reviewLightbox.index : null}
          onChangeIndex={(nextIdx) =>
            setReviewLightbox((prev) =>
              prev ? { ...prev, index: nextIdx } : null
            )
          }
          onClose={() => setReviewLightbox(null)}
        />
      </main>
    );
  }

  // MAIN VIEW: Account Profile Hub (Zero Vouchers, Zero Game Widgets, Working Avatar Upload)
  return (
    <main className="w-full max-w-4xl mx-auto px-3 sm:px-5 py-4 sm:py-6 space-y-4 overflow-x-hidden">
      {/* Hidden File Input for Profile Picture Upload */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarFileChange}
        className="hidden"
      />

      {/* 1. Top Profile Header Card with Back Arrow, Clickable Avatar Upload, Name, Wishlist & Settings Gear */}
      <section className="bg-gradient-to-br from-brand to-brand-hover text-brand-fg rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label={t.back}
                className="w-9 h-9 rounded-full bg-brand-fg/10 hover:bg-brand-fg/20 text-brand-fg flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            {/* Clickable Profile Avatar with Camera Edit Badge */}
            <button
              type="button"
              disabled={avatarUploading}
              onClick={() => avatarInputRef.current?.click()}
              aria-label={t.changePhoto}
              title={t.changePhoto}
              className="relative group shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-fg rounded-full disabled:opacity-70"
            >
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-brand-fg/10 border-2 border-brand-fg/35 text-brand-fg font-extrabold text-base sm:text-lg flex items-center justify-center overflow-hidden shadow-xs">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={currentUser?.fullName || "Profile"}
                    className="w-full h-full object-cover"
                  />
                ) : currentUser ? (
                  getInitials(currentUser.fullName)
                ) : (
                  <User className="w-6 h-6" />
                )}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white text-zinc-900 border border-zinc-200 shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
                {avatarUploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
              </span>
            </button>

            <div className="min-w-0">
              {currentUser ? (
                <>
                  <h1 className="text-base sm:text-xl font-extrabold text-brand-fg truncate">
                    {currentUser.fullName}
                  </h1>
                  <p className="text-xs text-brand-fg/80 mt-0.5">
                    {t.verifiedCustomer}
                  </p>
                </>
              ) : (
                <div className="space-y-1.5">
                  <h1 className="text-base sm:text-lg font-extrabold text-brand-fg">
                    {t.welcomeGuest(storeName)}
                  </h1>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("login")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-zinc-950 hover:bg-white/90 text-xs font-bold transition-colors shadow-xs"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{t.signInRegister}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Settings Gear Icon in Top-Right Corner */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settings}
            title={t.settings}
            className="w-10 h-10 rounded-full bg-brand-fg/10 hover:bg-brand-fg/20 text-brand-fg flex items-center justify-center shrink-0 transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>

        {avatarUploadError && (
          <p className="text-xs font-mono bg-white/95 text-rose-700 rounded-lg px-3 py-1.5 break-words">
            {avatarUploadError}
          </p>
        )}

        {/* Complementary-Color Quick Link Bar: Wishlist */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setWishlistOpen(true)}
            style={getComplementaryColor(primaryColor || "#18181b")}
            className="w-full sm:w-auto sm:min-w-[220px] rounded-xl px-4 py-2.5 flex items-center justify-between gap-4 shadow-sm hover:opacity-95 active:scale-[0.99] transition-all text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Heart className="w-4 h-4 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">
                {t.wishlist}
              </span>
            </div>
            <span className="text-sm font-extrabold tabular-nums">
              {wishlistProducts.length}
            </span>
          </button>
        </div>
      </section>

      {/* 2. "My Orders" Card with 5-Icon Status Row */}
      <section className="bg-white rounded-xl border border-zinc-200/80 p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-zinc-950">
            {t.myOrders}
          </h2>
          <button
            type="button"
            onClick={() => setOrdersViewFilter("all")}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
          >
            <span>{t.viewAllOrders}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-5 gap-1 sm:gap-2">
          {statusShortcuts.map((shortcut) => {
            const Icon = shortcut.icon;
            return (
              <button
                key={shortcut.id}
                type="button"
                onClick={() => setOrdersViewFilter(shortcut.id)}
                className="flex flex-col items-center text-center gap-1.5 py-2 px-1 rounded-xl hover:bg-zinc-50 transition-colors min-w-0 group"
              >
                <span
                  className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors ${shortcut.circleTone}`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  {shortcut.count > 0 && (
                    <span
                      className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white ${shortcut.badgeTone}`}
                    >
                      {shortcut.count}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[10px] sm:text-xs font-medium text-zinc-700 leading-tight break-words w-full ${shortcut.labelHoverTone}`}
                >
                  {shortcut.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Highlight Banner if user has active 12h pending orders */}
        {bucketCounts.pending_12h > 0 && (
          <button
            type="button"
            onClick={() => setOrdersViewFilter("pending_12h")}
            className="w-full p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-left hover:bg-amber-100/60 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="w-4 h-4 text-amber-700 shrink-0" />
              <span className="text-xs font-semibold text-amber-900 truncate">
                {language === "bn"
                  ? `${bucketCounts.pending_12h}টি অর্ডার ১২ ঘণ্টার পেন্ডিং উইন্ডোতে আছে · পরিচালনা বা বাতিল করতে ট্যাপ করুন`
                  : `${bucketCounts.pending_12h} order${
                      bucketCounts.pending_12h > 1 ? "s" : ""
                    } in 12-hour pending window · Tap to manage or cancel`}
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-amber-700 shrink-0" />
          </button>
        )}
      </section>

      {/* 3. "Recently Viewed (সম্প্রতি দেখা)" Horizontal Scrollable Shelf */}
      <section className="bg-white rounded-xl border border-zinc-200/80 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-zinc-950 truncate">
            {t.recentlyViewed}
          </h2>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-xs text-zinc-400 tabular-nums">
              {recentlyViewedProducts.length}{" "}
              {language === "bn" ? "টি পণ্য" : "items"}
            </span>
            <button
              type="button"
              onClick={onOpenRecentlyViewed}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
            >
              <span>{t.viewAll}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {recentlyViewedProducts.length === 0 ? (
          <div className="py-5 text-center space-y-2">
            <p className="text-xs text-zinc-500">{t.noRecentlyViewed}</p>
            <button
              type="button"
              onClick={onBackHome}
              className="text-xs font-semibold text-brand hover:underline"
            >
              {t.startShopping}
            </button>
          </div>
        ) : (
          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {recentlyViewedProducts.map((product) => {
              const discountPct =
                product.compare_at_price > product.selling_price
                  ? Math.round(
                      ((product.compare_at_price - product.selling_price) /
                        product.compare_at_price) *
                        100
                    )
                  : 0;

              return (
                <RecentlyViewedCard
                  key={`rv-${product.id}`}
                  product={product}
                  discountPct={discountPct}
                  outOfStockText={t.outOfStock}
                  onOpenProduct={onOpenProduct}
                  onFindSimilar={onFindSimilar}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Wishlist Quick Modal with 1-Tap Trash Delete Button */}
      {wishlistOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.wishlist}
        >
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
            onClick={closeWishlistLayer}
          />
          <div className="relative w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-zinc-200 shadow-2xl max-h-[82vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 border-b border-zinc-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-zinc-950">
                  {t.wishlist}
                </h3>
                <span className="text-xs font-semibold text-zinc-500 tabular-nums">
                  ({wishlistProducts.length})
                </span>
              </div>
              <button
                type="button"
                onClick={closeWishlistLayer}
                aria-label="Close"
                className="w-8 h-8 rounded-lg hover:bg-zinc-100 text-zinc-500 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5">
              {wishlistProducts.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#f5f5f5] text-zinc-400 flex items-center justify-center mx-auto">
                    <Heart className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-bold text-zinc-900">
                    {t.emptyWishlist}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setWishlistOpen(false);
                      onBackHome();
                    }}
                    className="px-4 py-2 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs font-semibold transition-colors"
                  >
                    {t.startShopping}
                  </button>
                </div>
              ) : (
                wishlistProducts.map((item) => (
                  <div
                    key={item.id}
                    className="w-full p-2.5 rounded-xl border border-zinc-200 hover:border-brand flex items-center gap-2.5 transition-colors bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setWishlistOpen(false);
                        onOpenProduct(item);
                      }}
                      className="flex-1 min-w-0 flex items-center gap-3 text-left group cursor-pointer"
                    >
                      <div className="relative w-14 h-12 rounded-lg overflow-hidden bg-zinc-100 shrink-0">
                        <ProductVisual
                          src={getProductImageUrl(item)}
                          alt={item.name}
                          className="group-hover:scale-105 transition-transform duration-150"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-zinc-900 group-hover:text-brand transition-colors truncate">
                          {item.name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-sm font-extrabold text-[#F85606] tabular-nums">
                            {formatTaka(item.selling_price)}
                          </span>
                          {item.stock === 0 && (
                            <span className="text-[11px] font-semibold text-rose-600">
                              · {t.outOfStock}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveWishlist(item.id);
                      }}
                      aria-label={`Remove ${item.name} from wishlist`}
                      title={language === "bn" ? "মুছে ফেলুন" : "Remove"}
                      className="w-9 h-9 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
