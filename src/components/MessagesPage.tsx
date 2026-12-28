import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  ArrowLeft,
  Bell,
  Package,
  Tag,
  CheckCheck,
  Clock,
  Truck,
  Sparkles,
  ChevronRight,
  Trash2,
  Check,
  X,
  CheckSquare,
  MessageCircle,
  Send,
  Store,
  Loader2,
  Pencil,
} from "lucide-react";
import { CustomerUser, StoreInfo, StoreMessageRecord } from "../types/store";
import { AppLanguage, getTranslations } from "../utils/i18n";
import { useLongPress } from "../hooks/useLongPress";
import { useModalHistoryLayer } from "../lib/navigationStack";

export interface StoreNotification {
  id: string;
  category: "order" | "promo";
  prefKey?:
    | "orderUpdates"
    | "pendingReminders"
    | "flashSaleAlerts"
    | "smsAlerts";
  title: string;
  body: string;
  timeLabel: string;
  createdAt?: string;
  read: boolean;
  orderId?: string;
  productId?: string;
}

interface MessagesPageProps {
  store: StoreInfo;
  currentUser: CustomerUser | null;
  chatMessages: StoreMessageRecord[];
  unreadChatCount: number;
  unreadAlertsCount: number;
  guestChatPhone?: string;
  onUpdateGuestChatIdentity?: (identity: { name: string; phone: string }) => void;
  onSendChatMessage: (payload: {
    customerName: string;
    customerPhone: string;
    message: string;
  }) => Promise<{ ok: boolean; errorMessage?: string }>;
  onMarkChatRead: () => void;
  onMarkAlertsRead: () => void;
  notifications: StoreNotification[];
  language: AppLanguage;
  activeSurface?: "chat" | "alerts";
  mode?: "both" | "alerts_only" | "chat_only";
  onChangeSurface?: (surface: "chat" | "alerts") => void;
  onBack?: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDeleteNotifications: (ids: string[]) => void;
  onClearReadNotifications?: () => void;
  onDeleteChatMessage?: (
    messageId: string
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  onOpenOrders: (orderId?: string) => void;
  onOpenFlashSale: () => void;
  onOpenProduct?: (productId: string) => void;
}

function NotificationItemCard({
  item,
  selectMode,
  selected,
  viewOrderText,
  exploreOfferText,
  deleteAlertLabel,
  onTap,
  onLongPressSelect,
  onDeleteSingle,
}: {
  item: StoreNotification;
  selectMode: boolean;
  selected: boolean;
  viewOrderText: string;
  exploreOfferText: string;
  deleteAlertLabel: string;
  onTap: () => void;
  onLongPressSelect: () => void;
  onDeleteSingle: () => void;
}) {
  const { handlers, consumeLongPress } = useLongPress({
    delay: 450,
    onLongPress: onLongPressSelect,
  });

  const isOrder = item.category === "order";

  return (
    <div
      role="button"
      tabIndex={0}
      {...handlers}
      onClick={() => {
        if (consumeLongPress()) return;
        onTap();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onTap();
        }
      }}
      aria-pressed={selectMode ? selected : undefined}
      className={`relative w-full text-left rounded-xl border p-3.5 sm:p-4 flex items-start gap-3 transition-all select-none cursor-pointer ${
        selected
          ? "border-brand bg-zinc-950/[0.06] ring-1 ring-brand/70"
          : item.read
          ? "bg-white border-zinc-200/80 hover:border-zinc-300"
          : "bg-brand/10 border-brand/25 hover:border-brand"
      }`}
    >
      {selectMode && (
        <span
          aria-hidden="true"
          className={`absolute top-3 right-3 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
            selected
              ? "bg-brand border-2 border-brand text-brand-fg"
              : "bg-white border-2 border-zinc-300 text-transparent"
          }`}
        >
          <Check className="w-3 h-3 stroke-[3]" />
        </span>
      )}

      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
          isOrder
            ? "bg-amber-50 text-amber-700"
            : "bg-brand/10 text-brand"
        }`}
      >
        {isOrder ? (
          item.prefKey === "pendingReminders" ||
          item.title.toLowerCase().includes("pending") ? (
            <Clock className="w-5 h-5" />
          ) : item.prefKey === "smsAlerts" ||
            item.title.toLowerCase().includes("sms") ||
            item.title.toLowerCase().includes("rider") ||
            item.title.toLowerCase().includes("ship") ? (
            <Truck className="w-5 h-5" />
          ) : (
            <Package className="w-5 h-5" />
          )
        ) : item.prefKey === "flashSaleAlerts" ||
          item.title.toLowerCase().includes("flash") ? (
          <Sparkles className="w-5 h-5" />
        ) : (
          <Tag className="w-5 h-5" />
        )}
      </div>

      <div
        className={`flex-1 min-w-0 space-y-1 ${selectMode ? "pr-7" : ""}`}
      >
        <div className="flex items-start justify-between gap-2">
          <p
            className={`text-xs sm:text-sm leading-snug break-words ${
              item.read
                ? "font-semibold text-zinc-800"
                : "font-bold text-zinc-950"
            }`}
          >
            {item.title}
          </p>
          {!selectMode && (
            <div className="flex items-center gap-1.5 shrink-0">
              {!item.read && (
                <span className="w-2 h-2 rounded-full bg-rose-600" />
              )}
              <span className="text-[11px] text-zinc-400 whitespace-nowrap">
                {item.timeLabel}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteSingle();
                }}
                aria-label={deleteAlertLabel}
                title={deleteAlertLabel}
                className="w-6 h-6 rounded-md text-zinc-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors ml-0.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <p className="text-xs text-zinc-600 leading-relaxed break-words">
          {item.body}
        </p>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          {!selectMode ? (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand">
              <span>{isOrder ? viewOrderText : exploreOfferText}</span>
              <ChevronRight className="w-3 h-3" />
            </span>
          ) : (
            <span className="text-[11px] text-zinc-400 whitespace-nowrap">
              {item.timeLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MessagesPage({
  store,
  currentUser,
  chatMessages,
  unreadChatCount,
  unreadAlertsCount,
  guestChatPhone = "",
  onUpdateGuestChatIdentity,
  onSendChatMessage,
  onMarkChatRead,
  onMarkAlertsRead,
  notifications,
  language,
  activeSurface: controlledActiveSurface,
  mode = "both",
  onChangeSurface,
  onBack,
  onMarkRead,
  onMarkAllRead,
  onDeleteNotifications,
  onClearReadNotifications,
  onDeleteChatMessage,
  onOpenOrders,
  onOpenFlashSale,
  onOpenProduct,
}: MessagesPageProps) {
  const t = getTranslations(language);
  const [internalSurface, setInternalSurface] = useState<"chat" | "alerts">(
    mode === "alerts_only" ? "alerts" : "chat"
  );
  const activeSurface = controlledActiveSurface ?? internalSurface;
  const effectiveSurface: "chat" | "alerts" =
    mode === "alerts_only"
      ? "alerts"
      : mode === "chat_only"
      ? "chat"
      : activeSurface;
  const setActiveSurface = (next: "chat" | "alerts") => {
    setInternalSurface(next);
    onChangeSurface?.(next);
  };

  const telegramChatHref = useMemo(() => {
    const raw = (store.telegramNumber || store.supportLinks?.telegram || "").trim();
    if (!raw) return null;
    const lower = raw.toLowerCase();
    if (lower.startsWith("javascript:") || lower.startsWith("data:")) return null;
    if (lower.startsWith("https://") || lower.startsWith("http://")) return raw;
    const digitsOnly = raw.replace(/[^\d]/g, "");
    if (/^[\d\s+\-()]+$/.test(raw) && digitsOnly.length >= 10) {
      const intl =
        digitsOnly.startsWith("880")
          ? digitsOnly
          : digitsOnly.startsWith("01")
          ? `88${digitsOnly}`
          : digitsOnly;
      return `https://t.me/+${intl}`;
    }
    const handle = raw.replace(/^@+/, "");
    return handle ? `https://t.me/${handle}` : null;
  }, [store.telegramNumber, store.supportLinks?.telegram]);

  // Guest identity fallback if user is not signed in
  const guestStorageKey = `vexiso_chat_guest_${store.slug || store.id || "default"}`;
  const [guestName, setGuestName] = useState(() => {
    try {
      const raw = localStorage.getItem(guestStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { name?: string };
        return parsed.name || "";
      }
    } catch {
      // ignore
    }
    return "";
  });
  const [guestPhone, setGuestPhone] = useState(() => {
    if (guestChatPhone) return guestChatPhone;
    try {
      const raw = localStorage.getItem(guestStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { phone?: string };
        return parsed.phone || "";
      }
    } catch {
      // ignore
    }
    return "";
  });
  const [editingGuest, setEditingGuest] = useState(false);

  const [draftText, setDraftText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const composerTextareaRef = useRef<HTMLTextAreaElement>(null);

  // Notifications view state
  const [filter, setFilter] = useState<"all" | "order" | "promo">("all");
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Customer chat message delete confirmation state
  const [confirmDeleteMsg, setConfirmDeleteMsg] =
    useState<StoreMessageRecord | null>(null);
  const [isDeletingMsg, setIsDeletingMsg] = useState(false);
  const [deleteMsgError, setDeleteMsgError] = useState<string | null>(null);

  const effectiveCustomerName = currentUser?.fullName || guestName.trim();
  const effectiveCustomerPhone = currentUser?.mobile || guestPhone.trim();
  const needsGuestIdentity =
    !currentUser &&
    (editingGuest || !effectiveCustomerName || effectiveCustomerPhone.length < 10);

  const sortedChatMessages = useMemo(() => {
    return [...chatMessages].sort((a, b) => {
      const ta = new Date(a.created_at).getTime();
      const tb = new Date(b.created_at).getTime();
      if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) {
        return ta - tb;
      }
      return 0;
    });
  }, [chatMessages]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [effectiveSurface]);

  useEffect(() => {
    if (effectiveSurface === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [sortedChatMessages.length, effectiveSurface]);

  // Messenger-style immediate unread clearing when viewing Live Chat or Alerts & Updates
  useEffect(() => {
    if (effectiveSurface === "chat" && unreadChatCount > 0) {
      onMarkChatRead();
    }
  }, [effectiveSurface, unreadChatCount, onMarkChatRead]);

  useEffect(() => {
    if (effectiveSurface === "alerts" && unreadAlertsCount > 0) {
      onMarkAlertsRead();
    }
  }, [effectiveSurface, unreadAlertsCount, onMarkAlertsRead]);

  // Smooth auto-expanding height for multiline textarea up to max-h-32 (128px)
  useEffect(() => {
    const el = composerTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [draftText, effectiveSurface]);

  const handleSaveGuestIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = guestName.trim();
    const cleanPhone = guestPhone.replace(/[^\d]/g, "");
    if (!cleanName || cleanPhone.length < 10) return;
    setGuestName(cleanName);
    setGuestPhone(cleanPhone);
    setEditingGuest(false);
    try {
      localStorage.setItem(
        guestStorageKey,
        JSON.stringify({ name: cleanName, phone: cleanPhone })
      );
    } catch {
      // ignore
    }
    onUpdateGuestChatIdentity?.({ name: cleanName, phone: cleanPhone });
  };

  const handleSend = async () => {
    const text = draftText.trim();
    if (!text || isSending) return;
    if (!effectiveCustomerName || !effectiveCustomerPhone) {
      setEditingGuest(true);
      return;
    }

    setSendError(null);
    setIsSending(true);
    try {
      const res = await onSendChatMessage({
        customerName: effectiveCustomerName,
        customerPhone: effectiveCustomerPhone,
        message: text,
      });
      if (!res.ok) {
        setSendError(res.errorMessage || "Failed to send message.");
        return;
      }
      setDraftText("");
    } finally {
      setIsSending(false);
    }
  };

  const { closeLayer: closeDeleteMsgLayer } = useModalHistoryLayer(
    "messages-delete-chat-confirm",
    Boolean(confirmDeleteMsg),
    () => {
      if (!isDeletingMsg) {
        setConfirmDeleteMsg(null);
      }
    },
    { lockBodyScroll: true }
  );

  const handleConfirmDeleteChatMsg = async () => {
    if (!confirmDeleteMsg || !onDeleteChatMessage || isDeletingMsg) return;
    setDeleteMsgError(null);
    setIsDeletingMsg(true);
    try {
      const res = await onDeleteChatMessage(confirmDeleteMsg.id);
      if (!res.ok) {
        setDeleteMsgError(res.errorMessage || "Failed to delete message.");
        return;
      }
      closeDeleteMsgLayer();
    } finally {
      setIsDeletingMsg(false);
    }
  };

  const unreadCount = unreadAlertsCount;
  const hasReadAlerts = notifications.some((n) => n.read);
  const filtered = notifications.filter((n) =>
    filter === "all" ? true : n.category === filter
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((n) => n.id)));
    }
  };

  const handleImmediateDelete = () => {
    const ids = Array.from(selectedIds);
    if (ids.length > 0) {
      onDeleteNotifications(ids);
    }
    exitSelectMode();
  };

  const storeDisplayName =
    store.name?.trim() || (language === "bn" ? "বিক্রেতা" : "Seller");

  return (
    <main className="w-full max-w-4xl mx-auto px-3 sm:px-5 py-4 sm:py-6 min-h-[65dvh] space-y-3.5 overflow-x-clip">
      {onBack && (
        <div className="bg-white rounded-xl border border-zinc-200/80 px-3.5 py-2.5 flex items-center gap-3 shadow-xs">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.back}
            className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm sm:text-base font-bold text-zinc-950 truncate">
              {effectiveSurface === "chat" ? t.liveChatTab : t.alertsTab}
            </h1>
            <p className="text-[11px] text-zinc-500 truncate">
              {storeDisplayName}
            </p>
          </div>
          {effectiveSurface === "chat" && telegramChatHref && (
            <a
              href={telegramChatHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold shrink-0 transition-colors"
            >
              <span>Telegram</span>
            </a>
          )}
        </div>
      )}

      {/* Top Mode Switcher (Hidden when separated into Alerts-only Notifications tab or Chat-only Help & Support view) */}
      {mode === "both" && (
      <div className="bg-white rounded-xl border border-zinc-200/80 p-1.5 grid grid-cols-2 gap-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => {
            setActiveSurface("chat");
            if (unreadChatCount > 0) {
              onMarkChatRead();
            }
          }}
          className={`h-10 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
            activeSurface === "chat"
              ? "bg-brand text-brand-fg shadow-xs"
              : "text-zinc-600 hover:bg-zinc-100"
          }`}
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>{t.liveChatTab}</span>
          {unreadChatCount > 0 && (
            <span
              className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums ${
                activeSurface === "chat"
                  ? "bg-white text-zinc-950"
                  : "bg-[#EF4444] text-white"
              }`}
            >
              {unreadChatCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveSurface("alerts");
            if (unreadAlertsCount > 0) {
              onMarkAlertsRead();
            }
          }}
          className={`h-10 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
            activeSurface === "alerts"
              ? "bg-brand text-brand-fg shadow-xs"
              : "text-zinc-600 hover:bg-zinc-100"
          }`}
        >
          <Bell className="w-4 h-4 shrink-0" />
          <span>{t.alertsTab}</span>
          {unreadCount > 0 && (
            <span
              className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums ${
                activeSurface === "alerts"
                  ? "bg-white text-zinc-950"
                  : "bg-[#EF4444] text-white"
              }`}
            >
              {unreadCount}
            </span>
          )}
        </button>
      </div>
      )}

      {effectiveSurface === "chat" ? (
        /* MESSENGER-STYLE CONTINUOUS LIVE CHAT */
        <section className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs overflow-hidden flex flex-col">
          {/* Chat Thread Header */}
          <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between gap-3 bg-white">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-10 h-10 rounded-full bg-brand/10 border border-brand/20 flex items-center justify-center overflow-hidden shrink-0">
                {store.logoUrl ? (
                  <img
                    src={store.logoUrl}
                    alt={storeDisplayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <Store className="w-5 h-5 text-brand" />
                )}
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
                />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-zinc-950 truncate">
                  {t.liveChatWithStore(storeDisplayName)}
                </h1>
                <p className="text-[11px] text-emerald-700 font-medium truncate">
                  {t.liveChatOnlineSub}
                </p>
              </div>
            </div>

            {!currentUser && !needsGuestIdentity && (
              <button
                type="button"
                onClick={() => setEditingGuest(true)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 hover:text-brand px-2.5 py-1 rounded-lg border border-zinc-200 shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span className="max-w-[90px] truncate">
                  {effectiveCustomerName}
                </span>
              </button>
            )}
          </div>

          {/* Guest Quick Identity Form (Only if unauthenticated & not yet saved) */}
          {needsGuestIdentity && (
            <form
              onSubmit={handleSaveGuestIdentity}
              className="px-4 py-3 bg-amber-50/70 border-b border-amber-200/70 space-y-2"
            >
              <p className="text-xs font-semibold text-amber-950">
                {t.liveChatGuestPrompt}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder={t.liveChatYourName}
                  required
                  className="sm:col-span-5 h-9 px-3 rounded-lg border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-brand outline-none"
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  value={guestPhone}
                  onChange={(e) =>
                    setGuestPhone(e.target.value.replace(/[^\d]/g, ""))
                  }
                  placeholder={t.liveChatYourPhone}
                  required
                  className="sm:col-span-5 h-9 px-3 rounded-lg border border-zinc-300 bg-white text-xs sm:text-sm font-mono text-zinc-900 focus:border-brand outline-none"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 h-9 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-xs font-bold transition-colors"
                >
                  {t.liveChatStartChat}
                </button>
              </div>
            </form>
          )}

          {/* Scrollable Message Bubbles */}
          <div className="h-[52vh] min-h-[300px] max-h-[520px] overflow-y-auto bg-[#f5f6f8] p-3.5 sm:p-4 space-y-2.5">
            {sortedChatMessages.length === 0 ? (
              store.autoWelcomeMessage?.trim() ? (
                <div className="space-y-4">
                  <div className="flex flex-col items-start">
                    <span className="text-[10px] font-semibold text-zinc-500 mb-0.5 px-1">
                      {storeDisplayName}
                    </span>
                    <div className="max-w-[85%] sm:max-w-[74%] px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed break-words shadow-xs bg-white border border-zinc-200 text-zinc-900 rounded-2xl rounded-bl-sm">
                      <p className="whitespace-pre-wrap break-words">
                        {store.autoWelcomeMessage.trim()}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-zinc-400 text-center pt-1">
                    {t.liveChatEmptyDesc}
                  </p>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8 space-y-2">
                  <div className="w-12 h-12 rounded-full bg-brand/10 text-brand flex items-center justify-center">
                    <MessageCircle className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-zinc-900">
                    {t.liveChatEmptyTitle}
                  </p>
                  <p className="text-xs text-zinc-500 max-w-xs leading-relaxed">
                    {t.liveChatEmptyDesc}
                  </p>
                </div>
              )
            ) : (
              sortedChatMessages.map((msg) => {
                const isCustomer = msg.sender_role === "customer";
                const d = new Date(msg.created_at);
                const timeStr = Number.isNaN(d.getTime())
                  ? ""
                  : d.toLocaleTimeString(
                      language === "bn" ? "bn-BD" : "en-US",
                      { hour: "2-digit", minute: "2-digit" }
                    );
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isCustomer ? "items-end" : "items-start"
                    }`}
                  >
                    {!isCustomer && (
                      <span className="text-[10px] font-semibold text-zinc-500 mb-0.5 px-1">
                        {msg.sender_role === "seller"
                          ? storeDisplayName
                          : language === "bn"
                          ? "সিস্টেম"
                          : "System"}
                      </span>
                    )}
                    <div className="flex items-end gap-1.5 max-w-[85%] sm:max-w-[72%]">
                      {isCustomer && onDeleteChatMessage && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteMsgError(null);
                            setConfirmDeleteMsg(msg);
                          }}
                          aria-label={t.deleteMessageBtn}
                          title={t.deleteMessageBtn}
                          className="w-6 h-6 rounded-md text-zinc-400 hover:text-rose-600 hover:bg-white/90 flex items-center justify-center shrink-0 mb-0.5 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                      <div
                        className={`px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed break-words shadow-xs ${
                          isCustomer
                            ? "bg-brand text-brand-fg rounded-2xl rounded-br-sm"
                            : "bg-white border border-zinc-200 text-zinc-900 rounded-2xl rounded-bl-sm"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.message}</p>
                      </div>
                    </div>
                    {timeStr && (
                      <span className="text-[10px] text-zinc-400 mt-0.5 px-1 tabular-nums">
                        {timeStr}
                      </span>
                    )}
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          {sendError && (
            <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-xs font-mono text-rose-700">
              {sendError}
            </div>
          )}

          {/* Sticky Multiline Composer Bar (Enter inserts new line; Send button or Ctrl/Cmd+Enter sends) */}
          <div className="p-2.5 sm:p-3 border-t border-zinc-200 bg-white flex items-end gap-2">
            <textarea
              ref={composerTextareaRef}
              rows={1}
              enterKeyHint="enter"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder={t.liveChatPlaceholder}
              disabled={isSending}
              className="flex-1 min-w-0 min-h-[40px] max-h-32 py-2.5 px-3.5 rounded-xl border border-zinc-300 bg-[#fafafa] focus:bg-white text-xs sm:text-sm text-zinc-900 focus:border-brand outline-none transition-colors resize-none overflow-y-auto leading-snug"
            />
            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={isSending || !draftText.trim()}
              className="h-10 px-4 rounded-xl bg-[#F85606] hover:bg-[#e04c05] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-45 shrink-0 cursor-pointer"
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">{t.liveChatSend}</span>
            </button>
          </div>
        </section>
      ) : (
        /* ALERTS & ORDER NOTIFICATIONS TAB */
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-zinc-200/80 p-3.5 sm:p-4 flex items-center justify-between gap-3 sticky top-[62px] sm:top-[68px] z-30 shadow-xs">
            {selectMode ? (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={exitSelectMode}
                    aria-label={t.cancel}
                    className="w-9 h-9 rounded-lg hover:bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  <span className="text-sm sm:text-base font-bold text-zinc-950 truncate tabular-nums">
                    {t.selectedCount(selectedIds.size)}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {filtered.length > 0 && (
                    <button
                      type="button"
                      onClick={handleToggleSelectAll}
                      className="px-2.5 h-9 rounded-lg border border-zinc-200 hover:border-zinc-400 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>
                        {selectedIds.size === filtered.length
                          ? t.deselectAll
                          : t.selectAll}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={selectedIds.size === 0}
                    onClick={handleImmediateDelete}
                    aria-label="Delete selected notifications"
                    title="Delete selected"
                    className="w-9 h-9 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 flex items-center justify-center shrink-0 transition-colors disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-brand/10 text-brand flex items-center justify-center shrink-0">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-bold text-zinc-950 leading-tight">
                      {t.messagesTitle}
                    </h2>
                    <p className="text-xs text-zinc-500">{t.messagesSubtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline whitespace-nowrap"
                    >
                      <CheckCheck className="w-4 h-4" />
                      <span>{t.markAllRead}</span>
                    </button>
                  )}
                  {hasReadAlerts && onClearReadNotifications && (
                    <button
                      type="button"
                      onClick={onClearReadNotifications}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.clearReadAlerts}</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {[
              { id: "all" as const, label: `${t.tabAll} (${notifications.length})` },
              {
                id: "order" as const,
                label: `${t.tabOrderUpdates} (${
                  notifications.filter((n) => n.category === "order").length
                })`,
              },
              {
                id: "promo" as const,
                label: `${t.tabPromos} (${
                  notifications.filter((n) => n.category === "promo").length
                })`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                  filter === tab.id
                    ? "border-brand bg-brand text-brand-fg"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white rounded-xl border border-zinc-200/80 p-8 text-center space-y-2">
              <Bell className="w-8 h-8 text-zinc-300 mx-auto" />
              <p className="text-sm font-bold text-zinc-900">{t.noMessagesYet}</p>
              <p className="text-xs text-zinc-500">
                {language === "bn"
                  ? "অর্ডার কনফার্মেশন, শিপিং অ্যালার্ট এবং ডিসকাউন্ট অফার এখানে দেখাবে।"
                  : "Order confirmations, shipping alerts, and exclusive discounts appear here."}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((item) => {
                const isOrder = item.category === "order";
                return (
                  <NotificationItemCard
                    key={item.id}
                    item={item}
                    selectMode={selectMode}
                    selected={selectedIds.has(item.id)}
                    viewOrderText={t.viewOrder}
                    exploreOfferText={t.exploreOffer}
                    deleteAlertLabel={t.deleteAlertLabel}
                    onDeleteSingle={() => onDeleteNotifications([item.id])}
                    onTap={() => {
                      if (selectMode) {
                        toggleSelect(item.id);
                        return;
                      }
                      onMarkRead(item.id);
                      if (item.orderId || isOrder) {
                        onOpenOrders(item.orderId);
                      } else if (item.productId && onOpenProduct) {
                        onOpenProduct(item.productId);
                      } else if (item.title.toLowerCase().includes("flash")) {
                        onOpenFlashSale();
                      }
                    }}
                    onLongPressSelect={() => {
                      setSelectMode(true);
                      setSelectedIds((prev) => {
                        const next = new Set(prev);
                        next.add(item.id);
                        return next;
                      });
                    }}
                  />
                );
              })}

              <p className="text-center text-[11px] text-zinc-400 pt-1">
                {t.autoCleanupNote}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Delete Customer Chat Message Confirmation Modal */}
      {confirmDeleteMsg && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.deleteMessageConfirmTitle}
        >
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[2px]"
            onClick={() => !isDeletingMsg && closeDeleteMsgLayer()}
          />
          <div className="relative w-full max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-2xl p-5 space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-zinc-950">
                {t.deleteMessageConfirmTitle}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                {t.deleteMessageConfirmBody}
              </p>
              {deleteMsgError && (
                <p className="text-xs font-mono text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-2 break-words">
                  {deleteMsgError}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isDeletingMsg}
                onClick={closeDeleteMsgLayer}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={isDeletingMsg}
                onClick={() => void handleConfirmDeleteChatMsg()}
                className="h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {isDeletingMsg && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isDeletingMsg ? t.deletingLabel : t.deleteMessageBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
